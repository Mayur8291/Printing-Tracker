-- Reception needs the sales persona name. The Order API customer object has no coordinator.
-- App orders store that person on sa_orders.customer_sc_id (role 1). The dashboard
-- login cannot read the snapshot, so this function returns only the display name.

CREATE OR REPLACE FUNCTION public.reception_app_orders()
RETURNS TABLE (
  id text,
  order_code text,
  customer_name text,
  coordinator_name text,
  created_at timestamptz
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public, auth, pg_catalog
AS $$
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'Sign in required' USING ERRCODE = '42501';
  END IF;

  RETURN QUERY
  SELECT
    rows.id,
    rows.order_code,
    rows.customer_name,
    rows.coordinator_name,
    rows.created_at
  FROM (
    SELECT DISTINCT ON (s.id)
      s.id,
      s.order_code,
      nullif(btrim(s.customer->>'name'), '') AS customer_name,
      nullif(btrim(sc.name), '') AS coordinator_name,
      s.created_at
    FROM public.scott_orders s
    LEFT JOIN sa_snapshot_20261019.sa_orders o
      ON o.uc_order_id = s.id
     AND o.deleted_at IS NULL
     AND o.is_deleted IS NOT TRUE
    LEFT JOIN sa_snapshot_20261019.sa_users sc
      ON sc.id = o.customer_sc_id
     AND sc.role = 1
     AND sc.deleted_at IS NULL
     AND sc.disabled IS NOT TRUE
    ORDER BY s.id, o.id DESC NULLS LAST
  ) rows
  ORDER BY rows.created_at DESC NULLS LAST
  LIMIT 500;
END;
$$;

COMMENT ON FUNCTION public.reception_app_orders() IS
  'Order API rows for Reception. coordinator_name is the sales persona (role 1) on the matching app order.';

REVOKE ALL ON FUNCTION public.reception_app_orders() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.reception_app_orders() TO authenticated;
