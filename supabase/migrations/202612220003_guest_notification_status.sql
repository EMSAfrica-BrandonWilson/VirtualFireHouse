BEGIN;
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
	(SELECT count(*) FROM public.guest_registration_deliveries d WHERE d.administrator_id = auth.uid() AND d.status <> 'sent'),
	(SELECT count(*) FROM public.guest_registration_deliveries d WHERE d.administrator_id = auth.uid() AND d.status <> 'sent' AND d.last_error IS NOT NULL),
	(SELECT count(*) FROM public.guest_registration_events e WHERE e.expanded_at IS NULL),
	(SELECT d.last_error FROM public.guest_registration_deliveries d WHERE d.administrator_id = auth.uid() AND d.status <> 'sent' AND d.last_error IS NOT NULL ORDER BY d.id DESC LIMIT 1);
END;
$$;
REVOKE ALL ON FUNCTION public.guest_notification_status() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.guest_notification_status() TO authenticated;
NOTIFY pgrst, 'reload schema';
COMMIT;
