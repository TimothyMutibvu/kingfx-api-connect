INSERT INTO public.user_roles (user_id, role)
VALUES ('10ba878b-f5e6-42bc-a3b2-e1ab24b6e76d', 'admin')
ON CONFLICT (user_id, role) DO NOTHING;