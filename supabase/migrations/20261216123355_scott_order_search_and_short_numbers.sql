-- Public references are independent of numeric primary keys and Uniware's sequence.
-- Enable short numbering separately, after the compatible clients are live.
BEGIN;
SET LOCAL lock_timeout='4s';
SET LOCAL statement_timeout='30s';
DO $bootstrap$
BEGIN
 IF to_regclass('sa_domain.sales_order_numbers') IS NULL THEN
  IF (SELECT environment FROM sa_sync.environment_state WHERE singleton) IS DISTINCT FROM 'staging'
    THEN RAISE EXCEPTION 'Missing production numbering'; END IF;
  CREATE TABLE sa_domain.sales_order_counter(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
    last_value bigint NOT NULL CHECK(last_value BETWEEN 0 AND 99999999));
  INSERT INTO sa_domain.sales_order_counter VALUES(true,0);
  CREATE TABLE sa_domain.sales_order_numbers(order_id bigint PRIMARY KEY,order_number text UNIQUE NOT NULL,prior_uniware_code text UNIQUE);
  REVOKE ALL ON sa_domain.sales_order_counter,sa_domain.sales_order_numbers FROM PUBLIC,anon,authenticated,service_role,sa_app,sa_guard,sa_executor;
  ALTER TABLE sa_domain.sales_order_counter ENABLE ROW LEVEL SECURITY;
  ALTER TABLE sa_domain.sales_order_numbers ENABLE ROW LEVEL SECURITY;
  GRANT SELECT ON sa_domain.sales_order_numbers TO sa_executor,sa_guard;
  CREATE POLICY read_order_numbers ON sa_domain.sales_order_numbers FOR SELECT TO sa_executor,sa_guard USING(true);
  CREATE OR REPLACE VIEW sa_domain.coverage_numbers AS SELECT order_id,order_number FROM sa_domain.sales_order_numbers;
 END IF;
END $bootstrap$;
LOCK TABLE sa_snapshot_20261019.sa_orders IN SHARE ROW EXCLUSIVE MODE;
ALTER TABLE sa_domain.sales_order_counter ADD COLUMN short_last_value bigint CHECK(short_last_value BETWEEN 0 AND 99999999);
ALTER TABLE sa_domain.sales_order_numbers
 DROP CONSTRAINT IF EXISTS sales_order_fixed_width,
 DROP CONSTRAINT IF EXISTS sales_order_numbers_order_number_check,
 ADD COLUMN warehouse_code text UNIQUE CHECK(warehouse_code ~ '^SO-[0-9]{8}$'),
 ADD CONSTRAINT sales_order_reference CHECK(order_number ~ '^(SO-[0-9]{8}|S-[1-9][0-9]{0,7})$');
CREATE OR REPLACE FUNCTION sa_domain.issue_sales_order_number() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $f$
DECLARE n bigint; short_n bigint; external_ref text;
BEGIN
 UPDATE sa_domain.sales_order_counter SET last_value=last_value+1,short_last_value=short_last_value+1
 WHERE singleton RETURNING last_value,short_last_value INTO STRICT n,short_n;
 external_ref:='SO-'||lpad(n::text,8,'0');
 INSERT INTO sa_domain.sales_order_numbers(order_id,order_number,warehouse_code)
 VALUES(NEW.id,coalesce('S-'||short_n::text,external_ref),CASE WHEN short_n IS NOT NULL THEN external_ref END);
 RETURN NEW;
END $f$;
REVOKE ALL ON FUNCTION sa_domain.issue_sales_order_number() FROM PUBLIC,anon,authenticated,service_role,sa_app;
DO $trigger$
BEGIN
 IF NOT EXISTS(SELECT FROM pg_trigger WHERE tgrelid='sa_snapshot_20261019.sa_orders'::regclass
   AND tgname='issue_sales_order_number' AND tgfoid='sa_domain.issue_sales_order_number()'::regprocedure AND tgenabled='O') THEN
  IF (SELECT environment FROM sa_sync.environment_state WHERE singleton) IS DISTINCT FROM 'staging'
   THEN RAISE EXCEPTION 'Missing live number trigger'; END IF;
  CREATE TRIGGER issue_sales_order_number AFTER INSERT ON sa_snapshot_20261019.sa_orders
   FOR EACH ROW EXECUTE FUNCTION sa_domain.issue_sales_order_number();
 END IF;
END $trigger$;

-- Keep URL keys, external submit, retry, cancellation and reconciliation stable.
CREATE FUNCTION pg_temp.patch_order_fn(target regprocedure,original text,replacement text) RETURNS void
LANGUAGE plpgsql AS $f$
DECLARE def text:=pg_get_functiondef(target);
BEGIN
 IF strpos(def,original)=0 THEN RAISE EXCEPTION 'Unexpected definition for % at %',target,left(original,62); END IF;
 EXECUTE replace(def,original,replacement);
END $f$;
DO $w$
DECLARE t regprocedure; a text; f text;
BEGIN
 FOR t IN SELECT p.oid::regprocedure FROM pg_proc p WHERE p.pronamespace='sa_domain'::regnamespace
 AND proname IN ('warehouse_order_payload','warehouse_change_info','uniware_unlinked') LOOP
  a:=CASE WHEN split_part(t::text,'(',1)='sa_domain.uniware_unlinked' THEN 'n' ELSE 'so' END;
  f:=format('coalesce(%s.prior_uniware_code,%s.order_number)',a,a);
  IF strpos(pg_get_functiondef(t),f)>0 THEN
   PERFORM pg_temp.patch_order_fn(t,f,format('coalesce(%s.prior_uniware_code,%s.warehouse_code,%s.order_number)',a,a,a));
  ELSIF (SELECT environment FROM sa_sync.environment_state WHERE singleton)='production' THEN
   RAISE EXCEPTION 'Unexpected integration definition %',t;
  END IF;
 END LOOP;
END $w$;
CREATE OR REPLACE FUNCTION sa_domain.sales_number_key(q text) RETURNS text
LANGUAGE sql IMMUTABLE STRICT SET search_path=pg_catalog AS $f$
 SELECT CASE WHEN upper(btrim(q)) ~ '^SO-[0-9]{1,8}$' THEN 'SO-'||lpad(substring(btrim(q) FROM 4),8,'0') ELSE upper(btrim(q)) END
$f$;
REVOKE ALL ON FUNCTION sa_domain.sales_number_key(text) FROM PUBLIC,anon,authenticated,service_role,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.sales_number_key(text) TO sa_guard,sa_executor;

-- Normalize formatting, never treat user text as SQL wildcards or regular expressions.
CREATE FUNCTION sa_domain.order_term(q text) RETURNS text LANGUAGE sql IMMUTABLE STRICT PARALLEL SAFE
 SET search_path=pg_catalog AS $f$ SELECT lower(regexp_replace(q,'[[:space:].,()+/_-]+','','g')) $f$;

-- Only return phone matches where the actor already has access. Show only
-- the matching digits, never attach an unrequested phone number to an order.
CREATE FUNCTION sa_domain.order_party_hits(term text, only_ids bigint[] DEFAULT NULL)
RETURNS TABLE(person_id bigint,kind text,val text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $f$
 WITH actor AS MATERIALIZED (SELECT (sa_domain.actor()).*)
 SELECT u.id,m.kind,m.val
 FROM sa_snapshot_20261019.sa_users u CROSS JOIN actor a
 CROSS JOIN LATERAL (
   SELECT DISTINCT x.kind,x.val FROM (VALUES
     ('company',u.customer_company_name::text),('name',u.name::text),
     ('name',btrim(concat_ws(' ',u.customer_first_name,u.customer_last_name)))
   ) x(kind,val)
   WHERE strpos(sa_domain.order_term(x.val),term)>0
   UNION ALL
   SELECT 'phone',term WHERE term ~ '^[0-9]+$' AND strpos(regexp_replace(u.phone::text,'[^0-9]','','g'),term)>0
    AND CASE WHEN a.role_id=0 OR a.user_id=u.id OR (a.role_id=1 AND u.role=3) THEN true
             WHEN a.role_id IN(1,10) THEN sa_domain.can_person(u.id) ELSE false END
 ) m
 WHERE length(term)>=2 AND u.deleted_at IS NULL AND u.role IN(3,10) AND (only_ids IS NULL OR u.id=ANY(only_ids))
$f$;

-- Candidate IDs are never returned to clients. The outer list, task or queue
-- still enforces the actor's existing access, filters and cursor.
CREATE FUNCTION sa_domain.order_search_ids(q text) RETURNS SETOF bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $f$
DECLARE term text:=sa_domain.order_term(q); code text;
BEGIN
 IF term IS NULL OR term='' OR length(q)>100 THEN RETURN; END IF;
 IF term ~ '^[1-9]$' THEN
   RETURN QUERY SELECT order_id FROM sa_domain.sales_order_numbers WHERE order_number='S-'||term; RETURN;
 END IF;
 IF length(term)<2 THEN RETURN; END IF;
 IF term ~ '^(s|so|p)[0-9]{1,19}$' THEN
   code:=sa_domain.sales_number_key(regexp_replace(upper(term),'^(SO|S|P)','\1-'));
 END IF;
 RETURN QUERY
 WITH people AS MATERIALIZED(SELECT DISTINCT person_id FROM sa_domain.order_party_hits(term))
 SELECT n.order_id FROM sa_domain.sales_order_numbers n
 WHERE n.order_number=code OR n.prior_uniware_code=code
    OR (n.warehouse_code=code AND (SELECT (sa_domain.actor()).role_id) IN (0,1))
    OR (code IS NULL AND strpos(sa_domain.order_term(n.order_number),term)>0)
 UNION ALL
 SELECT o.id FROM sa_snapshot_20261019.sa_orders o
 WHERE (o.customer_id IN(SELECT person_id FROM people) OR o.customer_dealer_id IN(SELECT person_id FROM people))
    OR (o.id BETWEEN 8960 AND 64596 AND term ~ '^[0-9]+$' AND strpos(o.id::text,term)>0)
    OR (term ~ '^[0-9]{6,19}$' AND o.id::text=term)
    OR (code LIKE 'P-%' AND (upper(o.uc_order_id)=code OR 'P-'||o.id=code));
END $f$;

CREATE FUNCTION sa_domain.order_search_info(oid_ bigint,q text) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $f$
DECLARE term text:=sa_domain.order_term(q); hits jsonb;
BEGIN
 IF term IS NULL OR length(term)<2 THEN RETURN '{}'::jsonb; END IF;
 SELECT jsonb_agg(DISTINCT jsonb_build_object('kind',x.kind,'value',x.val)) INTO hits
 FROM sa_snapshot_20261019.sa_orders o
 LEFT JOIN sa_domain.sales_order_numbers n ON n.order_id=o.id
 CROSS JOIN LATERAL (
  SELECT (CASE WHEN h.person_id=o.customer_id THEN 'customer_' ELSE 'dealer_' END)||h.kind kind,h.val
  FROM sa_domain.order_party_hits(term,ARRAY[o.customer_id,o.customer_dealer_id]) h
  UNION ALL SELECT 'reference',n.prior_uniware_code WHERE sa_domain.order_term(n.prior_uniware_code)=term
  UNION ALL SELECT 'reference',n.warehouse_code WHERE sa_domain.order_term(n.warehouse_code)=sa_domain.order_term(sa_domain.sales_number_key(regexp_replace(upper(term),'^SO','SO-'))) AND (sa_domain.actor()).role_id IN (0,1)
  UNION ALL SELECT 'reference','P-'||o.id WHERE 'p'||o.id=term
  UNION ALL SELECT 'reference',o.id::text WHERE o.id::text=term AND length(term)>=6
 ) x WHERE o.id=oid_;
 RETURN CASE WHEN hits IS NULL THEN '{}'::jsonb ELSE jsonb_build_object('search_matches',hits) END;
END $f$;
GRANT CREATE ON SCHEMA sa_domain TO sa_guard,sa_executor;
ALTER FUNCTION sa_domain.order_search_ids(text) OWNER TO sa_guard;
ALTER FUNCTION sa_domain.order_party_hits(text,bigint[]) OWNER TO sa_guard;
ALTER FUNCTION sa_domain.order_search_info(bigint,text) OWNER TO sa_guard;
REVOKE ALL ON FUNCTION sa_domain.order_term(text),sa_domain.order_search_ids(text),sa_domain.order_party_hits(text,bigint[]),sa_domain.order_search_info(bigint,text) FROM PUBLIC,anon,authenticated,service_role,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.order_term(text),sa_domain.order_search_ids(text),sa_domain.order_search_info(bigint,text) TO sa_executor,sa_guard;

-- Keep existing row visibility and every non-search predicate intact, including the
-- special coordinator read-only history. Never filter after applying a page limit.
DO $lists$
DECLARE target regprocedure; def text; pos int; a text; f text; v text;
BEGIN
 IF (SELECT environment FROM sa_sync.environment_state WHERE singleton)='staging' THEN
  FOREACH f IN ARRAY ARRAY['order_projection','sc_read_header'] LOOP
   target:=('sa_domain.'||f||'(jsonb,sa_domain.actor,text)')::regprocedure;
   IF strpos(pg_get_functiondef(target),'sales_order_numbers')=0 THEN
    a:='CASE WHEN a.role_id IN(0,1) THEN sa_domain.sc_coverage_projection';
    PERFORM pg_temp.patch_order_fn(target,a,$p$coalesce((SELECT jsonb_build_object('order_number',n.order_number)
       FROM sa_domain.sales_order_numbers n WHERE n.order_id=(o->>'id')::bigint),'{}'::jsonb) || $p$||a);
   END IF;
  END LOOP;
  FOR target,a,v IN SELECT * FROM (VALUES
    ('sa_domain.v1_order_place(uuid,text,jsonb,uuid)'::regprocedure,$p$'id',id_::text,'version',version_,$p$,'id_'),
    ('sa_domain.item_projection(jsonb,sa_domain.actor,text)'::regprocedure,$p$'order_id',i->>'order_id',$p$,$p$(i->>'order_id')::bigint$p$),
    ('sa_domain.task_page_filtered(bigint,integer,bigint,text,integer,text,text)'::regprocedure,$p$'order_id',t.order_id::text,$p$,'t.order_id'),
    ('sa_domain.v1_dispatch_queue_filtered(boolean,bigint,text,text,text,integer)'::regprocedure,$p$'order_id',p.order_id::text,$p$,'p.order_id')
   ) x LOOP
   IF strpos(pg_get_functiondef(target),'sales_order_numbers')=0 THEN
    PERFORM pg_temp.patch_order_fn(target,a,a||format($p$'order_number',(SELECT so.order_number FROM sa_domain.sales_order_numbers so WHERE so.order_id=%s),$p$,v));
   END IF;
  END LOOP;
 END IF;
 target:='sa_domain.filtered_orders(jsonb)'::regprocedure;
 def:=pg_get_functiondef(target);
 pos:=strpos(def,$p$ AND ((COALESCE((filtered_orders.p_filters ->> 'search'::text)$p$);
 IF pos=0 OR strpos(substr(def,pos),'search_customer_ids')=0 OR def !~ 'END[[:space:]]*$' THEN RAISE EXCEPTION 'Unknown order filter'; END IF;
 EXECUTE left(def,pos-1)||$p$ AND (coalesce(btrim(filtered_orders.p_filters->>'search'),'')=''
    OR o.id IN (SELECT sa_domain.order_search_ids(filtered_orders.p_filters->>'search'))));
 END$p$;
 target:='sa_domain.v1_orders_list(jsonb,text,integer)'::regprocedure;
 FOREACH a IN ARRAY ARRAY['to_jsonb(p)','x'] LOOP
   f:=format($p$sa_domain.order_projection(%s,a,(ctx->>'generation')||':'||coalesce(v.revision,0))$p$,a);
   PERFORM pg_temp.patch_order_fn(target,f,f||format($p$||sa_domain.order_search_info((%s->>'id')::bigint,p_filters->>'search')$p$,a));
 END LOOP;
 PERFORM pg_temp.patch_order_fn('sa_domain.v1_coordinator_customer_read(bigint,bigint,bigint,text,jsonb,text,integer)'::regprocedure,
  '||labels ORDER BY p.id DESC',$p$||labels||sa_domain.order_search_info(p.id,p_filters->>'search') ORDER BY p.id DESC$p$);
 target:='sa_domain.v1_coverage_audit(jsonb,text,integer)'::regprocedure;
 PERFORM pg_temp.patch_order_fn(target,$p$coalesce(p_filters->>'number','') !~ '^SO-[0-9]{4,8}$'$p$,
  $p$(jsonb_typeof(p_filters->'number')<>'string' OR length(btrim(p_filters->>'number')) NOT BETWEEN 1 AND 100)$p$);
 PERFORM pg_temp.patch_order_fn(target,$p$so.order_number=p_filters->>'number'$p$,
  $p$o.id IN(SELECT sa_domain.order_search_ids(p_filters->>'number'))$p$);
 PERFORM pg_temp.patch_order_fn(target,$p$'id',p.order_id::text,'order_number',p.order_number,$p$,
  $p$'search_matches',sa_domain.order_search_info(p.order_id,p_filters->>'number')->'search_matches','id',p.order_id::text,'order_number',p.order_number,$p$);
 FOREACH target IN ARRAY ARRAY['sa_domain.task_page_filtered(bigint,integer,bigint,text,integer,text,text)'::regprocedure,'sa_domain.fc_task_page_filtered(jsonb)'::regprocedure] LOOP
  PERFORM pg_temp.patch_order_fn(target,'t.order_id::text=q OR',
    $p$t.order_id::text=q OR t.order_id IN (SELECT id FROM sa_domain.filtered_orders(jsonb_build_object('search',q))) OR$p$);
 END LOOP;
 target:='sa_domain.task_page_filtered(bigint,integer,bigint,text,integer,text,text)'::regprocedure;
 PERFORM pg_temp.patch_order_fn(target,$p$'order_id',t.order_id::text,$p$,
  $p$'order_id',t.order_id::text,'search_matches',CASE WHEN q IS NOT NULL AND t.order_id IS NOT NULL AND sa_domain.can_order(t.order_id) THEN sa_domain.order_search_info(t.order_id,q)->'search_matches' END,$p$);
END $lists$;

-- A separate signature keeps installed clients' exact numeric dispatch filter working.
DO $queue$
DECLARE def text; target regprocedure; key_ text; condition_ text;
BEGIN
 target:='sa_domain.v1_dispatch_queue_filtered(boolean,bigint,text,text,text,integer)'::regprocedure;
 def:=pg_get_functiondef(target);
 IF strpos(def,'p_order_id bigint DEFAULT NULL::bigint')=0 OR strpos(def,'(p_order_id IS NULL OR i.order_id=p_order_id)')=0 THEN RAISE EXCEPTION 'Unknown dispatch signature'; END IF;
 def:=replace(def,'sa_domain.v1_dispatch_queue_filtered','sa_domain.v1_dispatch_queue_search');
 def:=replace(def,'p_order_id bigint DEFAULT NULL::bigint','p_search text DEFAULT NULL');
 def:=replace(def,'(p_order_id IS NOT NULL AND p_order_id<1)','(length(p_search)>100)');
 def:=replace(def,'(p_order_id IS NULL OR i.order_id=p_order_id)', $p$(coalesce(btrim(p_search),'')='' OR o.id IN(SELECT sa_domain.order_search_ids(p_search)))$p$);
 def:=replace(def,$p$'order',p_order_id$p$,$p$'search',p_search$p$);
 def:=replace(def,$p$'order_id',p.order_id::text,$p$,$p$'order_id',p.order_id::text,'search_matches',sa_domain.order_search_info(p.order_id,p_search)->'search_matches',$p$);
 IF strpos(def,'p_order_id')>0 OR strpos(def,'order_search_info')=0 THEN RAISE EXCEPTION 'Dispatch search incomplete'; END IF;
 EXECUTE def;
 target:='sa_domain.fc_dispatch_queue_filtered(jsonb)'::regprocedure;
 PERFORM pg_temp.patch_order_fn(target,'(p_order_id IS NULL OR i.order_id=p_order_id)',
  $p$(p_order_id IS NULL OR i.order_id=p_order_id) AND (coalesce(btrim(arg->>'search'),'')='' OR o.id IN(SELECT sa_domain.order_search_ids(arg->>'search')))$p$);
END $queue$;
ALTER FUNCTION sa_domain.v1_dispatch_queue_search(boolean,text,text,text,text,integer) OWNER TO sa_executor;
REVOKE CREATE ON SCHEMA sa_domain FROM sa_guard,sa_executor;
CREATE FUNCTION canto_api.v1_dispatch_queue_search(p_completed boolean DEFAULT false,p_search text DEFAULT NULL,p_type text DEFAULT 'all',p_sort text DEFAULT 'created',p_cursor text DEFAULT NULL,p_limit integer DEFAULT 30)
RETURNS jsonb LANGUAGE sql STABLE SET search_path=pg_catalog AS $f$
 SELECT sa_domain.v1_dispatch_queue_search(p_completed,p_search,p_type,p_sort,p_cursor,p_limit)
$f$;
REVOKE ALL ON FUNCTION sa_domain.v1_dispatch_queue_search(boolean,text,text,text,text,integer),canto_api.v1_dispatch_queue_search(boolean,text,text,text,text,integer)
 FROM PUBLIC,anon,authenticated,service_role,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.v1_dispatch_queue_search(boolean,text,text,text,text,integer),canto_api.v1_dispatch_queue_search(boolean,text,text,text,text,integer) TO sa_app;
DROP FUNCTION pg_temp.patch_order_fn(regprocedure,text,text);
NOTIFY pgrst,'reload schema';
COMMIT;
