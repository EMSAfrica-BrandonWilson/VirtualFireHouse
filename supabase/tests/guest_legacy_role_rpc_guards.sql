BEGIN;

UPDATE public.guest_access_settings SET enabled = false WHERE singleton;
INSERT INTO public."02_admin_staff_9_ranks" (code, name, level) VALUES ('GGR_TEST', 'Guest Guard Rank', 1);
INSERT INTO auth.users (id, email, created_at) VALUES
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70651', 'role-rpc-pending@example.invalid', now()),
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70652', 'role-rpc-guest@example.invalid', now()),
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70653', 'role-rpc-user@example.invalid', now());

INSERT INTO public.user_roles (user_id, role_name) VALUES
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70651', 'pending'),
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70652', 'guest'),
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70653', 'Super Admin');
INSERT INTO public.profiles (user_id, rank_id)
SELECT 'eacb8b21-4f82-47a3-b7d8-6c77e9c70652', id FROM public."02_admin_staff_9_ranks" WHERE code = 'GGR_TEST';
INSERT INTO public.profiles (user_id, rank_id)
SELECT 'eacb8b21-4f82-47a3-b7d8-6c77e9c70653', id FROM public."02_admin_staff_9_ranks" WHERE code = 'GGR_TEST';

UPDATE public.guest_access_settings SET enabled = true WHERE singleton;
SET LOCAL ROLE authenticated;
DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70651', true);
  IF public.has_role('pending') OR public.has_functional_access('Homepage') OR public.has_rank_access('Guest Guard Rank') THEN
	RAISE EXCEPTION 'Pending account received legacy authorization through role RPCs';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70652', true);
  IF public.has_role('guest') OR public.has_functional_access('Homepage') OR public.has_rank_access('Guest Guard Rank') THEN
	RAISE EXCEPTION 'Guest account received legacy authorization through role RPCs';
  END IF;

  PERFORM set_config('request.jwt.claim.sub', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70653', true);
  IF NOT public.has_role('Super Admin') OR NOT public.has_functional_access('Homepage') OR NOT public.has_rank_access('Guest Guard Rank') THEN
	RAISE EXCEPTION 'Existing role, functional-access, or rank behavior changed while guest access is enabled';
  END IF;
END;
$$;
RESET ROLE;

UPDATE public.guest_access_settings SET enabled = false WHERE singleton;
SET LOCAL ROLE authenticated;
DO $$
BEGIN
  PERFORM set_config('request.jwt.claim.role', 'authenticated', true);
  PERFORM set_config('request.jwt.claim.sub', 'eacb8b21-4f82-47a3-b7d8-6c77e9c70652', true);
  IF NOT public.has_role('guest') OR NOT public.has_rank_access('Guest Guard Rank') THEN
	RAISE EXCEPTION 'Feature-disabled guest role or rank RPC behavior changed';
  END IF;
END;
$$;
RESET ROLE;
ROLLBACK;
