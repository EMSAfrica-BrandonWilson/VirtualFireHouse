BEGIN;
UPDATE public.guest_access_settings SET enabled = true WHERE singleton;
INSERT INTO auth.users (id, email, raw_user_meta_data, created_at) VALUES
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70301', 'outbox-registrant@example.invalid', '{"full_name":"Test Registrant"}', now());
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.guest_registration_events WHERE user_id = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70301' AND expanded_at IS NULL) THEN
	RAISE EXCEPTION 'Registration without an administrator must remain queued';
  END IF;
END;
$$;
INSERT INTO auth.users (id, email, created_at) VALUES
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70302', 'outbox-admin@example.invalid', now());
UPDATE public.user_roles SET role_name = 'system_admin' WHERE user_id = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70302';
SET LOCAL ROLE authenticated;
DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70301', true);
  BEGIN
	PERFORM public.guest_notification_set_phone('+15555550123');
	RAISE EXCEPTION 'Non-admin configured notification phone';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
	PERFORM public.guest_notification_status();
	RAISE EXCEPTION 'Non-admin accessed notification status';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70302', true);
  BEGIN
	PERFORM public.guest_notification_set_phone('not a number');
	RAISE EXCEPTION 'Invalid phone accepted';
  EXCEPTION WHEN invalid_parameter_value THEN NULL;
  END;
  PERFORM public.guest_notification_set_phone('+15555550123');
  BEGIN
	PERFORM public.guest_notifications_expand();
	RAISE EXCEPTION 'Authenticated user invoked worker function';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$$;
RESET ROLE;
INSERT INTO public.guest_registration_deliveries (user_id, administrator_id, channel, last_error)
VALUES ('eacb8b21-4f82-47a3-b7d8-6c77e9c70301', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70302', 'whatsapp', 'paused WhatsApp failure');
SET LOCAL ROLE service_role;
DO $$
DECLARE job record; result boolean;
BEGIN
  IF public.guest_notifications_expand() <> 2 THEN RAISE EXCEPTION 'Pending registration events were not expanded'; END IF;
  SELECT * INTO job FROM public.guest_notification_claim();
  IF job.delivery_id IS NULL OR job.recipient_email <> 'outbox-admin@example.invalid' OR job.whatsapp_phone <> '+15555550123' THEN
	RAISE EXCEPTION 'Claim did not return expected recipient details';
  END IF;
  result := public.guest_notification_finish(job.delivery_id, gen_random_uuid(), true, NULL);
  IF result THEN RAISE EXCEPTION 'Invalid lease was accepted'; END IF;
  result := public.guest_notification_finish(job.delivery_id, job.lease_id, false, 'synthetic failure');
  IF NOT result THEN RAISE EXCEPTION 'Failed delivery could not be rescheduled'; END IF;
  SELECT * INTO job FROM public.guest_notification_claim();
  result := public.guest_notification_finish(job.delivery_id, job.lease_id, true, NULL);
  IF NOT result THEN RAISE EXCEPTION 'Successful delivery could not be recorded'; END IF;
  SELECT * INTO job FROM public.guest_notification_claim();
  IF FOUND THEN RAISE EXCEPTION 'Paused WhatsApp delivery was claimed'; END IF;
END;
$$;
RESET ROLE;
SET LOCAL ROLE authenticated;
DO $$
DECLARE state record;
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70302', true);
  SELECT * INTO state FROM public.guest_notification_status();
  IF NOT state.enabled OR state.whatsapp_phone <> '+15555550123' OR state.pending_count <> 1 OR state.failed_count <> 1 OR state.unassigned_count <> 0 OR state.last_error <> 'synthetic failure' THEN
    RAISE EXCEPTION 'Email notification health status was incorrect';
  END IF;
END;
$$;
RESET ROLE;
DO $$
BEGIN
  IF (SELECT count(*) FROM public.guest_registration_deliveries WHERE channel = 'email') <> 2 THEN RAISE EXCEPTION 'Expected one email per registration'; END IF;
  IF (SELECT count(*) FROM public.guest_registration_deliveries WHERE channel = 'whatsapp' AND status = 'pending' AND attempts = 0) <> 1 THEN RAISE EXCEPTION 'Existing WhatsApp delivery was not preserved'; END IF;
  IF (SELECT count(*) FROM public.guest_registration_deliveries WHERE status = 'sent') <> 1 THEN RAISE EXCEPTION 'Sent delivery not recorded'; END IF;
  IF (SELECT count(*) FROM public.guest_registration_deliveries WHERE status = 'pending' AND attempts = 1 AND next_attempt_at > now() AND last_error = 'synthetic failure') <> 1 THEN
	RAISE EXCEPTION 'Failed delivery was not retained for retry';
  END IF;
END;
$$;
ROLLBACK;
