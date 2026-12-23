BEGIN;

INSERT INTO auth.users (id, email, created_at) VALUES
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70201', 'guest-test-admin@example.invalid', now()),
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70202', 'guest-test-legacy@example.invalid', now()),
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70205', 'guest-test-conflicting@example.invalid', now());
INSERT INTO public.user_roles (user_id, role_name) VALUES
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70201', 'system_admin'),
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70205', 'system_admin'),
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70205', 'guest');
SET LOCAL ROLE authenticated;
DO $$
BEGIN
  IF public.guest_access_is_enabled() THEN RAISE EXCEPTION 'Feature should be disabled'; END IF;
  IF (SELECT count(*) FROM pg_policies WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname LIKE 'guest_access_%' AND permissive = 'RESTRICTIVE') <> 8 THEN
    RAISE EXCEPTION 'Storage objects are missing restrictive guest guards';
  END IF;
  PERFORM set_config('request.jwt.claim.sub', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70201', true);
  BEGIN
    PERFORM public.system_admin_set_user_role('eacb8b21-4f82-47a3-b7d8-6c77e9c70202', 'guest');
    RAISE EXCEPTION 'Guest role assigned while feature disabled';
  EXCEPTION WHEN object_not_in_prerequisite_state THEN NULL;
  END;
END;
$$;
RESET ROLE;
UPDATE public.guest_access_settings SET enabled = true WHERE singleton;
INSERT INTO auth.users (id, email, created_at) VALUES
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70203', 'guest-test-pending@example.invalid', now()),
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70204', 'guest-test-approved@example.invalid', now());
INSERT INTO public."02_admin_register_fd2_cities" (name) VALUES ('guest-test-city');
INSERT INTO public."01_home_guestbook" (name, message, is_approved) VALUES
  ('guest-visibility-fixture', 'approved', true), ('guest-visibility-fixture', 'unapproved', false);
CREATE POLICY guest_test_update ON public."01_home_guestbook" FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY guest_test_delete ON public."01_home_guestbook" FOR DELETE TO authenticated USING (true);

DO $$
BEGIN
  IF (SELECT count(*) FROM public.user_roles WHERE user_id IN (
	'eacb8b21-4f82-47a3-b7d8-6c77e9c70203', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70204'
  ) AND role_name = 'pending') <> 2 THEN RAISE EXCEPTION 'New registrations were not pending'; END IF;
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70202') THEN
	RAISE EXCEPTION 'Disabled feature changed legacy accounts';
  END IF;
END;
$$;

SET LOCAL ROLE authenticated;
DO $$
DECLARE n integer;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70205', true);
  BEGIN
    PERFORM public.system_admin_list_users();
    RAISE EXCEPTION 'Conflicting administrator can list users';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.system_admin_set_user_role('eacb8b21-4f82-47a3-b7d8-6c77e9c70203', 'user');
    RAISE EXCEPTION 'Conflicting administrator can assign roles';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70203', true);
  SELECT count(*) INTO n FROM public."02_admin_register_fd2_cities" WHERE name = 'guest-test-city';
  IF n <> 0 THEN RAISE EXCEPTION 'Pending user can read non-home data'; END IF;
  SELECT count(*) INTO n FROM public."01_home_guestbook" WHERE name = 'guest-visibility-fixture';
  IF n <> 1 THEN RAISE EXCEPTION 'Pending user cannot see only approved guestbook entries'; END IF;
  BEGIN
    PERFORM public.reserve_manual_emergency_incident_number();
    RAISE EXCEPTION 'Pending user reserved an incident number';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    PERFORM public.allocate_emergency_incident_number(now()::timestamp);
    RAISE EXCEPTION 'Pending user called the incident allocator';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  INSERT INTO public."01_home_guestbook" (name, message, is_approved) VALUES ('guest-test', 'pending entry', false);
  BEGIN
	INSERT INTO public."01_home_guestbook" (name, message, is_approved) VALUES ('guest-test', 'approved entry', true);
	RAISE EXCEPTION 'Pending user submitted approved guestbook entry';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
	INSERT INTO public."01_home_contact_us" (name, email, subject, message) VALUES ('guest-test', 'guest@example.invalid', 'test', 'test');
	RAISE EXCEPTION 'Pending user inserted contact message';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  UPDATE public."01_home_guestbook" SET message = 'changed' WHERE name = 'guest-test';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'Pending user updated guestbook'; END IF;
  DELETE FROM public."01_home_guestbook" WHERE name = 'guest-test';
  GET DIAGNOSTICS n = ROW_COUNT;
  IF n <> 0 THEN RAISE EXCEPTION 'Pending user deleted guestbook'; END IF;
  BEGIN
	PERFORM public.system_admin_set_user_role('eacb8b21-4f82-47a3-b7d8-6c77e9c70203', 'system_admin');
	RAISE EXCEPTION 'Pending user assigned a role';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70201', true);
  IF public.system_admin_set_user_role('eacb8b21-4f82-47a3-b7d8-6c77e9c70204', 'guest') <> 'guest' THEN
	RAISE EXCEPTION 'Guest approval failed';
  END IF;
  PERFORM set_config('request.jwt.claim.sub', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70204', true);
  SELECT count(*) INTO n FROM public."02_admin_register_fd2_cities" WHERE name = 'guest-test-city';
  IF n <> 1 THEN RAISE EXCEPTION 'Guest cannot read non-home data'; END IF;
  SELECT count(*) INTO n FROM public."01_home_guestbook" WHERE name = 'guest-visibility-fixture';
  IF n <> 1 THEN RAISE EXCEPTION 'Guest cannot see only approved guestbook entries'; END IF;
  BEGIN
    PERFORM public.reserve_manual_emergency_incident_number();
    RAISE EXCEPTION 'Guest reserved an incident number';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  INSERT INTO public."01_home_guestbook" (name, message, is_approved) VALUES ('guest-test', 'guest entry', false);
  BEGIN
	INSERT INTO public."01_home_contact_us" (name, email, subject, message) VALUES ('guest-test', 'guest@example.invalid', 'test', 'test');
	RAISE EXCEPTION 'Guest inserted contact message';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70202', true);
  SELECT count(*) INTO n FROM public."01_home_guestbook" WHERE name = 'guest-visibility-fixture';
  IF n <> 2 THEN RAISE EXCEPTION 'Legacy user cannot moderate guestbook entries'; END IF;
  INSERT INTO public."01_home_contact_us" (name, email, subject, message) VALUES ('guest-test', 'guest@example.invalid', 'test', 'legacy access');
END;
$$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$
DECLARE n integer;
BEGIN
  IF NOT public.guest_access_is_enabled() THEN RAISE EXCEPTION 'Anonymous registration cannot see enabled feature state'; END IF;
  SELECT count(*) INTO n FROM public."02_admin_register_fd2_cities" WHERE name = 'guest-test-city';
  IF n <> 0 THEN RAISE EXCEPTION 'Anonymous API key can read non-home data'; END IF;
  SELECT count(*) INTO n FROM public."01_home_guestbook" WHERE name = 'guest-visibility-fixture';
  IF n <> 1 THEN RAISE EXCEPTION 'Anonymous API key cannot see only approved guestbook entries'; END IF;
  INSERT INTO public."01_home_guestbook" (name, message, is_approved) VALUES ('guest-test', 'anonymous entry', false);
  BEGIN
    INSERT INTO public."01_home_guestbook" (name, message, is_approved) VALUES ('guest-test', 'approved entry', true);
    RAISE EXCEPTION 'Anonymous user submitted approved guestbook entry';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
    INSERT INTO public."01_home_contact_us" (name, email, subject, message) VALUES ('guest-test', 'guest@example.invalid', 'test', 'anonymous bypass');
    RAISE EXCEPTION 'Anonymous API key can insert contact message';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$$;
RESET ROLE;
ROLLBACK;
