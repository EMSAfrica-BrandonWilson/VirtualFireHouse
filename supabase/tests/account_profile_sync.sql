-- Run inside a transaction that is rolled back.
INSERT INTO auth.users (id, email, created_at) VALUES
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70201', 'account-test@example.invalid', now());
INSERT INTO public.profiles (user_id, email) VALUES
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70201', 'account-test@example.invalid');
INSERT INTO public.user_roles (user_id, role_name) VALUES
  ('eacb8b21-4f82-47a3-b7d8-6c77e9c70201', 'administrator');
UPDATE auth.users SET email = 'account-test-updated@example.invalid'
  WHERE id = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70201';
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70201' AND email = 'account-test-updated@example.invalid') THEN
	RAISE EXCEPTION 'Profile email was not synchronized';
  END IF;
END;
$$;

CREATE TABLE public.account_test_reference_eacb8b21 (user_id uuid REFERENCES auth.users(id));
INSERT INTO public.account_test_reference_eacb8b21 VALUES ('eacb8b21-4f82-47a3-b7d8-6c77e9c70201');
DO $$
BEGIN
  BEGIN
	DELETE FROM auth.users WHERE id = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70201';
	RAISE EXCEPTION 'Deletion unexpectedly succeeded';
  EXCEPTION WHEN foreign_key_violation THEN NULL;
  END;
  IF NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70201') OR
	 NOT EXISTS (SELECT 1 FROM public.profiles WHERE user_id = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70201') THEN
	RAISE EXCEPTION 'Blocked deletion lost profile or role';
  END IF;
END;
$$;
DELETE FROM public.account_test_reference_eacb8b21;
DELETE FROM auth.users WHERE id = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70201';
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70201') OR
	 EXISTS (SELECT 1 FROM public.profiles WHERE user_id = 'eacb8b21-4f82-47a3-b7d8-6c77e9c70201') THEN
	RAISE EXCEPTION 'Deletion did not clean up role and profile';
  END IF;
END;
$$;
