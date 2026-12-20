BEGIN;

CREATE TABLE IF NOT EXISTS public.system_role_change_audit (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_id uuid NOT NULL,
  target_id uuid NOT NULL,
  old_role text NOT NULL,
  new_role text NOT NULL,
  changed_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.system_role_change_audit ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.system_role_change_audit FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.system_admin_list_users()
RETURNS TABLE (id uuid, email text, created_at timestamptz, last_sign_in_at timestamptz, role text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role_name = 'system_admin') THEN
	RAISE EXCEPTION 'System administrator access is required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
	SELECT u.id, u.email::text, u.created_at, u.last_sign_in_at,
	  CASE WHEN count(r.id) = 0 THEN 'user' WHEN count(r.id) = 1 THEN min(r.role_name::text) ELSE 'conflicting' END
	FROM auth.users u LEFT JOIN public.user_roles r ON r.user_id = u.id
	GROUP BY u.id, u.email, u.created_at, u.last_sign_in_at ORDER BY u.email, u.id;
END;
$$;

CREATE OR REPLACE FUNCTION public.system_admin_set_user_role(target_user_id uuid, new_role text)
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
DECLARE
  actor uuid := auth.uid();
  role_count integer;
  old_role text;
BEGIN
  IF actor IS NULL OR NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = actor AND role_name = 'system_admin') THEN
	RAISE EXCEPTION 'System administrator access is required' USING ERRCODE = '42501';
  END IF;
  LOCK TABLE public.user_roles IN SHARE ROW EXCLUSIVE MODE;
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = actor AND role_name = 'system_admin') THEN
	RAISE EXCEPTION 'System administrator access is required' USING ERRCODE = '42501';
  END IF;
  IF target_user_id IS NULL OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id = target_user_id) THEN
	RAISE EXCEPTION 'User not found' USING ERRCODE = '22023';
  END IF;
  IF target_user_id = actor THEN
	RAISE EXCEPTION 'You cannot change your own role' USING ERRCODE = '42501';
  END IF;
  IF new_role IS NULL OR new_role NOT IN ('user', 'administrator', 'system_admin') THEN
	RAISE EXCEPTION 'Invalid role' USING ERRCODE = '22023';
  END IF;
  SELECT count(*), coalesce(min(role_name::text), 'user') INTO role_count, old_role FROM public.user_roles WHERE user_id = target_user_id;
  IF role_count > 1 THEN
	RAISE EXCEPTION 'User has conflicting role records; an administrator must resolve them first' USING ERRCODE = '23514';
  END IF;
  IF role_count = 0 THEN
	INSERT INTO public.user_roles (user_id, role_name) VALUES (target_user_id, new_role);
  ELSE
	UPDATE public.user_roles SET role_name = new_role, updated_at = now() WHERE user_id = target_user_id;
  END IF;
  INSERT INTO public.system_role_change_audit (actor_id, target_id, old_role, new_role)
	VALUES (actor, target_user_id, old_role, new_role);
  RETURN new_role;
END;
$$;
REVOKE ALL ON FUNCTION public.system_admin_list_users() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.system_admin_set_user_role(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.system_admin_list_users() TO authenticated;
GRANT EXECUTE ON FUNCTION public.system_admin_set_user_role(uuid, text) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
