BEGIN;

CREATE OR REPLACE FUNCTION public.can_assign_role(assigner_user_id uuid, target_role character varying)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
BEGIN
  IF public.guest_access_is_enabled()
	AND auth.role() IS DISTINCT FROM 'service_role'
	AND (auth.uid() IS NULL OR NOT public.guest_access_can_write()) THEN
	RAISE EXCEPTION 'This account cannot inspect role assignment permissions' USING ERRCODE = '42501';
  END IF;

  IF target_role = 'administrator' THEN
	RETURN EXISTS (
	  SELECT 1 FROM public.user_roles
	  WHERE user_id = assigner_user_id AND role_name = 'system_admin'
	);
  ELSIF target_role = 'system_admin' THEN
	RETURN EXISTS (
	  SELECT 1 FROM public.user_roles
	  WHERE user_id = assigner_user_id AND role_name = 'system_admin'
	);
  ELSIF target_role = 'user' THEN
	RETURN EXISTS (
	  SELECT 1 FROM public.user_roles
	  WHERE user_id = assigner_user_id AND role_name IN ('administrator', 'system_admin')
	);
  END IF;

  RETURN FALSE;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_user_department_id()
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
BEGIN
  IF public.guest_access_is_enabled() AND auth.role() IS DISTINCT FROM 'service_role' THEN
	PERFORM public.guest_access_require_non_home_read();
  END IF;
  RETURN (
	SELECT department_id FROM public.staff
	WHERE user_id = auth.uid()
	LIMIT 1
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.get_user_department_id(user_uuid uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
DECLARE dept_id integer;
BEGIN
  IF public.guest_access_is_enabled() AND auth.role() IS DISTINCT FROM 'service_role' THEN
	PERFORM public.guest_access_require_non_home_read();
	IF NOT public.guest_access_can_write() AND user_uuid IS DISTINCT FROM auth.uid() THEN
	  RAISE EXCEPTION 'This account can only inspect its own department' USING ERRCODE = '42501';
	END IF;
  END IF;

  SELECT department_id INTO dept_id FROM public.staff WHERE user_id = user_uuid LIMIT 1;
  RETURN dept_id;
EXCEPTION
  WHEN insufficient_privilege THEN RAISE;
  WHEN OTHERS THEN RETURN NULL;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_user_staff_id()
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
BEGIN
  IF public.guest_access_is_enabled() AND auth.role() IS DISTINCT FROM 'service_role' THEN
	PERFORM public.guest_access_require_non_home_read();
  END IF;
  RETURN (SELECT id FROM public.staff WHERE user_id = auth.uid() LIMIT 1);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_user_station_id()
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
BEGIN
  IF public.guest_access_is_enabled() AND auth.role() IS DISTINCT FROM 'service_role' THEN
	PERFORM public.guest_access_require_non_home_read();
  END IF;
  RETURN (SELECT current_station_id FROM public.staff WHERE user_id = auth.uid() LIMIT 1);
END;
$$;

CREATE OR REPLACE FUNCTION public.get_staff_id_by_user_id(user_uuid uuid)
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
DECLARE staff_id_var integer;
BEGIN
  IF public.guest_access_is_enabled() AND auth.role() IS DISTINCT FROM 'service_role' THEN
	PERFORM public.guest_access_require_non_home_read();
	IF NOT public.guest_access_can_write() AND user_uuid IS DISTINCT FROM auth.uid() THEN
	  RAISE EXCEPTION 'This account can only inspect its own staff identity' USING ERRCODE = '42501';
	END IF;
  END IF;

  SELECT staff.staff_id INTO staff_id_var
  FROM public.staff_basic_info AS staff
  JOIN public.user_staff_links AS link ON staff.staff_id = link.staff_id
  WHERE link.user_id = user_uuid
  LIMIT 1;
  RETURN staff_id_var;
END;
$$;

NOTIFY pgrst, 'reload schema';
COMMIT;
