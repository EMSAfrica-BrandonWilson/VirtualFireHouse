BEGIN;
-- Isolated schema-only test: these legacy report tables are absent from the export.
CREATE TABLE public.fire_stations_vfh (id integer, fire_station_name varchar);
CREATE TABLE public.user_fire_station_menu_items (id integer, fire_station_id integer);
CREATE TABLE public.fire_station_rooms (id integer, menu_item_id integer, fire_station_id integer, room_name varchar, room_type varchar, is_active boolean);
CREATE TABLE public.room_equipment (id uuid, room_id integer, equipment_name varchar, next_maintenance_due date, is_active boolean, value_usd numeric, quantity integer);
INSERT INTO public.fire_stations_vfh VALUES (1, 'Test Station');
INSERT INTO public.user_fire_station_menu_items VALUES (1, 1);
INSERT INTO public.fire_station_rooms VALUES (1, 1, 1, 'Test Room', 'Test', true);
INSERT INTO public.room_equipment VALUES ('eacb8b21-4f82-47a3-b7d8-6c77e9c70503', 1, 'Test Equipment', current_date, true, 10, 2);
UPDATE public.guest_access_settings SET enabled = true WHERE singleton;
INSERT INTO auth.users (id, email, created_at) VALUES
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70501', 'rpc-pending@example.invalid', now()),
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70502', 'rpc-guest@example.invalid', now());
UPDATE public.user_roles SET role_name = 'guest' WHERE user_id = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70502';
SET LOCAL ROLE authenticated;
DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70501', true);
  BEGIN
	PERFORM public.get_equipment_due_for_maintenance(30);
	RAISE EXCEPTION 'Pending account read maintenance data';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
	PERFORM public.get_fire_station_equipment_summary(1);
	RAISE EXCEPTION 'Pending account read equipment summary';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  PERFORM set_config('request.jwt.claim.sub', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70502', true);
  IF (SELECT count(*) FROM public.get_equipment_due_for_maintenance(30)) <> 1 THEN
    RAISE EXCEPTION 'Guest cannot read maintenance report';
  END IF;
  IF (SELECT count(*) FROM public.get_fire_station_equipment_summary(1) WHERE total_value = 20) <> 1 THEN
    RAISE EXCEPTION 'Guest cannot read equipment summary';
  END IF;
END;
$$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.sub', '', true);
  BEGIN
	PERFORM public.get_equipment_due_for_maintenance(30);
	RAISE EXCEPTION 'Anonymous account read maintenance data';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
  BEGIN
	PERFORM public.get_fire_station_equipment_summary(1);
	RAISE EXCEPTION 'Anonymous account read equipment summary';
  EXCEPTION WHEN insufficient_privilege THEN NULL;
  END;
END;
$$;
RESET ROLE;
UPDATE public.guest_access_settings SET enabled = false WHERE singleton;
SET LOCAL ROLE anon;
DO $$
BEGIN
  IF (SELECT count(*) FROM public.get_equipment_due_for_maintenance(30)) <> 1
    OR (SELECT count(*) FROM public.get_fire_station_equipment_summary(1) WHERE total_value = 20) <> 1 THEN
    RAISE EXCEPTION 'Disabled feature changed legacy report access';
  END IF;
END;
$$;
RESET ROLE;
ROLLBACK;
