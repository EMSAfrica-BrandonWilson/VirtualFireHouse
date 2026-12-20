BEGIN;

DO $$
DECLARE
  admin_id uuid := gen_random_uuid();
  employee_id integer := -1900000010;
  rank_row record;
  reserved_id integer;
  result integer;
BEGIN
  IF EXISTS (SELECT id FROM public."02_admin_staff_9_ranks" GROUP BY id HAVING count(*) > 1) THEN
	RAISE EXCEPTION 'Duplicate rank IDs remain';
  END IF;
  IF EXISTS (SELECT 1 FROM public."02_admin_staff_9_ranks" r JOIN public.unresolved_rank_ids u ON u.id = r.id) THEN
	RAISE EXCEPTION 'A rank reuses an unresolved ID';
  END IF;
  SELECT id INTO reserved_id FROM public.unresolved_rank_ids LIMIT 1;
  IF reserved_id IS NULL THEN RAISE EXCEPTION 'Expected an unresolved ID'; END IF;
  BEGIN
	INSERT INTO public."02_admin_staff_9_ranks" (id, name, code) VALUES (reserved_id, 'Test', 'TEST_UNR');
	RAISE EXCEPTION 'Reserved ID was accepted';
  EXCEPTION WHEN check_violation THEN
	NULL;
  END;

  INSERT INTO public.user_roles (user_id, role_name) VALUES (admin_id, 'system_admin');
  INSERT INTO public."02_admin_staff_1_registration" (staff_id, employee_number, first_name, rank_id)
	VALUES (employee_id, 'rank-test-' || gen_random_uuid()::text, 'Test', reserved_id);
  PERFORM set_config('request.jwt.claim.sub', admin_id::text, true);
  SET LOCAL ROLE authenticated;
  FOR rank_row IN SELECT id FROM public."02_admin_staff_9_ranks" LOOP
	result := public.batch_update_staff_assignments(ARRAY[employee_id], NULL, NULL, NULL, rank_row.id);
	IF result <> 1 OR NOT EXISTS (SELECT 1 FROM public."02_admin_staff_1_registration" WHERE staff_id = employee_id AND rank_id = rank_row.id) THEN
	  RAISE EXCEPTION 'Rank % could not be assigned', rank_row.id;
	END IF;
  END LOOP;
  RESET ROLE;
END;
$$;
ROLLBACK;
