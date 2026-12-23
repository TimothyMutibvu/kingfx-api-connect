CREATE TABLE public.profiles (
  user_id uuid PRIMARY KEY DEFAULT auth.uid(),
  full_name text NOT NULL,
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
GRANT ALL ON public.profiles TO service_role;
CREATE POLICY "Own profile or owner reads" ON public.profiles FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Users add own profile" ON public.profiles FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Users edit own profile" ON public.profiles FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));

CREATE TABLE public.blocked_users (
  user_id uuid PRIMARY KEY,
  created_by uuid NOT NULL DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.blocked_users ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT, DELETE ON public.blocked_users TO authenticated;
GRANT ALL ON public.blocked_users TO service_role;
CREATE POLICY "Own block or owner reads" ON public.blocked_users FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Owner blocks" ON public.blocked_users FOR INSERT TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')) AND user_id <> (select auth.uid()));
CREATE POLICY "Owner unblocks" ON public.blocked_users FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

ALTER TABLE public.product_keys ADD COLUMN is_active boolean NOT NULL DEFAULT true;
ALTER TABLE public.product_keys ADD COLUMN device_id text;
CREATE INDEX IF NOT EXISTS product_keys_redeemed_by_idx ON public.product_keys (redeemed_by);
GRANT UPDATE ON public.product_keys TO authenticated;
CREATE POLICY "Owner updates keys" ON public.product_keys FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
DROP POLICY "Owner deletes unused keys" ON public.product_keys;
CREATE POLICY "Owner deletes keys" ON public.product_keys FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));

CREATE FUNCTION public.redeem_product_key_on_device(_code text, _device_id text)
RETURNS TABLE(lifetime boolean, expires_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  _uid uuid := auth.uid();
  _key public.product_keys%ROWTYPE;
BEGIN
  IF _uid IS NULL THEN
    RAISE EXCEPTION 'sign_in_required';
  END IF;
  IF EXISTS (SELECT 1 FROM public.blocked_users b WHERE b.user_id = _uid) THEN
    RAISE EXCEPTION 'user_blocked';
  END IF;
  SELECT * INTO _key FROM public.product_keys k
    WHERE k.code = upper(trim(_code)) FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'invalid_key';
  END IF;
  IF NOT _key.is_active THEN
    RAISE EXCEPTION 'key_inactive';
  END IF;
  IF _key.redeemed_by IS NOT NULL THEN
    RAISE EXCEPTION 'key_used';
  END IF;
  UPDATE public.product_keys k SET
    redeemed_by = _uid,
    redeemed_at = now(),
    device_id = nullif(trim(coalesce(_device_id, '')), ''),
    expires_at = CASE WHEN k.duration_days IS NULL THEN NULL ELSE now() + make_interval(days => k.duration_days) END
  WHERE k.id = _key.id
  RETURNING k.duration_days IS NULL, k.expires_at INTO lifetime, expires_at;
  RETURN NEXT;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.redeem_product_key_on_device(text, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.redeem_product_key_on_device(text, text) TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.redeem_product_key(_code text)
RETURNS TABLE(lifetime boolean, expires_at timestamptz)
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  SELECT * FROM public.redeem_product_key_on_device(_code, NULL);
$$;