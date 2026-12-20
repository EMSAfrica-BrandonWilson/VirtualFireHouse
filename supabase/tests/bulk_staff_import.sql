BEGIN;

CREATE TEMPORARY SEQUENCE staff_import_test_ids MINVALUE -2147483648 START -2000000000;
ALTER TABLE public."02_admin_staff_1_registration" ALTER COLUMN staff_id SET DEFAULT nextval('pg_temp.staff_import_test_ids'::regclass);
GRANT USAGE ON SEQUENCE staff_import_test_ids TO authenticated;
SET LOCAL ROLE authenticated;

DO $$
DECLARE
  dept integer;
  station integer;
  employee text := 'test-import-' || gen_random_uuid()::text;
  untouched text := 'test-untouched-' || gen_random_uuid()::text;
  imported jsonb;
  invalid jsonb;
  result integer;
  chief_id integer;
  shared_id integer;
  shared_name text;
BEGIN
  SELECT s.department_id, s.id INTO dept, station
  FROM public."02_admin_register_fd3_stations" s
  JOIN public."02_admin_register_fd1_departments" d ON d.id = s.department_id LIMIT 1;
  IF dept IS NULL THEN RAISE EXCEPTION 'A department with a station is required for this test'; END IF;

  INSERT INTO public."02_admin_staff_1_registration" (employee_number, first_name, middle_name, rank_id)
  VALUES (employee, 'Before', 'Preserve', -2000000000), (untouched, 'Untouched', NULL, NULL);
  imported := jsonb_build_array(jsonb_build_object('employeenumber', employee, 'firstname', 'After', 'middlename', '', 'departmentid', dept::text, 'firestationid', station::text),
	jsonb_build_object('employeenumber', employee || '-new', 'firstname', 'New', 'departmentid', dept::text, 'firestationid', station::text));
  result := public.import_staff_basic_info(imported);
  IF result <> 2 OR NOT EXISTS (SELECT 1 FROM public."02_admin_staff_1_registration" WHERE employee_number = employee AND first_name = 'After' AND middle_name = 'Preserve' AND rank_id = -2000000000)
	 OR NOT EXISTS (SELECT 1 FROM public."02_admin_staff_1_registration" WHERE employee_number = employee || '-new' AND first_name = 'New' AND rank_id IS NULL)
	 OR NOT EXISTS (SELECT 1 FROM public."02_admin_staff_1_registration" WHERE employee_number = untouched) THEN
	RAISE EXCEPTION 'Create, update, optional preservation, or no-delete test failed';
  END IF;

  invalid := jsonb_build_array(jsonb_build_object('employeenumber', employee, 'firstname', 'Should roll back', 'departmentid', dept::text, 'firestationid', station::text),
	jsonb_build_object('employeenumber', employee, 'departmentid', dept::text, 'firestationid', station::text));
  BEGIN
	PERFORM public.import_staff_basic_info(invalid);
	RAISE EXCEPTION 'Duplicate employee number was accepted';
  EXCEPTION WHEN raise_exception THEN
	IF SQLERRM NOT LIKE '%Duplicate EmployeeNumber%' THEN RAISE; END IF;
  END;
  IF NOT EXISTS (SELECT 1 FROM public."02_admin_staff_1_registration" WHERE employee_number = employee AND first_name = 'After') THEN
	RAISE EXCEPTION 'Failed import did not roll back';
  END IF;
  SELECT id INTO chief_id FROM public."02_admin_staff_9_ranks" WHERE lower(name) = 'chief fire officer';
  IF chief_id IS NOT NULL AND (SELECT count(*) FROM public."02_admin_staff_9_ranks" WHERE id = chief_id) = 1 THEN
	PERFORM public.import_staff_basic_info(jsonb_build_array(jsonb_build_object('employeenumber', employee, 'departmentid', dept::text, 'firestationid', station::text, 'rankname', 'Chief Fire Officer')));
	IF NOT EXISTS (SELECT 1 FROM public."02_admin_staff_1_registration" WHERE employee_number = employee AND rank_id = chief_id) THEN
	  RAISE EXCEPTION 'Rank name was not assigned';
	END IF;
	PERFORM public.import_staff_basic_info(jsonb_build_array(jsonb_build_object('employeenumber', employee, 'departmentid', dept::text, 'firestationid', station::text, 'rankid', 'Chief Fire Officer')));
  END IF;
  SELECT id INTO shared_id FROM public."02_admin_staff_9_ranks" GROUP BY id HAVING count(*) > 1 LIMIT 1;
  IF shared_id IS NOT NULL THEN
	BEGIN
	  PERFORM public.import_staff_basic_info(jsonb_build_array(jsonb_build_object('employeenumber', employee, 'departmentid', dept::text, 'firestationid', station::text, 'rankid', shared_id::text)));
	  RAISE EXCEPTION 'Shared rank ID was accepted';
	EXCEPTION WHEN raise_exception THEN
	  IF SQLERRM NOT LIKE '%Rank does not uniquely match%' THEN RAISE; END IF;
	END;
	SELECT r.name INTO shared_name FROM public."02_admin_staff_9_ranks" r
	  WHERE r.id = shared_id AND (SELECT count(*) FROM public."02_admin_staff_9_ranks" other WHERE lower(btrim(other.name)) = lower(btrim(r.name))) = 1 LIMIT 1;
	IF shared_name IS NOT NULL THEN
	  BEGIN
		PERFORM public.import_staff_basic_info(jsonb_build_array(jsonb_build_object('employeenumber', employee, 'departmentid', dept::text, 'firestationid', station::text, 'rankname', shared_name)));
		RAISE EXCEPTION 'Name with shared rank ID was accepted';
	  EXCEPTION WHEN raise_exception THEN
		IF SQLERRM NOT LIKE '%RankId is shared%' THEN RAISE; END IF;
	  END;
	END IF;
  END IF;
  BEGIN
	PERFORM public.import_staff_basic_info('[]'::jsonb);
	RAISE EXCEPTION 'Empty file was accepted';
  EXCEPTION WHEN raise_exception THEN
	IF SQLERRM NOT LIKE '%at least one%' THEN RAISE; END IF;
  END;
  BEGIN
	PERFORM public.import_staff_basic_info(jsonb_build_array(jsonb_build_object('employeenumber', employee, 'departmentid', dept::text, 'firestationid', '-1')));
	RAISE EXCEPTION 'Invalid station was accepted';
  EXCEPTION WHEN raise_exception THEN
	IF SQLERRM NOT LIKE '%Station does not uniquely match%' THEN RAISE; END IF;
  END;
  BEGIN
	PERFORM public.import_staff_basic_info(jsonb_build_array(jsonb_build_object('employeenumber', employee, 'departmentid', dept::text, 'firestationid', station::text, 'rankid', '-1')));
	RAISE EXCEPTION 'Invalid rank was accepted';
  EXCEPTION WHEN raise_exception THEN
	IF SQLERRM NOT LIKE '%Rank does not uniquely match%' OR SQLERRM NOT LIKE '%RankId: -1%' THEN RAISE; END IF;
  END;
  BEGIN
	PERFORM public.import_staff_basic_info(jsonb_build_array(
	  jsonb_build_object('employeenumber', employee, 'firstname', 'Must roll back', 'departmentid', dept::text, 'firestationid', station::text),
	  jsonb_build_object('employeenumber', employee || '-another', '_row', 3, 'departmentid', dept::text, 'firestationid', station::text, 'rankname', 'Unmatched test rank')));
	RAISE EXCEPTION 'Unmatched rank was accepted';
  EXCEPTION WHEN raise_exception THEN
	IF SQLERRM NOT LIKE 'Row 3:%RankName: Unmatched test rank%' THEN RAISE; END IF;
  END;
  IF NOT EXISTS (SELECT 1 FROM public."02_admin_staff_1_registration" WHERE employee_number = employee AND first_name = 'After') THEN
	RAISE EXCEPTION 'Unmatched rank did not roll back earlier changes';
  END IF;
  BEGIN
	PERFORM public.import_staff_basic_info(jsonb_build_array(jsonb_build_object('employeenumber', employee, 'departmentid', dept::text, 'firestationid', station::text, 'rankid', 'First rank', 'rankname', 'Second rank')));
	RAISE EXCEPTION 'Conflicting ranks were accepted';
  EXCEPTION WHEN raise_exception THEN
	IF SQLERRM NOT LIKE '%RankId (First rank) and RankName (Second rank)%' THEN RAISE; END IF;
  END;
  BEGIN
	PERFORM public.import_staff_basic_info(jsonb_build_array(jsonb_build_object('employeenumber', employee, 'departmentid', dept::text, 'firestationid', station::text, 'dateofbirth', 'not-a-date')));
	RAISE EXCEPTION 'Invalid date was accepted';
  EXCEPTION WHEN raise_exception THEN
	IF SQLERRM NOT LIKE '%Dates must use YYYY-MM-DD%' THEN RAISE; END IF;
  END;
END;
$$;

RESET ROLE;
ROLLBACK;
