BEGIN;

DO $migration$
DECLARE
  definition text;
  updated text;
BEGIN
  SELECT pg_get_functiondef('public.import_staff_basic_info(jsonb)'::regprocedure) INTO definition;
  updated := replace(definition,
	'(r.department_id IS NULL OR r.department_id = v_department_id)',
	'true');
  IF updated = definition THEN
	RAISE EXCEPTION 'Staff import rank lookup did not match the expected definition';
  END IF;

  definition := updated;
  updated := replace(definition,
	'value_name := nullif(btrim(item->>''rankname''), '''');',
	'value_name := nullif(btrim(item->>''rankname''), '''');
	  IF value_id IS NOT NULL AND value_id !~ ''^[0-9]+$'' THEN
		IF value_name IS NOT NULL AND lower(value_name) <> lower(value_id) THEN
		  RAISE EXCEPTION ''RankId and RankName do not match'';
		END IF;
		value_name := value_id;
		value_id := NULL;
	  END IF;');
  IF updated = definition THEN
	RAISE EXCEPTION 'Staff import rank input did not match the expected definition';
  END IF;

  definition := updated;
  updated := replace(definition,
	'IF match_count <> 1 THEN RAISE EXCEPTION ''Rank does not uniquely match an existing rank''; END IF;',
	'IF match_count <> 1 THEN RAISE EXCEPTION ''Rank does not uniquely match an existing rank; provide its exact RankName''; END IF;
		IF (SELECT count(*) FROM public."02_admin_staff_9_ranks" WHERE id = rank_id) <> 1 THEN
		  RAISE EXCEPTION ''Rank cannot be assigned because its RankId is shared by multiple ranks; correct the rank list first'';
		END IF;');
  IF updated = definition THEN
	RAISE EXCEPTION 'Staff import rank validation did not match the expected definition';
  END IF;
  EXECUTE updated;
END;
$migration$;

NOTIFY pgrst, 'reload schema';
COMMIT;
