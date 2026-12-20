BEGIN;
SELECT set_config('test.batch_admin', gen_random_uuid()::text, true),
       set_config('test.batch_administrator', gen_random_uuid()::text, true),
       set_config('test.batch_user', gen_random_uuid()::text, true);
INSERT INTO public.user_roles (user_id, role_name) VALUES
  (current_setting('test.batch_admin')::uuid, 'system_admin'),
  (current_setting('test.batch_administrator')::uuid, 'administrator'),
  (current_setting('test.batch_user')::uuid, 'user');
SELECT set_config('request.jwt.claim.sub', current_setting('test.batch_admin'), true);
SET LOCAL ROLE authenticated;
DO $$
DECLARE
  first_id integer := -1900000001;
  second_id integer := -1900000002;
  untouched_id integer := -1900000003;
  dept integer;
  station integer;
  other_dept integer;
  other_station integer;
  shift integer;
  unique_rank integer;
  missing_rank integer := -1900000000;
  suffix text := gen_random_uuid()::text;
  changed integer;
BEGIN
  SELECT s.department_id, s.id INTO dept, station FROM public."02_admin_register_fd3_stations" s
	JOIN public."02_admin_register_fd1_departments" d ON d.id = s.department_id LIMIT 1;
  SELECT s.department_id, s.id INTO other_dept, other_station FROM public."02_admin_register_fd3_stations" s
	JOIN public."02_admin_register_fd1_departments" d ON d.id = s.department_id WHERE s.department_id <> dept LIMIT 1;
  SELECT id INTO shift FROM public."02_admin_register_fd2_operational_shifts" LIMIT 1;
  SELECT id INTO unique_rank FROM public."02_admin_staff_9_ranks" GROUP BY id HAVING count(*) = 1 LIMIT 1;
  IF dept IS NULL OR other_dept IS NULL OR shift IS NULL OR unique_rank IS NULL OR EXISTS (SELECT 1 FROM public."02_admin_staff_9_ranks" WHERE id = missing_rank) THEN
	RAISE EXCEPTION 'Test requires two departments with stations, a shift, a unique rank, and an unused test rank ID';
  END IF;
  INSERT INTO public."02_admin_staff_1_registration" (staff_id, employee_number, first_name, fire_dept_id, fire_station_id)
  VALUES (first_id, 'batch-first-' || suffix, 'First', dept, station),
		 (second_id, 'batch-second-' || suffix, 'Second', dept, station),
		 (untouched_id, 'batch-third-' || suffix, 'Untouched', dept, station);
  FOR suffix IN SELECT unnest(ARRAY[current_setting('test.batch_administrator'), current_setting('test.batch_user'), '']) LOOP
	PERFORM set_config('request.jwt.claim.sub', suffix, true);
	BEGIN
	  PERFORM public.batch_update_staff_assignments(ARRAY[first_id], NULL, NULL, shift, NULL);
	  RAISE EXCEPTION 'Non-system administrator was allowed to update staff';
	EXCEPTION WHEN insufficient_privilege THEN
	  IF SQLERRM NOT LIKE '%System administrator access is required%' THEN RAISE; END IF;
	END;
  END LOOP;
  IF EXISTS (SELECT 1 FROM public."02_admin_staff_1_registration" WHERE staff_id = first_id AND operational_shift_id IS NOT NULL) THEN
	RAISE EXCEPTION 'Unauthorized batch changed an employee';
  END IF;
  PERFORM set_config('request.jwt.claim.sub', current_setting('test.batch_admin'), true);
  changed := public.batch_update_staff_assignments(ARRAY[first_id, second_id], other_dept, other_station, shift, unique_rank);
  IF changed <> 2 OR (SELECT count(*) FROM public."02_admin_staff_1_registration" WHERE staff_id IN (first_id, second_id) AND fire_dept_id = other_dept AND fire_station_id = other_station AND operational_shift_id = shift AND rank_id = unique_rank) <> 2
     OR EXISTS (SELECT 1 FROM public."02_admin_staff_1_registration" WHERE staff_id = untouched_id AND (fire_dept_id IS DISTINCT FROM dept OR fire_station_id IS DISTINCT FROM station OR operational_shift_id IS NOT NULL OR rank_id IS NOT NULL)) THEN
    RAISE EXCEPTION 'Update of all fields or untouched employee failed';
  END IF;
  changed := public.batch_update_staff_assignments(ARRAY[first_id, second_id], dept, station, NULL, NULL);
  IF changed <> 2 THEN RAISE EXCEPTION 'Reset of test department and station failed'; END IF;
  changed := public.batch_update_staff_assignments(ARRAY[first_id], NULL, NULL, shift, NULL);
  IF changed <> 1 OR NOT EXISTS (SELECT 1 FROM public."02_admin_staff_1_registration" WHERE staff_id = first_id AND fire_dept_id = dept AND fire_station_id = station AND operational_shift_id = shift AND rank_id = unique_rank) THEN
    RAISE EXCEPTION 'Single employee and single field update failed';
  END IF;
  changed := public.batch_update_staff_assignments(ARRAY[first_id, second_id], NULL, NULL, shift, unique_rank);
  IF changed <> 2 OR (SELECT count(*) FROM public."02_admin_staff_1_registration" WHERE staff_id IN (first_id, second_id) AND operational_shift_id = shift AND rank_id = unique_rank AND fire_dept_id = dept AND fire_station_id = station) <> 2
	 OR EXISTS (SELECT 1 FROM public."02_admin_staff_1_registration" WHERE staff_id = untouched_id AND (operational_shift_id IS NOT NULL OR rank_id IS NOT NULL)) THEN
	RAISE EXCEPTION 'Selected update or unchanged fields test failed';
  END IF;
  BEGIN
	PERFORM public.batch_update_staff_assignments(ARRAY[first_id, -1900000004], dept, station, NULL, NULL);
	RAISE EXCEPTION 'Missing employee was accepted';
  EXCEPTION WHEN raise_exception THEN
	IF SQLERRM NOT LIKE '%unavailable%' THEN RAISE; END IF;
  END;
  BEGIN
	PERFORM public.batch_update_staff_assignments(ARRAY[first_id, second_id], other_dept, NULL, NULL, NULL);
	RAISE EXCEPTION 'Incompatible department was accepted';
  EXCEPTION WHEN raise_exception THEN
	IF SQLERRM NOT LIKE '%does not belong%' THEN RAISE; END IF;
  END;
  IF EXISTS (SELECT 1 FROM public."02_admin_staff_1_registration" WHERE staff_id IN (first_id, second_id) AND fire_dept_id IS DISTINCT FROM dept) THEN
	RAISE EXCEPTION 'Incompatible batch changed a department';
  END IF;
  changed := public.batch_update_staff_assignments(ARRAY[first_id], other_dept, other_station, NULL, NULL);
  IF changed <> 1 OR NOT EXISTS (SELECT 1 FROM public."02_admin_staff_1_registration" WHERE staff_id = first_id AND fire_dept_id = other_dept AND fire_station_id = other_station) THEN
	RAISE EXCEPTION 'Compatible department and station update failed';
  END IF;
  BEGIN
	PERFORM public.batch_update_staff_assignments(ARRAY[first_id], NULL, NULL, NULL, missing_rank);
	RAISE EXCEPTION 'Missing rank was accepted';
  EXCEPTION WHEN raise_exception THEN
	IF SQLERRM NOT LIKE '%shared by multiple ranks%' THEN RAISE; END IF;
  END;
  BEGIN
	PERFORM public.batch_update_staff_assignments(ARRAY[first_id, first_id], NULL, NULL, shift, NULL);
	RAISE EXCEPTION 'Duplicate employees were accepted';
  EXCEPTION WHEN raise_exception THEN
	IF SQLERRM NOT LIKE '%distinct employee%' THEN RAISE; END IF;
  END;
  BEGIN
	PERFORM public.batch_update_staff_assignments(ARRAY[first_id], NULL, NULL, NULL, NULL);
	RAISE EXCEPTION 'Empty update was accepted';
  EXCEPTION WHEN raise_exception THEN
	IF SQLERRM NOT LIKE '%at least one field%' THEN RAISE; END IF;
  END;
  IF EXISTS (SELECT 1 FROM public."02_admin_staff_1_registration" WHERE staff_id = first_id AND (operational_shift_id IS DISTINCT FROM shift OR rank_id IS DISTINCT FROM unique_rank)) THEN
	RAISE EXCEPTION 'Rejected batch changed an employee';
  END IF;
END;
$$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$
BEGIN
  BEGIN
    PERFORM public.batch_update_staff_assignments(ARRAY[-1900000001], NULL, NULL, 1, NULL);
    RAISE EXCEPTION 'Anonymous execution was allowed';
  EXCEPTION WHEN insufficient_privilege THEN
    NULL;
  END;
END;
$$;
RESET ROLE;
ROLLBACK;
