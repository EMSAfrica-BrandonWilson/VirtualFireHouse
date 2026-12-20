BEGIN;

CREATE OR REPLACE FUNCTION public.sync_account_profile_and_role()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
	DELETE FROM public.user_roles WHERE user_id = OLD.id;
	DELETE FROM public.profiles WHERE user_id = OLD.id;
	RETURN OLD;
  END IF;
  UPDATE public.profiles SET email = NEW.email, updated_at = now() WHERE user_id = NEW.id;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.sync_account_profile_and_role() FROM PUBLIC, anon, authenticated;

DROP TRIGGER IF EXISTS sync_account_profile_email ON auth.users;
CREATE TRIGGER sync_account_profile_email AFTER UPDATE OF email ON auth.users
  FOR EACH ROW WHEN (OLD.email IS DISTINCT FROM NEW.email)
  EXECUTE FUNCTION public.sync_account_profile_and_role();
DROP TRIGGER IF EXISTS cleanup_account_profile_and_role ON auth.users;
CREATE TRIGGER cleanup_account_profile_and_role BEFORE DELETE ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.sync_account_profile_and_role();

COMMIT;
