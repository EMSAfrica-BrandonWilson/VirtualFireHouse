BEGIN;

-- Local schema-export fixtures: these legacy staff relations are omitted from the export.
CREATE TABLE IF NOT EXISTS public.staff (
  id uuid,
  user_id uuid,
  department_id uuid,
  current_station_id uuid
);
CREATE TABLE IF NOT EXISTS public.staff_basic_info (staff_id integer);
CREATE TABLE IF NOT EXISTS public.user_staff_links (user_id uuid, staff_id integer);

UPDATE public.guest_access_settings SET enabled = false WHERE singleton;
INSERT INTO auth.users (id, email, created_at) VALUES
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70601', 'rpc-guard-admin@example.invalid', now()),
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70602', 'rpc-guard-user@example.invalid', now()),
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70603', 'rpc-guard-pending@example.invalid', now()),
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70604', 'rpc-guard-guest@example.invalid', now());
INSERT INTO public.staff (id, user_id, department_id, current_station_id) VALUES
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70621', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70601', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70631', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70641'),
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70622', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70604', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70632', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70642');
INSERT INTO public.staff_basic_info (staff_id) VALUES (701), (704);
INSERT INTO public.user_staff_links (user_id, staff_id) VALUES
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70601', 701),
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70604', 704);
INSERT INTO public.user_roles (user_id, role_name) VALUES
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70601', 'system_admin'),
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70603', 'pending'),
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70604', 'guest');

-- Feature-disabled anonymous behavior remains unchanged.
SET LOCAL ROLE anon;
DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.role', 'anon', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  IF NOT public.can_assign_role('eacb8b21-4f82-47a3-b7d8-6c77e9c70601', 'administrator') THEN
	RAISE EXCEPTION 'Feature-disabled can_assign_role behavior changed';
  END IF;
END;
$$;
RESET ROLE;
UPDATE public.guest_access_settings SET enabled = true WHERE singleton;

SET LOCAL ROLE authenticated;
DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70603', true);
  BEGIN
	PERFORM public.can_assign_role('eacb8b21-4f82-47a3-b7d8-6c77e9c70601', 'administrator');
	RAISE EXCEPTION 'Pending caller inspected role assignment permissions';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
	PERFORM public.get_user_department_id('eacb8b21-4f82-47a3-b7d8-6c77e9c70601');
	RAISE EXCEPTION 'Pending caller queried another user department';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
	PERFORM public.get_user_department_id();
	RAISE EXCEPTION 'Pending caller read own operational department';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
	PERFORM public.get_user_staff_id();
	RAISE EXCEPTION 'Pending caller read staff identity';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
	PERFORM public.get_user_station_id();
	RAISE EXCEPTION 'Pending caller read station identity';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
	PERFORM public.get_staff_id_by_user_id('eacb8b21-4f82-47a3-b7d8-6c77e9c70601');
	RAISE EXCEPTION 'Pending caller read another user staff ID';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  PERFORM set_config('request.jwt.claim.sub', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70604', true);
  BEGIN
	PERFORM public.can_assign_role('eacb8b21-4f82-47a3-b7d8-6c77e9c70601', 'administrator');
	RAISE EXCEPTION 'Guest caller inspected role assignment permissions';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
	PERFORM public.get_user_department_id('eacb8b21-4f82-47a3-b7d8-6c77e9c70601');
	RAISE EXCEPTION 'Guest caller queried another user department';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
	PERFORM public.get_staff_id_by_user_id('eacb8b21-4f82-47a3-b7d8-6c77e9c70601');
	RAISE EXCEPTION 'Guest caller queried another user staff ID';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  IF public.get_staff_id_by_user_id('eacb8b21-4f82-47a3-b7d8-6c77e9c70604') <> 704 THEN
	RAISE EXCEPTION 'Guest cannot query its own linked staff ID';
  END IF;
  IF public.get_user_department_id() <> 'eacb8b21-4f82-47a3-b7d8-6c77e9c70632' THEN
	RAISE EXCEPTION 'Guest cannot query its own department';
  END IF;
  IF public.get_user_staff_id() <> 'eacb8b21-4f82-47a3-b7d8-6c77e9c70622'
	OR public.get_user_station_id() <> 'eacb8b21-4f82-47a3-b7d8-6c77e9c70642' THEN
	RAISE EXCEPTION 'Guest cannot read its own staff/station identity';
  END IF;

  -- Existing ordinary users retain prior helper behavior.
  PERFORM set_config('request.jwt.claim.sub', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70602', true);
  IF NOT public.can_assign_role('eacb8b21-4f82-47a3-b7d8-6c77e9c70601', 'administrator') THEN
	RAISE EXCEPTION 'Existing caller behavior changed';
  END IF;
  IF public.get_staff_id_by_user_id('eacb8b21-4f82-47a3-b7d8-6c77e9c70601') <> 701 THEN
	RAISE EXCEPTION 'Existing caller cannot query another staff ID';
  END IF;
  PERFORM public.get_user_department_id('eacb8b21-4f82-47a3-b7d8-6c77e9c70601');
END;
$$;
RESET ROLE;

SET LOCAL ROLE anon;
DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.role', 'anon', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  BEGIN
	PERFORM public.can_assign_role('eacb8b21-4f82-47a3-b7d8-6c77e9c70601', 'administrator');
	RAISE EXCEPTION 'Anonymous caller inspected role assignment permissions';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
	PERFORM public.get_user_department_id();
	RAISE EXCEPTION 'Anonymous caller read operational department';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
	PERFORM public.get_user_staff_id();
	RAISE EXCEPTION 'Anonymous caller read staff identity';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
	PERFORM public.get_user_station_id();
	RAISE EXCEPTION 'Anonymous caller read station identity';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
	PERFORM public.get_staff_id_by_user_id('eacb8b21-4f82-47a3-b7d8-6c77e9c70601');
	RAISE EXCEPTION 'Anonymous caller read another user staff ID';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$$;
RESET ROLE;

-- Internal service-role invocations remain available with the feature enabled.
SET LOCAL ROLE service_role;
DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.role', 'service_role', true);
  PERFORM set_config('request.jwt.claim.sub', '', true);
  IF NOT public.can_assign_role('eacb8b21-4f82-47a3-b7d8-6c77e9c70601', 'administrator') THEN
	RAISE EXCEPTION 'Service role lost can_assign_role access';
  END IF;
  PERFORM public.get_user_department_id('eacb8b21-4f82-47a3-b7d8-6c77e9c70601');
  IF public.get_staff_id_by_user_id('eacb8b21-4f82-47a3-b7d8-6c77e9c70601') <> 701 THEN
    RAISE EXCEPTION 'Service role lost arbitrary staff lookup';
  END IF;
  PERFORM public.get_user_staff_id();
  PERFORM public.get_user_station_id();
END;
$$;
RESET ROLE;
ROLLBACK;
