BEGIN;

LOCK TABLE public."02_admin_staff_9_ranks" IN SHARE ROW EXCLUSIVE MODE;
SELECT setval('public.ranks_id_seq', greatest(
  (SELECT last_value FROM public.ranks_id_seq),
  coalesce((SELECT max(id) FROM public."02_admin_staff_9_ranks"), 1)
), true);

COMMIT;
