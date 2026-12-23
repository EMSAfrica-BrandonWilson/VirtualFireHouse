BEGIN;

CREATE TABLE public.guest_notification_contacts (
  administrator_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  whatsapp_phone text NOT NULL CHECK (whatsapp_phone ~ '^\+[1-9][0-9]{7,14}$'),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.guest_registration_events (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  expanded_at timestamptz
);
CREATE TABLE public.guest_registration_deliveries (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES public.guest_registration_events(user_id) ON DELETE CASCADE,
  administrator_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  channel text NOT NULL CHECK (channel IN ('email', 'whatsapp')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'sending', 'sent')),
  attempts integer NOT NULL DEFAULT 0,
  next_attempt_at timestamptz NOT NULL DEFAULT now(),
  lease_token uuid,
  lease_until timestamptz,
  last_error text,
  sent_at timestamptz,
  UNIQUE (user_id, administrator_id, channel)
);
REVOKE ALL ON public.guest_notification_contacts, public.guest_registration_events, public.guest_registration_deliveries FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.guest_notification_set_phone(phone text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
BEGIN
  IF auth.uid() IS NULL OR (SELECT count(*) FROM public.user_roles WHERE user_id = auth.uid()) <> 1
	OR NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = auth.uid() AND role_name = 'system_admin') THEN
	RAISE EXCEPTION 'System administrator access is required' USING ERRCODE = '42501';
  END IF;
  IF phone IS NULL OR phone !~ '^\+[1-9][0-9]{7,14}$' THEN
	RAISE EXCEPTION 'A WhatsApp number in international format is required' USING ERRCODE = '22023';
  END IF;
  INSERT INTO public.guest_notification_contacts (administrator_id, whatsapp_phone)
	VALUES (auth.uid(), phone)
  ON CONFLICT (administrator_id) DO UPDATE SET whatsapp_phone = EXCLUDED.whatsapp_phone, updated_at = now();
END;
$$;
REVOKE ALL ON FUNCTION public.guest_notification_set_phone(text) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.guest_notification_set_phone(text) TO authenticated;

CREATE OR REPLACE FUNCTION public.guest_notifications_expand()
RETURNS integer LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
DECLARE event record; expanded integer := 0;
BEGIN
  FOR event IN SELECT user_id FROM public.guest_registration_events WHERE expanded_at IS NULL
	ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 50
  LOOP
	INSERT INTO public.guest_registration_deliveries (user_id, administrator_id, channel)
	  SELECT event.user_id, r.user_id, channels.channel
	  FROM public.user_roles r
	  CROSS JOIN (VALUES ('email'::text), ('whatsapp'::text)) AS channels(channel)
	  WHERE r.role_name = 'system_admin'
		AND (SELECT count(*) FROM public.user_roles all_roles WHERE all_roles.user_id = r.user_id) = 1
		AND EXISTS (SELECT 1 FROM auth.users u WHERE u.id = r.user_id)
	  ON CONFLICT (user_id, administrator_id, channel) DO NOTHING;
	IF EXISTS (SELECT 1 FROM public.guest_registration_deliveries d WHERE d.user_id = event.user_id) THEN
	  UPDATE public.guest_registration_events SET expanded_at = now() WHERE user_id = event.user_id;
	  expanded := expanded + 1;
	END IF;
  END LOOP;
  RETURN expanded;
END;
$$;
REVOKE ALL ON FUNCTION public.guest_notifications_expand() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guest_notifications_expand() TO service_role;

CREATE OR REPLACE FUNCTION public.guest_access_register_user()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
BEGIN
  IF (SELECT enabled FROM public.guest_access_settings WHERE singleton) THEN
	INSERT INTO public.user_roles (user_id, role_name) VALUES (NEW.id, 'pending');
	INSERT INTO public.guest_registration_events (user_id) VALUES (NEW.id);
	PERFORM public.guest_notifications_expand();
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.guest_access_register_user() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.guest_notification_claim()
RETURNS TABLE (delivery_id bigint, lease_id uuid, channel text, recipient_email text, whatsapp_phone text, registrant_email text, registrant_name text)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
DECLARE claimed public.guest_registration_deliveries%ROWTYPE;
BEGIN
  SELECT d.* INTO claimed FROM public.guest_registration_deliveries d
	WHERE (d.status = 'pending' AND d.next_attempt_at <= now()) OR (d.status = 'sending' AND d.lease_until < now())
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
REVOKE ALL ON FUNCTION public.guest_notification_claim() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guest_notification_claim() TO service_role;

CREATE OR REPLACE FUNCTION public.guest_notification_finish(delivery_id bigint, lease_id uuid, success boolean, error_message text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
DECLARE changed integer;
BEGIN
  IF success IS NULL THEN RAISE EXCEPTION 'Delivery result is required' USING ERRCODE = '22023'; END IF;
  UPDATE public.guest_registration_deliveries d SET
	status = CASE WHEN success THEN 'sent' ELSE 'pending' END,
	sent_at = CASE WHEN success THEN now() ELSE NULL END,
	next_attempt_at = CASE WHEN success THEN d.next_attempt_at ELSE now() + least(interval '1 hour', interval '1 minute' * power(2, least(d.attempts - 1, 6))) END,
	last_error = CASE WHEN success THEN NULL ELSE left(coalesce(error_message, 'Delivery failed'), 500) END,
	lease_token = NULL, lease_until = NULL
  WHERE d.id = delivery_id AND d.status = 'sending' AND d.lease_token = lease_id AND d.lease_until > now();
  GET DIAGNOSTICS changed = ROW_COUNT;
  RETURN changed = 1;
END;
$$;
REVOKE ALL ON FUNCTION public.guest_notification_finish(bigint, uuid, boolean, text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.guest_notification_finish(bigint, uuid, boolean, text) TO service_role;

NOTIFY pgrst, 'reload schema';
COMMIT;
