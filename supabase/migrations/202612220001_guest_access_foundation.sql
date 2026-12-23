BEGIN;

-- Keep disabled until every privileged Edge Function and notification channel has
-- been configured and tested. Existing accounts without role rows retain access.
CREATE TABLE public.guest_access_settings (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  enabled boolean NOT NULL DEFAULT false
);
INSERT INTO public.guest_access_settings (singleton, enabled) VALUES (true, false);
REVOKE ALL ON public.guest_access_settings FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.guest_access_is_enabled()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
  SELECT coalesce((SELECT enabled FROM public.guest_access_settings WHERE singleton), false);
$$;
REVOKE ALL ON FUNCTION public.guest_access_is_enabled() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.guest_access_is_enabled() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.guest_access_register_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
BEGIN
  IF (SELECT enabled FROM public.guest_access_settings WHERE singleton) THEN
	INSERT INTO public.user_roles (user_id, role_name) VALUES (NEW.id, 'pending');
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guest_access_register_user() FROM PUBLIC, anon, authenticated;
DROP TRIGGER IF EXISTS guest_access_register_user ON auth.users;
CREATE TRIGGER guest_access_register_user AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.guest_access_register_user();

CREATE OR REPLACE FUNCTION public.guest_access_can_write()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
  SELECT NOT EXISTS (
	SELECT 1 FROM public.user_roles
	WHERE user_id = auth.uid() AND role_name NOT IN ('user', 'administrator', 'system_admin')
  ) AND (SELECT count(*) <= 1 FROM public.user_roles WHERE user_id = auth.uid());
$$;
CREATE OR REPLACE FUNCTION public.guest_access_can_read_non_home()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
  SELECT NOT EXISTS (
	SELECT 1 FROM public.user_roles
	WHERE user_id = auth.uid() AND role_name NOT IN ('user', 'administrator', 'system_admin', 'guest')
  ) AND (SELECT count(*) <= 1 FROM public.user_roles WHERE user_id = auth.uid());
$$;
REVOKE ALL ON FUNCTION public.guest_access_can_write() FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.guest_access_can_read_non_home() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.guest_access_can_write() TO authenticated;
GRANT EXECUTE ON FUNCTION public.guest_access_can_read_non_home() TO authenticated;

CREATE OR REPLACE FUNCTION public.guest_access_anonymous_unrestricted()
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
  SELECT coalesce((SELECT NOT enabled FROM public.guest_access_settings WHERE singleton), false);
$$;
REVOKE ALL ON FUNCTION public.guest_access_anonymous_unrestricted() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.guest_access_anonymous_unrestricted() TO anon;

DO $$
DECLARE item record;
BEGIN
  IF NOT EXISTS (
	SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
	WHERE n.nspname = 'storage' AND c.relname = 'objects' AND c.relkind = 'r' AND c.relrowsecurity
  ) THEN
	RAISE EXCEPTION 'Supabase storage.objects must exist with row-level security enabled';
  END IF;
  IF EXISTS (
	SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
	WHERE n.nspname = 'public' AND c.relkind IN ('r', 'p') AND NOT c.relrowsecurity
	  AND (has_table_privilege('authenticated', c.oid, 'SELECT') OR has_table_privilege('authenticated', c.oid, 'INSERT')
		OR has_table_privilege('authenticated', c.oid, 'UPDATE') OR has_table_privilege('authenticated', c.oid, 'DELETE'))
  ) THEN
	RAISE EXCEPTION 'A public table accessible to authenticated users has RLS disabled';
  END IF;
  FOR item IN
	SELECT n.nspname AS schema_name, c.relname AS table_name
	FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
	WHERE ((n.nspname = 'public' AND c.relkind IN ('r', 'p'))
	  OR (n.nspname = 'storage' AND c.relname = 'objects' AND c.relkind = 'r'))
	  AND c.relrowsecurity
  LOOP
	EXECUTE format('DROP POLICY IF EXISTS guest_access_read_guard ON %I.%I', item.schema_name, item.table_name);
	IF item.schema_name = 'public' AND item.table_name = '01_home_guestbook' THEN
	  EXECUTE format('CREATE POLICY guest_access_read_guard ON %I.%I AS RESTRICTIVE FOR SELECT TO authenticated USING (public.guest_access_can_write() OR is_approved IS TRUE)', item.schema_name, item.table_name);
	ELSIF item.schema_name = 'public' AND item.table_name IN ('01_home_contact_us', 'page_images', 'user_roles') THEN
	  EXECUTE format('CREATE POLICY guest_access_read_guard ON %I.%I AS RESTRICTIVE FOR SELECT TO authenticated USING (true)', item.schema_name, item.table_name);
	ELSE
	  EXECUTE format('CREATE POLICY guest_access_read_guard ON %I.%I AS RESTRICTIVE FOR SELECT TO authenticated USING (public.guest_access_can_read_non_home())', item.schema_name, item.table_name);
	END IF;
	EXECUTE format('DROP POLICY IF EXISTS guest_access_insert_guard ON %I.%I', item.schema_name, item.table_name);
	IF item.schema_name = 'public' AND item.table_name = '01_home_guestbook' THEN
	  EXECUTE format('CREATE POLICY guest_access_insert_guard ON %I.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.guest_access_can_write() OR is_approved IS FALSE)', item.schema_name, item.table_name);
	ELSE
	  EXECUTE format('CREATE POLICY guest_access_insert_guard ON %I.%I AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (public.guest_access_can_write())', item.schema_name, item.table_name);
	END IF;
	EXECUTE format('DROP POLICY IF EXISTS guest_access_update_guard ON %I.%I', item.schema_name, item.table_name);
	EXECUTE format('CREATE POLICY guest_access_update_guard ON %I.%I AS RESTRICTIVE FOR UPDATE TO authenticated USING (public.guest_access_can_write()) WITH CHECK (public.guest_access_can_write())', item.schema_name, item.table_name);
	EXECUTE format('DROP POLICY IF EXISTS guest_access_delete_guard ON %I.%I', item.schema_name, item.table_name);
	EXECUTE format('CREATE POLICY guest_access_delete_guard ON %I.%I AS RESTRICTIVE FOR DELETE TO authenticated USING (public.guest_access_can_write())', item.schema_name, item.table_name);

	EXECUTE format('DROP POLICY IF EXISTS guest_access_anon_read_guard ON %I.%I', item.schema_name, item.table_name);
	IF item.schema_name = 'public' AND item.table_name = '01_home_guestbook' THEN
	  EXECUTE format('CREATE POLICY guest_access_anon_read_guard ON %I.%I AS RESTRICTIVE FOR SELECT TO anon USING (public.guest_access_anonymous_unrestricted() OR is_approved IS TRUE)', item.schema_name, item.table_name);
	ELSIF (item.schema_name = 'public' AND item.table_name IN ('01_home_contact_us', 'page_images')) OR item.schema_name = 'storage' THEN
	  EXECUTE format('CREATE POLICY guest_access_anon_read_guard ON %I.%I AS RESTRICTIVE FOR SELECT TO anon USING (true)', item.schema_name, item.table_name);
	ELSE
	  EXECUTE format('CREATE POLICY guest_access_anon_read_guard ON %I.%I AS RESTRICTIVE FOR SELECT TO anon USING (public.guest_access_anonymous_unrestricted())', item.schema_name, item.table_name);
	END IF;
	EXECUTE format('DROP POLICY IF EXISTS guest_access_anon_insert_guard ON %I.%I', item.schema_name, item.table_name);
	IF item.schema_name = 'public' AND item.table_name = '01_home_guestbook' THEN
	  EXECUTE format('CREATE POLICY guest_access_anon_insert_guard ON %I.%I AS RESTRICTIVE FOR INSERT TO anon WITH CHECK (public.guest_access_anonymous_unrestricted() OR is_approved IS FALSE)', item.schema_name, item.table_name);
	ELSE
	  EXECUTE format('CREATE POLICY guest_access_anon_insert_guard ON %I.%I AS RESTRICTIVE FOR INSERT TO anon WITH CHECK (public.guest_access_anonymous_unrestricted())', item.schema_name, item.table_name);
	END IF;
	EXECUTE format('DROP POLICY IF EXISTS guest_access_anon_update_guard ON %I.%I', item.schema_name, item.table_name);
	EXECUTE format('CREATE POLICY guest_access_anon_update_guard ON %I.%I AS RESTRICTIVE FOR UPDATE TO anon USING (public.guest_access_anonymous_unrestricted()) WITH CHECK (public.guest_access_anonymous_unrestricted())', item.schema_name, item.table_name);
	EXECUTE format('DROP POLICY IF EXISTS guest_access_anon_delete_guard ON %I.%I', item.schema_name, item.table_name);
	EXECUTE format('CREATE POLICY guest_access_anon_delete_guard ON %I.%I AS RESTRICTIVE FOR DELETE TO anon USING (public.guest_access_anonymous_unrestricted())', item.schema_name, item.table_name);
  END LOOP;
END;
$$;

CREATE OR REPLACE FUNCTION public.reserve_manual_emergency_incident_number()
RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
BEGIN
  IF auth.uid() IS NULL OR NOT public.guest_access_can_write() THEN
    RAISE EXCEPTION 'This account cannot reserve an incident number' USING ERRCODE = '42501';
  END IF;
  RETURN public.allocate_emergency_incident_number(date_trunc('second', clock_timestamp() AT TIME ZONE 'Asia/Riyadh'));
END;
$$;
REVOKE ALL ON FUNCTION public.allocate_emergency_incident_number(timestamp without time zone) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.reserve_manual_emergency_incident_number() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reserve_manual_emergency_incident_number() TO authenticated;

CREATE OR REPLACE FUNCTION public.system_admin_list_users()
RETURNS TABLE (id uuid, email text, created_at timestamptz, last_sign_in_at timestamptz, role text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
BEGIN
  IF auth.uid() IS NULL OR (SELECT count(*) FROM public.user_roles WHERE user_id = auth.uid()) <> 1
    OR NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role_name = 'system_admin') THEN
    RAISE EXCEPTION 'System administrator access is required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT u.id, u.email::text, u.created_at, u.last_sign_in_at,
      CASE WHEN count(r.id) = 0 THEN 'user' WHEN count(r.id) = 1 THEN min(r.role_name::text) ELSE 'conflicting' END
    FROM auth.users u LEFT JOIN public.user_roles r ON r.user_id = u.id
    GROUP BY u.id, u.email, u.created_at, u.last_sign_in_at ORDER BY u.email, u.id;
END;
$$;
REVOKE ALL ON FUNCTION public.system_admin_list_users() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.system_admin_list_users() TO authenticated;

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
  IF (SELECT count(*) FROM public.user_roles WHERE user_id = actor) <> 1
	OR NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = actor AND role_name = 'system_admin') THEN
	RAISE EXCEPTION 'System administrator access is required' USING ERRCODE = '42501';
  END IF;
  IF target_user_id IS NULL OR NOT EXISTS (SELECT 1 FROM auth.users WHERE id = target_user_id) THEN
	RAISE EXCEPTION 'User not found' USING ERRCODE = '22023';
  END IF;
  IF target_user_id = actor THEN
	RAISE EXCEPTION 'You cannot change your own role' USING ERRCODE = '42501';
  END IF;
  IF new_role IS NULL OR new_role NOT IN ('user', 'administrator', 'system_admin', 'guest') THEN
	RAISE EXCEPTION 'Invalid role' USING ERRCODE = '22023';
  END IF;
  IF new_role = 'guest' AND (SELECT enabled FROM public.guest_access_settings WHERE singleton) IS DISTINCT FROM true THEN
	RAISE EXCEPTION 'Guest access is not enabled' USING ERRCODE = '55000';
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
REVOKE ALL ON FUNCTION public.system_admin_set_user_role(uuid, text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.system_admin_set_user_role(uuid, text) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
