-- Opt-in installer for an isolated, already-configured project.
-- Do not use this pg_net scheduler in production: Supabase documents that queued
-- request headers (including the bearer secret below) are readable by database roles
-- that can use pg_net, and per-project RLS/grants cannot mitigate that exposure.
-- Prefer a trusted external scheduler with the dedicated secret stored out of band.
-- Prerequisites: run as postgres; enable pg_cron and pg_net; deploy the worker with
-- verify_jwt=false; set GUEST_NOTIFICATION_SCHEDULER_SECRET on the function; and add
-- these Vault secrets in the Dashboard: guest_notification_project_url,
-- guest_notification_anon_key, guest_notification_scheduler_secret.
-- The service-role key stays in the function environment and is never sent here.
DO $install$
DECLARE
  job record;
BEGIN
  IF current_user <> 'postgres' THEN
	RAISE EXCEPTION 'Run this installer as the postgres database role';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_cron') THEN
	RAISE EXCEPTION 'Enable pg_cron before installing the guest notification schedule';
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_extension WHERE extname = 'pg_net') THEN
	RAISE EXCEPTION 'Enable pg_net before installing the guest notification schedule';
  END IF;
  IF to_regclass('vault.decrypted_secrets') IS NULL THEN
	RAISE EXCEPTION 'Supabase Vault is unavailable';
  END IF;
  IF EXISTS (
	SELECT required.name
	FROM (VALUES
	  ('guest_notification_project_url'),
	  ('guest_notification_anon_key'),
	  ('guest_notification_scheduler_secret')
	) AS required(name)
	WHERE NOT EXISTS (
	  SELECT 1 FROM vault.decrypted_secrets secret
	  WHERE secret.name = required.name AND secret.decrypted_secret <> ''
	)
  ) THEN
	RAISE EXCEPTION 'Add all three named guest notification secrets to Supabase Vault';
  END IF;

  FOR job IN SELECT jobid FROM cron.job WHERE jobname = 'guest-registration-notifications' LOOP
	PERFORM cron.unschedule(job.jobid);
  END LOOP;

  PERFORM cron.schedule(
	'guest-registration-notifications',
	'* * * * *',
	$command$
	  SELECT net.http_post(
		url := (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'guest_notification_project_url')
		  || '/functions/v1/guest-registration-notifications',
		headers := jsonb_build_object(
		  'Content-Type', 'application/json',
		  'apikey', (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'guest_notification_anon_key'),
		  'Authorization', 'Bearer ' || (SELECT decrypted_secret FROM vault.decrypted_secrets WHERE name = 'guest_notification_scheduler_secret')
		),
		body := '{}'::jsonb,
		timeout_milliseconds := 75000
	  );
	$command$
  );
END;
$install$;
