BEGIN;

CREATE OR REPLACE FUNCTION public.batch_update_staff_assignments(
  staff_ids integer[], department_id integer DEFAULT NULL, station_id integer DEFAULT NULL,
  shift_id integer DEFAULT NULL, selected_rank_id integer DEFAULT NULL
) RETURNS integer
LANGUAGE plpgsql SECURITY INVOKER SET search_path = pg_catalog, public
AS $$
DECLARE
  matched integer;
  updated integer;
BEGIN
  IF staff_ids IS NULL OR cardinality(staff_ids) = 0 OR array_position(staff_ids, NULL) IS NOT NULL
	 OR EXISTS (SELECT 1 FROM unnest(staff_ids) AS id GROUP BY id HAVING count(*) > 1) THEN
	RAISE EXCEPTION 'Select at least one distinct employee';
  END IF;
  IF department_id IS NULL AND station_id IS NULL AND shift_id IS NULL AND selected_rank_id IS NULL THEN
	RAISE EXCEPTION 'Select at least one field to update';
  END IF;
  IF department_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public."02_admin_register_fd1_departments" d WHERE d.id = department_id) THEN
	RAISE EXCEPTION 'Selected department no longer exists';
  END IF;
  IF station_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public."02_admin_register_fd3_stations" s WHERE s.id = station_id) THEN
	RAISE EXCEPTION 'Selected station no longer exists';
  END IF;
  IF shift_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM public."02_admin_register_fd2_operational_shifts" s WHERE s.id = shift_id) THEN
	RAISE EXCEPTION 'Selected shift no longer exists';
  END IF;
  IF selected_rank_id IS NOT NULL AND (SELECT count(*) FROM public."02_admin_staff_9_ranks" r WHERE r.id = selected_rank_id) <> 1 THEN
	RAISE EXCEPTION 'Selected rank ID is missing or shared by multiple ranks';
  END IF;

  PERFORM staff_id FROM public."02_admin_staff_1_registration" WHERE staff_id = ANY(staff_ids) ORDER BY staff_id FOR UPDATE;
  SELECT count(*) INTO matched FROM public."02_admin_staff_1_registration" WHERE staff_id = ANY(staff_ids);
  IF matched <> cardinality(staff_ids) THEN RAISE EXCEPTION 'One or more selected employees are unavailable'; END IF;
  IF (department_id IS NOT NULL OR station_id IS NOT NULL) AND EXISTS (
	SELECT 1 FROM public."02_admin_staff_1_registration" staff
	LEFT JOIN public."02_admin_register_fd3_stations" station ON station.id = coalesce(station_id, staff.fire_station_id)
	WHERE staff.staff_id = ANY(staff_ids) AND coalesce(station_id, staff.fire_station_id) IS NOT NULL
	  AND station.department_id IS DISTINCT FROM coalesce(batch_update_staff_assignments.department_id, staff.fire_dept_id)
  ) THEN
	RAISE EXCEPTION 'A selected station does not belong to the resulting department; choose a compatible station and department';
  END IF;

  UPDATE public."02_admin_staff_1_registration" staff SET
	fire_dept_id = coalesce(department_id, staff.fire_dept_id),
	fire_station_id = coalesce(station_id, staff.fire_station_id),
	operational_shift_id = coalesce(shift_id, staff.operational_shift_id),
	rank_id = coalesce(selected_rank_id, staff.rank_id),
	updated_at = now()
  WHERE staff.staff_id = ANY(staff_ids);
  GET DIAGNOSTICS updated = ROW_COUNT;
  IF updated <> cardinality(staff_ids) THEN RAISE EXCEPTION 'Not all selected employees could be updated'; END IF;
  RETURN updated;
END;
$$;

REVOKE ALL ON FUNCTION public.batch_update_staff_assignments(integer[], integer, integer, integer, integer) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.batch_update_staff_assignments(integer[], integer, integer, integer, integer) TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
