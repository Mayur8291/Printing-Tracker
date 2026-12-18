-- Match ready-made product browsing. catalog_actor() enforces the catalogue
-- capability and commercial_context() checks access to the selected customer.
DO $migration$
DECLARE
  definition text := pg_get_functiondef('sa_domain.v1_category_brands(bigint,bigint,text,integer)'::regprocedure);
BEGIN
  IF strpos(definition, 'IF a.role_id NOT IN(3,10)') = 0 THEN
    RAISE EXCEPTION 'Unexpected category collection role check';
  END IF;
  EXECUTE replace(definition, 'IF a.role_id NOT IN(3,10)', 'IF a.role_id = 2');
END
$migration$;
