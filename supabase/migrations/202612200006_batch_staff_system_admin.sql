BEGIN;

DO $migration$
DECLARE
  definition text;
  updated text;
BEGIN
  SELECT pg_get_functiondef('public.batch_update_staff_assignments(integer[],integer,integer,integer,integer)'::regprocedure) INTO definition;
  IF strpos(definition, 'IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role_name = ''system_admin'') THEN') > 0 THEN
	RETURN;
  END IF;
  updated := replace(definition,
	'  IF staff_ids IS NULL OR cardinality(staff_ids) = 0',
	'  IF auth.uid() IS NULL OR NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role_name = ''system_admin'') THEN
	RAISE EXCEPTION ''System administrator access is required'' USING ERRCODE = ''42501'';
  END IF;
  IF staff_ids IS NULL OR cardinality(staff_ids) = 0');
  IF updated = definition THEN
	RAISE EXCEPTION 'Batch staff function does not match the expected definition';
  END IF;
  EXECUTE updated;
END;
$migration$;

NOTIFY pgrst, 'reload schema';
COMMIT;
