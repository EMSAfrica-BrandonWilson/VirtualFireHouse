BEGIN;

CREATE OR REPLACE FUNCTION public.guest_access_require_non_home_read()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
BEGIN
  IF (SELECT enabled FROM public.guest_access_settings WHERE singleton)
	AND (auth.uid() IS NULL OR NOT public.guest_access_can_read_non_home()) THEN
	RAISE EXCEPTION 'This account cannot access operational data' USING ERRCODE = '42501';
  END IF;
END;
$$;
REVOKE ALL ON FUNCTION public.guest_access_require_non_home_read() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.get_equipment_due_for_maintenance(days_ahead integer DEFAULT 30)
RETURNS TABLE(equipment_id uuid, equipment_name character varying, fire_station_name character varying, room_name character varying, next_maintenance_due date, days_until_due integer)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
BEGIN
  PERFORM public.guest_access_require_non_home_read();
  RETURN QUERY
	SELECT re.id, re.equipment_name, fs.fire_station_name, fsr.room_name,
	  re.next_maintenance_due, (re.next_maintenance_due - CURRENT_DATE)::integer
	FROM public.room_equipment re
	JOIN public.fire_station_rooms fsr ON re.room_id = fsr.id
	JOIN public.user_fire_station_menu_items ufsmi ON fsr.menu_item_id = ufsmi.id
	JOIN public.fire_stations_vfh fs ON ufsmi.fire_station_id = fs.id
	WHERE re.is_active = TRUE AND re.next_maintenance_due IS NOT NULL
	  AND re.next_maintenance_due <= CURRENT_DATE + INTERVAL '1 day' * days_ahead
	  AND re.next_maintenance_due >= CURRENT_DATE
	ORDER BY re.next_maintenance_due;
END;
$$;

CREATE OR REPLACE FUNCTION public.get_fire_station_equipment_summary(f_station_id integer)
RETURNS TABLE(room_name character varying, room_type character varying, equipment_count bigint, total_value numeric)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
BEGIN
  PERFORM public.guest_access_require_non_home_read();
  RETURN QUERY
	SELECT fsr.room_name, fsr.room_type, COUNT(re.id), COALESCE(SUM(re.value_usd * re.quantity), 0)
	FROM public.fire_station_rooms fsr
	LEFT JOIN public.room_equipment re ON fsr.id = re.room_id AND re.is_active = TRUE
	WHERE fsr.fire_station_id = f_station_id AND fsr.is_active = TRUE
	GROUP BY fsr.room_name, fsr.room_type ORDER BY fsr.room_name;
END;
$$;

NOTIFY pgrst, 'reload schema';
COMMIT;
