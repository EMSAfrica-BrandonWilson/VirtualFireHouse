BEGIN;

CREATE OR REPLACE FUNCTION public.import_staff_basic_info(import_rows jsonb)
RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public
AS $$
DECLARE
  item jsonb;
  row_number integer;
  employee text;
  v_department_id integer;
  station_id integer;
  rank_id integer;
  shift_id integer;
  match_count integer;
  value_id text;
  value_name text;
  seen text[] := ARRAY[]::text[];
  processed integer := 0;
BEGIN
  IF jsonb_typeof(import_rows) IS DISTINCT FROM 'array' OR jsonb_array_length(import_rows) = 0 THEN
	RAISE EXCEPTION 'The import must contain at least one staff row';
  END IF;

  FOR item, row_number IN SELECT value, ordinality::integer + 1 FROM jsonb_array_elements(import_rows) WITH ORDINALITY LOOP
	BEGIN
	  IF jsonb_typeof(item) IS DISTINCT FROM 'object' THEN
		RAISE EXCEPTION 'Invalid row';
	  END IF;
	  employee := nullif(btrim(item->>'employeenumber'), '');
	  IF employee IS NULL THEN RAISE EXCEPTION 'EmployeeNumber is required'; END IF;
	  IF employee = ANY(seen) THEN RAISE EXCEPTION 'Duplicate EmployeeNumber in file'; END IF;
	  seen := array_append(seen, employee);

	  value_id := nullif(btrim(item->>'departmentid'), '');
	  value_name := nullif(btrim(item->>'departmentname'), '');
	  IF value_id IS NULL AND value_name IS NULL THEN RAISE EXCEPTION 'DepartmentId or DepartmentName is required'; END IF;
	  SELECT count(*), min(id) INTO match_count, v_department_id FROM public."02_admin_register_fd1_departments"
	  WHERE (value_id IS NULL OR id::text = value_id) AND (value_name IS NULL OR lower(btrim(dept_name)) = lower(value_name));
	  IF match_count <> 1 THEN RAISE EXCEPTION 'Department does not uniquely match an existing department'; END IF;

	  value_id := nullif(btrim(item->>'firestationid'), '');
	  value_name := coalesce(nullif(btrim(item->>'stationname'), ''), nullif(btrim(item->>'firestationname'), ''));
	  IF value_id IS NULL AND value_name IS NULL THEN RAISE EXCEPTION 'FireStationId or StationName is required'; END IF;
	  SELECT count(*), min(s.id) INTO match_count, station_id FROM public."02_admin_register_fd3_stations" s
	  WHERE s.department_id = v_department_id AND (value_id IS NULL OR s.id::text = value_id)
		AND (value_name IS NULL OR lower(btrim(s.fire_station_name)) = lower(value_name));
	  IF match_count <> 1 THEN RAISE EXCEPTION 'Station does not uniquely match the selected department'; END IF;

	  value_id := nullif(btrim(item->>'rankid'), '');
	  value_name := nullif(btrim(item->>'rankname'), '');
	  rank_id := NULL;
	  IF value_id IS NOT NULL OR value_name IS NOT NULL THEN
		SELECT count(*), min(r.id) INTO match_count, rank_id FROM public."02_admin_staff_9_ranks" r
		WHERE (r.department_id IS NULL OR r.department_id = v_department_id)
		  AND (value_id IS NULL OR r.id::text = value_id) AND (value_name IS NULL OR lower(btrim(r.name)) = lower(value_name));
		IF match_count <> 1 THEN RAISE EXCEPTION 'Rank does not uniquely match an existing rank'; END IF;
	  END IF;

	  value_id := nullif(btrim(item->>'operationalshiftid'), '');
	  value_name := coalesce(nullif(btrim(item->>'operationalshiftname'), ''), nullif(btrim(item->>'shiftname'), ''));
	  shift_id := NULL;
	  IF value_id IS NOT NULL OR value_name IS NOT NULL THEN
		SELECT count(*), min(id) INTO match_count, shift_id FROM public."02_admin_register_fd2_operational_shifts"
		WHERE (value_id IS NULL OR id::text = value_id) AND (value_name IS NULL OR lower(btrim(shift_name)) = lower(value_name));
		IF match_count <> 1 THEN RAISE EXCEPTION 'Shift does not uniquely match an existing shift'; END IF;
	  END IF;

	  IF (nullif(btrim(item->>'dateofbirth'), '') IS NOT NULL AND item->>'dateofbirth' !~ '^\d{4}-\d{2}-\d{2}$')
		OR (coalesce(nullif(btrim(item->>'employmentstartdate'), ''), nullif(btrim(item->>'hiredate'), '')) IS NOT NULL
		  AND coalesce(nullif(btrim(item->>'employmentstartdate'), ''), nullif(btrim(item->>'hiredate'), '')) !~ '^\d{4}-\d{2}-\d{2}$') THEN
		RAISE EXCEPTION 'Dates must use YYYY-MM-DD';
	  END IF;

	  INSERT INTO public."02_admin_staff_1_registration" AS staff
		(employee_number, first_name, middle_name, last_name, national_id_number, date_of_birth, gender, nationality,
		 telephone_number, email_address, employment_start_date, fire_dept_id, fire_station_id, rank_id, operational_shift_id)
	  VALUES
		(employee, nullif(btrim(item->>'firstname'), ''), nullif(btrim(item->>'middlename'), ''), nullif(btrim(item->>'lastname'), ''),
		 coalesce(nullif(btrim(item->>'nationalidnumber'), ''), nullif(btrim(item->>'idnumber'), '')),
		 nullif(btrim(item->>'dateofbirth'), '')::date, nullif(btrim(item->>'gender'), ''), nullif(btrim(item->>'nationality'), ''),
		 coalesce(nullif(btrim(item->>'telephonenumber'), ''), nullif(btrim(item->>'phonenumber'), '')),
		 coalesce(nullif(btrim(item->>'emailaddress'), ''), nullif(btrim(item->>'email'), '')),
		 coalesce(nullif(btrim(item->>'employmentstartdate'), ''), nullif(btrim(item->>'hiredate'), ''))::date,
		 v_department_id, station_id, rank_id, shift_id)
	  ON CONFLICT (employee_number) DO UPDATE SET
		first_name = coalesce(EXCLUDED.first_name, staff.first_name),
		middle_name = coalesce(EXCLUDED.middle_name, staff.middle_name),
		last_name = coalesce(EXCLUDED.last_name, staff.last_name),
		national_id_number = coalesce(EXCLUDED.national_id_number, staff.national_id_number),
		date_of_birth = coalesce(EXCLUDED.date_of_birth, staff.date_of_birth),
		gender = coalesce(EXCLUDED.gender, staff.gender),
		nationality = coalesce(EXCLUDED.nationality, staff.nationality),
		telephone_number = coalesce(EXCLUDED.telephone_number, staff.telephone_number),
		email_address = coalesce(EXCLUDED.email_address, staff.email_address),
		employment_start_date = coalesce(EXCLUDED.employment_start_date, staff.employment_start_date),
		fire_dept_id = EXCLUDED.fire_dept_id,
		fire_station_id = EXCLUDED.fire_station_id,
		rank_id = coalesce(EXCLUDED.rank_id, staff.rank_id),
		operational_shift_id = coalesce(EXCLUDED.operational_shift_id, staff.operational_shift_id),
		updated_at = now();
	  processed := processed + 1;
	EXCEPTION WHEN OTHERS THEN
	  RAISE EXCEPTION 'Row %: %', coalesce((item->>'_row')::integer, row_number), SQLERRM USING ERRCODE = SQLSTATE;
	END;
  END LOOP;
  RETURN processed;
END;
$$;

REVOKE ALL ON FUNCTION public.import_staff_basic_info(jsonb) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.import_staff_basic_info(jsonb) TO authenticated;

LOCK TABLE public."02_admin_staff_1_registration" IN SHARE ROW EXCLUSIVE MODE;
SELECT setval('public.staff_basic_info_staff_id_seq', greatest(
  (SELECT last_value FROM public.staff_basic_info_staff_id_seq),
  coalesce((SELECT max(staff_id) FROM public."02_admin_staff_1_registration"), 1)
), true);

NOTIFY pgrst, 'reload schema';
COMMIT;
