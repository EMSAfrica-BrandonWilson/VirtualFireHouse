-- Run after the role-management migration inside a transaction that is rolled back.
INSERT INTO auth.users (id, email, created_at) VALUES
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70101', 'role-test-admin@example.invalid', now()),
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70102', 'role-test-user@example.invalid', now()),
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70103', 'role-test-duplicate@example.invalid', now());
INSERT INTO public.user_roles (user_id, role_name) VALUES
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70101', 'system_admin'),
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70103', 'user'),
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70103', 'administrator');

CREATE FUNCTION pg_temp.reject_test_audit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'synthetic audit failure';
END;
$$;

DO $$
<<test>>
DECLARE
  admin_id uuid := 'eacb8b21-4f82-47a3-b7d8-6c77e9c70101';
  user_id uuid := 'eacb8b21-4f82-47a3-b7d8-6c77e9c70102';
  duplicate_id uuid := 'eacb8b21-4f82-47a3-b7d8-6c77e9c70103';
  actual text;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', user_id::text, true);
  BEGIN
	PERFORM public.system_admin_list_users();
	RAISE EXCEPTION 'Non-admin listing unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
	PERFORM public.system_admin_set_user_role(user_id, 'system_admin');
	RAISE EXCEPTION 'Non-admin assignment unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;

  PERFORM set_config('request.jwt.claim.sub', admin_id::text, true);
  SELECT role INTO actual FROM public.system_admin_list_users() WHERE id = user_id;
  IF actual IS DISTINCT FROM 'user' THEN RAISE EXCEPTION 'Default role was incorrect'; END IF;
  SELECT role INTO actual FROM public.system_admin_list_users() WHERE id = duplicate_id;
  IF actual IS DISTINCT FROM 'conflicting' THEN RAISE EXCEPTION 'Duplicate roles were not reported'; END IF;
  BEGIN
	PERFORM public.system_admin_set_user_role(admin_id, 'user');
	RAISE EXCEPTION 'Self-demotion unexpectedly succeeded';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
	PERFORM public.system_admin_set_user_role(user_id, 'Officer');
	RAISE EXCEPTION 'Invalid role unexpectedly succeeded';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  BEGIN
	PERFORM public.system_admin_set_user_role(duplicate_id, 'user');
	RAISE EXCEPTION 'Conflicting role assignment unexpectedly succeeded';
  EXCEPTION WHEN check_violation THEN NULL;
  END;
  actual := public.system_admin_set_user_role(user_id, 'administrator');
  IF actual IS DISTINCT FROM 'administrator' OR (SELECT count(*) FROM public.user_roles r WHERE r.user_id = test.user_id AND r.role_name = 'administrator') <> 1 THEN
	RAISE EXCEPTION 'Administrator assignment failed';
  END IF;
  IF (SELECT count(*) FROM public.system_role_change_audit a WHERE a.target_id = user_id AND a.old_role = 'user' AND a.new_role = 'administrator') <> 1 THEN
	RAISE EXCEPTION 'Role assignment was not audited';
  END IF;
  CREATE TRIGGER reject_test_audit BEFORE INSERT ON public.system_role_change_audit FOR EACH ROW EXECUTE FUNCTION pg_temp.reject_test_audit();
  BEGIN
	PERFORM public.system_admin_set_user_role(user_id, 'system_admin');
	RAISE EXCEPTION 'Audit failure unexpectedly succeeded';
  EXCEPTION WHEN raise_exception THEN
	IF SQLERRM <> 'synthetic audit failure' THEN RAISE; END IF;
  END;
  IF (SELECT count(*) FROM public.user_roles r WHERE r.user_id = test.user_id AND r.role_name = 'administrator') <> 1 THEN
	RAISE EXCEPTION 'Audit failure did not roll back role assignment';
  END IF;
  DROP TRIGGER reject_test_audit ON public.system_role_change_audit;
END;
$$;

SET LOCAL ROLE authenticated;
DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70101', true);
  IF NOT EXISTS (SELECT 1 FROM public.system_admin_list_users() WHERE id = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70102' AND role = 'administrator') THEN
    RAISE EXCEPTION 'Authenticated administrator cannot list assigned role';
  END IF;
  BEGIN
    PERFORM count(*) FROM public.system_role_change_audit;
    RAISE EXCEPTION 'Authenticated user can read audit table directly';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$$;
RESET ROLE;
