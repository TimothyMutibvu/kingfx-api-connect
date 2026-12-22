CREATE TYPE public.app_role AS ENUM ('admin');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);
GRANT SELECT ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own roles" ON public.user_roles
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role)
$$;
REVOKE EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, public.app_role) TO authenticated, service_role;

CREATE TABLE public.product_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  duration_days integer,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  redeemed_by uuid,
  redeemed_at timestamptz,
  expires_at timestamptz
);
CREATE INDEX product_keys_redeemed_by_idx ON public.product_keys (redeemed_by);
GRANT SELECT, INSERT, DELETE ON public.product_keys TO authenticated;
GRANT ALL ON public.product_keys TO service_role;
ALTER TABLE public.product_keys ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Owner or redeemer reads keys" ON public.product_keys
  FOR SELECT TO authenticated
  USING (redeemed_by = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Owner creates keys" ON public.product_keys
  FOR INSERT TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')) AND created_by = (select auth.uid()) AND redeemed_by IS NULL);
CREATE POLICY "Owner deletes unused keys" ON public.product_keys
  FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')) AND redeemed_by IS NULL);

-- Activates a key for the caller. Returns the expiry (null = lifetime); raises when the key is unknown or used.
CREATE OR REPLACE FUNCTION public.redeem_product_key(_code text)
RETURNS TABLE (lifetime boolean, expires_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  _uid uuid := auth.uid();
  _key public.product_keys%ROWTYPE;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'sign_in_required';
  END IF;
  SELECT * INTO _key FROM public.product_keys k
    WHERE k.code = upper(trim(_code)) FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'invalid_key';
  END IF;
  IF _key.redeemed_by IS NOT NULL THEN
    RAISE EXCEPTION 'key_used';
  END IF;
  UPDATE public.product_keys k SET
    redeemed_by = _uid,
    redeemed_at = now(),
    expires_at = CASE WHEN k.duration_days IS NULL THEN NULL ELSE now() + make_interval(days => k.duration_days) END
  WHERE k.id = _key.id
  RETURNING k.duration_days IS NULL, k.expires_at INTO lifetime, expires_at;
  RETURN NEXT;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.redeem_product_key(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.redeem_product_key(text) TO authenticated, service_role;

CREATE TABLE public.broker_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  provider text NOT NULL,
  account_id text NOT NULL,
  app_id text,
  region text,
  label text NOT NULL DEFAULT '',
  currency text NOT NULL DEFAULT 'USD',
  is_demo boolean NOT NULL DEFAULT true,
  is_active boolean NOT NULL DEFAULT true,
  token_cipher text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, provider, account_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.broker_connections TO authenticated;
GRANT ALL ON public.broker_connections TO service_role;
ALTER TABLE public.broker_connections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own connections" ON public.broker_connections
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Users add own connections" ON public.broker_connections
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users update own connections" ON public.broker_connections
  FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users delete own connections" ON public.broker_connections
  FOR DELETE TO authenticated USING (user_id = (select auth.uid()));

CREATE TABLE public.trades (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL DEFAULT auth.uid(),
  provider text NOT NULL,
  account_id text NOT NULL,
  is_demo boolean NOT NULL,
  symbol text NOT NULL,
  side text NOT NULL,
  source text NOT NULL DEFAULT 'manual',
  size numeric NOT NULL,
  entry_price numeric,
  stop_loss numeric,
  take_profit numeric,
  broker_ref text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX trades_user_created_idx ON public.trades (user_id, created_at DESC);
GRANT SELECT, INSERT ON public.trades TO authenticated;
GRANT ALL ON public.trades TO service_role;
ALTER TABLE public.trades ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users read own trades" ON public.trades
  FOR SELECT TO authenticated USING (user_id = (select auth.uid()));
CREATE POLICY "Users add own trades" ON public.trades
  FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));