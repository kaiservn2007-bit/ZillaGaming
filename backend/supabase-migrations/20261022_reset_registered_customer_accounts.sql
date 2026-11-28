CREATE OR REPLACE FUNCTION public.reset_registered_customer_accounts()
RETURNS integer
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  demo_customer_id uuid;
  registered_customer_ids uuid[];
  removed_count integer;
BEGIN
  SELECT user_id
  INTO demo_customer_id
  FROM public.users
  WHERE email = 'customer@zillagaming.vn';

  IF demo_customer_id IS NULL THEN
    RAISE EXCEPTION 'Default customer account is missing';
  END IF;

  SELECT COALESCE(array_agg(user_id), ARRAY[]::uuid[])
  INTO registered_customer_ids
  FROM public.users
  WHERE role = 'customer'
    AND email <> 'customer@zillagaming.vn';

  removed_count := cardinality(registered_customer_ids);
  IF removed_count = 0 THEN
    RETURN 0;
  END IF;

  UPDATE public.tickets
  SET creator_id = demo_customer_id
  WHERE creator_id = ANY(registered_customer_ids);

  UPDATE public.comments
  SET user_id = demo_customer_id
  WHERE user_id = ANY(registered_customer_ids);

  UPDATE public.tickets
  SET assignee_id = NULL
  WHERE assignee_id = ANY(registered_customer_ids);

  DELETE FROM public.users
  WHERE user_id = ANY(registered_customer_ids);

  RETURN removed_count;
END;
$$;

REVOKE ALL ON FUNCTION public.reset_registered_customer_accounts() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.reset_registered_customer_accounts() TO service_role;
