BEGIN;
SET LOCAL ROLE authenticated;

DO $$
DECLARE
  first_code text := 'a' || left(replace(gen_random_uuid()::text, '-', ''), 9);
  second_code text := 'b' || left(replace(gen_random_uuid()::text, '-', ''), 9);
  new_code text := 'c' || left(replace(gen_random_uuid()::text, '-', ''), 9);
  changed integer;
BEGIN
  INSERT INTO public."02_admin_staff_9_ranks" (id, name, code, is_active)
  VALUES (-2000000000, 'First test rank', first_code, true), (-2000000000, 'Second test rank', second_code, true);

  UPDATE public."02_admin_staff_9_ranks" SET code = new_code, name = 'Updated rank' WHERE code = first_code;
  GET DIAGNOSTICS changed = ROW_COUNT;
  IF changed <> 1 OR NOT EXISTS (SELECT 1 FROM public."02_admin_staff_9_ranks" WHERE code = second_code AND name = 'Second test rank') THEN
	RAISE EXCEPTION 'Editing a rank affected another rank with the same numeric ID';
  END IF;

  BEGIN
	UPDATE public."02_admin_staff_9_ranks" SET code = second_code WHERE code = new_code;
	RAISE EXCEPTION 'Duplicate rank code was accepted';
  EXCEPTION WHEN unique_violation THEN
	NULL;
  END;

  UPDATE public."02_admin_staff_9_ranks" SET is_active = false WHERE code = new_code;
  IF NOT EXISTS (SELECT 1 FROM public."02_admin_staff_9_ranks" WHERE code = second_code AND is_active) THEN
	RAISE EXCEPTION 'Deactivating a rank affected another rank';
  END IF;
  DELETE FROM public."02_admin_staff_9_ranks" WHERE code = new_code;
  IF NOT EXISTS (SELECT 1 FROM public."02_admin_staff_9_ranks" WHERE code = second_code) THEN
	RAISE EXCEPTION 'Deleting a rank affected another rank';
  END IF;
END;
$$;
RESET ROLE;
ROLLBACK;
