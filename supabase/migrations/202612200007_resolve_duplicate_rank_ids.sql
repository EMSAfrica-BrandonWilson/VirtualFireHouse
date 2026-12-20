BEGIN;

LOCK TABLE public."02_admin_staff_9_ranks", public."02_admin_staff_1_registration", public.profiles IN SHARE ROW EXCLUSIVE MODE;

CREATE TABLE IF NOT EXISTS public.unresolved_rank_ids (
  id integer PRIMARY KEY,
  previous_rank_names text[] NOT NULL
);
ALTER TABLE public.unresolved_rank_ids ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Authenticated users can view unresolved rank IDs" ON public.unresolved_rank_ids;
CREATE POLICY "Authenticated users can view unresolved rank IDs" ON public.unresolved_rank_ids
  FOR SELECT TO authenticated USING (true);
REVOKE ALL ON public.unresolved_rank_ids FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.unresolved_rank_ids TO authenticated;

INSERT INTO public.unresolved_rank_ids (id, previous_rank_names)
SELECT id, array_agg(name::text ORDER BY name, code)
FROM public."02_admin_staff_9_ranks"
GROUP BY id HAVING count(*) > 1
ON CONFLICT (id) DO NOTHING;

DO $repair$
DECLARE
  base_id bigint;
  last_sequence bigint;
  next_sequence bigint;
BEGIN
  SELECT greatest(
	coalesce((SELECT max(id) FROM public."02_admin_staff_9_ranks"), 0),
	coalesce((SELECT max(id) FROM public.unresolved_rank_ids), 0),
	coalesce((SELECT max(rank_id) FROM public."02_admin_staff_1_registration"), 0),
	coalesce((SELECT max(rank_id) FROM public.profiles), 0)
  ) INTO base_id;

  IF base_id + (SELECT count(*) FROM public."02_admin_staff_9_ranks" r JOIN public.unresolved_rank_ids u ON u.id = r.id) >= 2147483647 THEN
	RAISE EXCEPTION 'No available integer rank IDs';
  END IF;

  WITH replacements AS (
	SELECT r.code, (base_id + row_number() OVER (ORDER BY r.id, r.code))::integer AS new_id
	FROM public."02_admin_staff_9_ranks" r
	JOIN public.unresolved_rank_ids u ON u.id = r.id
  )
  UPDATE public."02_admin_staff_9_ranks" r SET id = replacements.new_id
  FROM replacements WHERE r.code = replacements.code;

  SELECT last_value INTO last_sequence FROM public.ranks_id_seq;
  SELECT greatest(last_sequence, base_id + 1, coalesce(max(id)::bigint + 1, 1))
  INTO next_sequence FROM public."02_admin_staff_9_ranks";
  EXECUTE format('ALTER SEQUENCE public.ranks_id_seq RESTART WITH %s', next_sequence);
END;
$repair$;

CREATE UNIQUE INDEX IF NOT EXISTS staff_ranks_unique_id ON public."02_admin_staff_9_ranks" (id);

CREATE OR REPLACE FUNCTION public.prevent_reserved_rank_id() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public
AS $$
BEGIN
  IF EXISTS (SELECT 1 FROM public.unresolved_rank_ids WHERE id = NEW.id) THEN
	RAISE EXCEPTION 'Rank ID % is reserved for unresolved employee assignments', NEW.id USING ERRCODE = '23514';
  END IF;
  RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.prevent_reserved_rank_id() FROM PUBLIC;
DROP TRIGGER IF EXISTS prevent_reserved_rank_id ON public."02_admin_staff_9_ranks";
CREATE TRIGGER prevent_reserved_rank_id BEFORE INSERT OR UPDATE OF id ON public."02_admin_staff_9_ranks"
FOR EACH ROW EXECUTE FUNCTION public.prevent_reserved_rank_id();

NOTIFY pgrst, 'reload schema';
COMMIT;
