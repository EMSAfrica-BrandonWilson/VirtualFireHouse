BEGIN;

LOCK TABLE public.guest_registration_events, public.guest_registration_deliveries IN EXCLUSIVE MODE;
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.guest_registration_deliveries WHERE channel = 'whatsapp' AND status = 'sending' AND lease_until > now()) THEN
	RAISE EXCEPTION 'A WhatsApp notification is in flight; wait for its lease to finish before pausing WhatsApp';
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.guest_notifications_expand()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
DECLARE event record; expanded integer := 0;
BEGIN
  FOR event IN SELECT user_id FROM public.guest_registration_events WHERE expanded_at IS NULL
	ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 50
  LOOP
	INSERT INTO public.guest_registration_deliveries (user_id, administrator_id, channel)
	  SELECT event.user_id, r.user_id, 'email'
	  FROM public.user_roles r
	  WHERE r.role_name = 'system_admin'
		AND (SELECT count(*) FROM public.user_roles all_roles WHERE all_roles.user_id = r.user_id) = 1
		AND EXISTS (SELECT 1 FROM auth.users u WHERE u.id = r.user_id)
	  ON CONFLICT (user_id, administrator_id, channel) DO NOTHING;
	IF EXISTS (SELECT 1 FROM public.guest_registration_deliveries d WHERE d.user_id = event.user_id AND d.channel = 'email') THEN
	  UPDATE public.guest_registration_events SET expanded_at = now() WHERE user_id = event.user_id;
	  expanded := expanded + 1;
	END IF;
  END LOOP;
  RETURN expanded;
END;
$$;

CREATE OR REPLACE FUNCTION public.guest_notification_claim()
RETURNS TABLE (delivery_id bigint, lease_id uuid, channel text, recipient_email text, whatsapp_phone text, registrant_email text, registrant_name text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
DECLARE claimed public.guest_registration_deliveries%ROWTYPE;
BEGIN
  SELECT d.* INTO claimed FROM public.guest_registration_deliveries d
	WHERE d.channel = 'email' AND ((d.status = 'pending' AND d.next_attempt_at <= now()) OR (d.status = 'sending' AND d.lease_until < now()))
	ORDER BY d.next_attempt_at, d.id FOR UPDATE SKIP LOCKED LIMIT 1;
  IF NOT FOUND THEN RETURN; END IF;
  UPDATE public.guest_registration_deliveries d
	SET status = 'sending', attempts = d.attempts + 1, lease_token = gen_random_uuid(), lease_until = now() + interval '5 minutes'
	WHERE d.id = claimed.id RETURNING d.* INTO claimed;
  RETURN QUERY
	SELECT claimed.id, claimed.lease_token, claimed.channel, a.email::text, c.whatsapp_phone,
	  u.email::text, coalesce(nullif(u.raw_user_meta_data->>'full_name', ''), 'New user')
	FROM auth.users a CROSS JOIN auth.users u
	LEFT JOIN public.guest_notification_contacts c ON c.administrator_id = a.id
	WHERE a.id = claimed.administrator_id AND u.id = claimed.user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.guest_notification_status()
RETURNS TABLE (enabled boolean, whatsapp_phone text, pending_count bigint, failed_count bigint, unassigned_count bigint, last_error text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
BEGIN
  IF auth.uid() IS NULL OR (SELECT count(*) FROM public.user_roles WHERE user_id = auth.uid()) <> 1
	OR NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role_name = 'system_admin') THEN
	RAISE EXCEPTION 'System administrator access is required' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY SELECT
	coalesce((SELECT s.enabled FROM public.guest_access_settings s WHERE s.singleton), false),
	(SELECT c.whatsapp_phone FROM public.guest_notification_contacts c WHERE c.administrator_id = auth.uid()),
	(SELECT count(*) FROM public.guest_registration_deliveries d WHERE d.administrator_id = auth.uid() AND d.channel = 'email' AND d.status <> 'sent'),
	(SELECT count(*) FROM public.guest_registration_deliveries d WHERE d.administrator_id = auth.uid() AND d.channel = 'email' AND d.status <> 'sent' AND d.last_error IS NOT NULL),
	(SELECT count(*) FROM public.guest_registration_events e WHERE e.expanded_at IS NULL),
	(SELECT d.last_error FROM public.guest_registration_deliveries d WHERE d.administrator_id = auth.uid() AND d.channel = 'email' AND d.status <> 'sent' AND d.last_error IS NOT NULL ORDER BY d.id DESC LIMIT 1);
END;
$$;

NOTIFY pgrst, 'reload schema';
COMMIT;
