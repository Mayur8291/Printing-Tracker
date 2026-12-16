-- The app recognizes both formats. Activate once, never reset a counter already in use.
BEGIN;
SET LOCAL lock_timeout='3s';
DO $activate$
DECLARE issued bigint; current_short bigint;
BEGIN
 SELECT last_value,short_last_value INTO STRICT issued,current_short
 FROM sa_domain.sales_order_counter WHERE singleton FOR UPDATE;
 IF current_short IS NOT NULL OR EXISTS(SELECT FROM sa_domain.sales_order_numbers WHERE order_number LIKE 'S-%' OR warehouse_code IS NOT NULL)
    OR issued<>(SELECT count(*) FROM sa_domain.sales_order_numbers)
    OR issued<>coalesce((SELECT max(substr(order_number,4)::bigint) FROM sa_domain.sales_order_numbers),0)
    OR (SELECT environment FROM sa_sync.environment_state WHERE singleton)='production' AND
      EXISTS(SELECT FROM sa_snapshot_20261019.sa_orders WHERE uc_order_id ~ '^S-[0-9]+$')
 THEN RAISE EXCEPTION 'Unexpected existing sales sequence'; END IF;
 UPDATE sa_domain.sales_order_counter SET short_last_value=0 WHERE singleton AND short_last_value IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'Series already active'; END IF;
END $activate$;
COMMIT;
