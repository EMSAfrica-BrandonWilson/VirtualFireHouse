BEGIN;

DO $migration$
DECLARE
  definition text;
  updated text;
BEGIN
  SELECT pg_get_functiondef('public.import_staff_basic_info(jsonb)'::regprocedure) INTO definition;
  updated := replace(definition,
	'RAISE EXCEPTION ''RankId and RankName do not match'';',
	'RAISE EXCEPTION ''RankId (%) and RankName (%) do not match; correct the file'', item->>''rankid'', item->>''rankname'';');
  IF updated = definition THEN
	RAISE EXCEPTION 'Staff import rank conflict validation did not match the expected definition';
  END IF;

  definition := updated;
  updated := replace(definition,
	'RAISE EXCEPTION ''Rank does not uniquely match an existing rank; provide its exact RankName'';',
	'RAISE EXCEPTION ''Rank does not uniquely match an existing rank (RankId: %, RankName: %); correct the file using a unique rank'', coalesce(nullif(btrim(item->>''rankid''), ''''), ''not provided''), coalesce(nullif(btrim(item->>''rankname''), ''''), ''not provided'');');
  IF updated = definition THEN
	RAISE EXCEPTION 'Staff import rank match validation did not match the expected definition';
  END IF;

  definition := updated;
  updated := replace(definition,
	'RAISE EXCEPTION ''Rank cannot be assigned because its RankId is shared by multiple ranks; correct the rank list first'';',
	'RAISE EXCEPTION ''Rank cannot be assigned because its RankId is shared by multiple ranks (RankId: %, RankName: %); correct the rank list first'', coalesce(nullif(btrim(item->>''rankid''), ''''), ''not provided''), coalesce(nullif(btrim(item->>''rankname''), ''''), ''not provided'');');
  IF updated = definition THEN
	RAISE EXCEPTION 'Staff import shared rank validation did not match the expected definition';
  END IF;

  EXECUTE updated;
END;
$migration$;

NOTIFY pgrst, 'reload schema';
COMMIT;
