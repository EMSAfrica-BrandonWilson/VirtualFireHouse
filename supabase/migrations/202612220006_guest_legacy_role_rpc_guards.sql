BEGIN;

CREATE OR REPLACE FUNCTION public.has_role(role_name text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
BEGIN
  IF public.guest_access_is_enabled() AND EXISTS (
	SELECT 1 FROM public.user_roles ur
	WHERE ur.user_id = auth.uid() AND ur.role_name IN ('pending', 'guest')
  ) THEN
	RETURN FALSE;
  END IF;

  RETURN EXISTS (
	SELECT 1 FROM public.user_roles ur
	WHERE ur.user_id = auth.uid() AND ur.role_name = has_role.role_name
  );
END;
$$;

CREATE OR REPLACE FUNCTION public.has_functional_access(functional_area text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
BEGIN
  IF public.guest_access_is_enabled() AND EXISTS (
	SELECT 1 FROM public.user_roles ur
	WHERE ur.user_id = auth.uid() AND ur.role_name IN ('pending', 'guest')
  ) THEN
	RETURN FALSE;
  END IF;

  IF public.has_role('Super Admin') THEN
	RETURN TRUE;
  END IF;

  CASE functional_area
	WHEN 'Homepage' THEN
	  RETURN public.has_role('Super Admin') OR public.has_role('Service Admin') OR public.has_role('Department Admin');
	WHEN 'Emergency Administration' THEN
	  RETURN public.has_role('Super Admin') OR public.has_role('Service Admin') OR public.has_role('Department Admin');
	WHEN 'Emergency Control Centre' THEN
	  RETURN public.has_role('Super Admin') OR public.has_role('Service Admin') OR public.has_role('Department Admin') OR public.has_role('Control Centre Operator');
	WHEN 'Emergency Operations' THEN
	  RETURN public.has_role('Super Admin') OR public.has_role('Service Admin') OR public.has_role('Department Admin') OR public.has_role('Station Commander') OR public.has_role('Firefighter');
	WHEN 'Fire and Life Safety' THEN
	  RETURN public.has_role('Super Admin') OR public.has_role('Service Admin') OR public.has_role('Department Admin') OR public.has_role('Safety Officer');
	WHEN 'Maintenance and Repairs' THEN
	  RETURN public.has_role('Super Admin') OR public.has_role('Service Admin') OR public.has_role('Department Admin') OR public.has_role('Maintenance Officer');
	WHEN 'Training and Development' THEN
	  RETURN public.has_role('Super Admin') OR public.has_role('Service Admin') OR public.has_role('Department Admin') OR public.has_role('Training Officer');
	ELSE
	  RETURN FALSE;
  END CASE;
END;
$$;

CREATE OR REPLACE FUNCTION public.has_rank_access(target_rank text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
DECLARE
  user_rank_level integer;
  target_rank_level integer;
BEGIN
  IF public.guest_access_is_enabled() AND EXISTS (
	SELECT 1 FROM public.user_roles ur
	WHERE ur.user_id = auth.uid() AND ur.role_name IN ('pending', 'guest')
  ) THEN
	RETURN FALSE;
  END IF;

  SELECT r.level INTO user_rank_level
  FROM public.profiles p
  JOIN public."02_admin_staff_9_ranks" r ON r.id = p.rank_id
  WHERE p.user_id = auth.uid()
  LIMIT 1;

  SELECT r.level INTO target_rank_level
  FROM public."02_admin_staff_9_ranks" r
  WHERE r.name = has_rank_access.target_rank
  LIMIT 1;

  IF user_rank_level IS NULL OR target_rank_level IS NULL THEN
	IF to_regclass('public.staff') IS NULL OR to_regclass('public.ranks') IS NULL THEN
	  RETURN FALSE;
	END IF;

	EXECUTE 'SELECT r.rank_level FROM public.staff s JOIN public.ranks r ON s.rank_id = r.id WHERE s.user_id = $1 LIMIT 1'
	  INTO user_rank_level USING auth.uid();
	EXECUTE 'SELECT r.rank_level FROM public.ranks r WHERE r.rank_name = $1 LIMIT 1'
	  INTO target_rank_level USING has_rank_access.target_rank;
  END IF;

  IF user_rank_level IS NULL OR target_rank_level IS NULL THEN
	RETURN FALSE;
  END IF;

  RETURN user_rank_level <= target_rank_level;
END;
$$;

NOTIFY pgrst, 'reload schema';
COMMIT;
