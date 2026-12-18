-- Exact filter counts. Private helpers retain the corresponding list's caller,
-- input checks and membership predicates, stopping before sort, paging and projection.
-- Keep these in sync with list predicate changes. No client SQL or user-supplied actor.
BEGIN;
SET LOCAL lock_timeout='3s';
GRANT CREATE ON SCHEMA sa_domain TO sa_guard,sa_executor,sa_media_writer,sa_worker;

CREATE FUNCTION sa_domain.fc_coordinator_customers(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_filters jsonb:=coalesce(arg->'filters','{}'::jsonb);
 p_cursor text:=NULL;
 p_limit integer:=1;
a sa_domain.actor := sa_domain.require_roles(ARRAY[1]);
  n integer := sa_domain.page_limit(p_limit);
  assignment text := coalesce(p_filters->>'assignment','mine');
  kind text := coalesce(p_filters->>'customer_type','all');
  term text := coalesce(p_filters->>'search','');
  ctx jsonb := sa_domain.page_context('coordinator_customers',p_filters);
  after_id bigint := sa_domain.cursor_id(p_cursor,ctx);
  result jsonb;
  k text;
  val jsonb;
BEGIN
  PERFORM sa_domain.check_fields(p_filters,ARRAY['assignment','customer_type','search',
    'approved','onboarded','disabled','direct','dealer_id','zone_id','price_type_id','registered_by']);
  IF assignment NOT IN ('mine','all') OR kind NOT IN ('all','regular','end') OR length(term)>100 THEN
    RAISE EXCEPTION 'Invalid customer filters' USING ERRCODE='22023';
  END IF;
  FOR k,val IN SELECT * FROM jsonb_each(p_filters) LOOP
    IF k IN ('assignment','customer_type','search') THEN
      IF jsonb_typeof(val)<>'string' THEN RAISE EXCEPTION 'Text filter required' USING ERRCODE='22023'; END IF;
    ELSIF k IN ('approved','registered_by') THEN
      IF jsonb_typeof(val)<>'array' OR jsonb_array_length(val) NOT BETWEEN 1 AND 4
        OR NOT (CASE WHEN k='approved' THEN '[true,false,null]'::jsonb ELSE '[0,1,2,3]'::jsonb END @> val) THEN
        RAISE EXCEPTION 'Invalid review or origin filter' USING ERRCODE='22023';
      END IF;
    ELSIF k IN ('onboarded','disabled','direct') THEN
      IF jsonb_typeof(val)<>'boolean' THEN RAISE EXCEPTION 'Boolean filter required' USING ERRCODE='22023'; END IF;
    ELSE
      PERFORM sa_domain.input_id(val);
    END IF;
  END LOOP;

  WITH scan AS NOT MATERIALIZED (
    SELECT u.id
    FROM sa_snapshot_20261019.sa_users u
    LEFT JOIN sa_snapshot_20261019.sa_rmp_price_types pt ON pt.id=u.rmp_price_type_id
    WHERE u.role=3 AND u.deleted_at IS NULL AND u.id<after_id
      AND (assignment='all' OR u.created_by_id=a.user_id)
      AND (kind='all' OR lower(btrim(pt.name))=CASE kind WHEN 'regular' THEN 'regular' ELSE 'end customer' END)
      AND (NOT p_filters?'approved' OR p_filters->'approved' @> jsonb_build_array(u.approved))
      AND (NOT p_filters?'registered_by' OR p_filters->'registered_by' @> jsonb_build_array(u.customer_registered_by))
      AND (NOT p_filters?'onboarded' OR u.onboarded=(p_filters->>'onboarded')::boolean)
      AND (NOT p_filters?'disabled' OR u.disabled=(p_filters->>'disabled')::boolean)
      AND (NOT p_filters?'direct' OR coalesce(u.is_direct_deal,false)=(p_filters->>'direct')::boolean)
      AND (NOT p_filters?'dealer_id' OR EXISTS (SELECT FROM sa_snapshot_20261019.sa_user_dealers d
        WHERE d.user_id=u.id AND d.dealer_id=(p_filters->>'dealer_id')::bigint))
      AND (NOT p_filters?'zone_id' OR u.zone_id=(p_filters->>'zone_id')::bigint)
      AND (NOT p_filters?'price_type_id' OR u.rmp_price_type_id=(p_filters->>'price_type_id')::bigint)
      AND (term='' OR strpos(lower(concat_ws(' ',u.id::text,u.name,u.customer_company_name,
        u.customer_first_name,u.customer_last_name,u.email)),lower(term))>0)) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_coordinator_customers(jsonb) OWNER TO sa_guard;
REVOKE ALL ON FUNCTION sa_domain.fc_coordinator_customers(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_coordinator_customers(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_people_list(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_role integer:=(arg->>'role')::integer;
 p_search text:=coalesce((arg->>'search')::text,''::text);
 p_cursor text:=NULL;
 p_limit integer:=1;
 p_filters jsonb:=coalesce(arg->'filters','{}'::jsonb);
a sa_domain.actor:=sa_domain.require_roles(ARRAY[0,1,2,4,7,8,10]);n int:=sa_domain.page_limit(p_limit);ctx jsonb;after_ bigint;r jsonb;k text;val jsonb;
 activity boolean:=a.role_id IN(0,1) AND p_role IN(3,10) AND p_filters->'order_activity'='true'::jsonb;
 counts_ jsonb;
BEGIN
 IF(p_role IS NOT NULL AND p_role NOT BETWEEN 0 AND 12) OR p_search IS NULL OR length(p_search)>100 THEN RAISE EXCEPTION 'Invalid directory filters' USING ERRCODE='22023';END IF;
 IF activity THEN p_filters:=p_filters-'order_activity'; END IF;
 PERFORM sa_domain.check_fields(p_filters,ARRAY['approved','onboarded','disabled','direct','coordinator_id','dealer_id','zone_id','price_type_id','registered_by','factory_id','manager_id','parent_tailor_id']);
 FOR k,val IN SELECT * FROM jsonb_each(p_filters) LOOP
  IF k IN('approved','registered_by') THEN
   IF jsonb_typeof(val)<>'array' OR jsonb_array_length(val) NOT BETWEEN 1 AND 4 THEN RAISE EXCEPTION 'Use a nonempty set of review/origin states' USING ERRCODE='22023';END IF;
   IF EXISTS(SELECT FROM jsonb_array_elements(val) x WHERE CASE WHEN k='approved' THEN x NOT IN('true'::jsonb,'false'::jsonb,'null'::jsonb) ELSE x NOT IN('0'::jsonb,'1'::jsonb,'2'::jsonb,'3'::jsonb) END) THEN RAISE EXCEPTION 'Invalid review/origin state' USING ERRCODE='22023';END IF;
  ELSIF k IN('onboarded','disabled','direct') THEN IF jsonb_typeof(val)<>'boolean' THEN RAISE EXCEPTION 'Boolean directory filter required' USING ERRCODE='22023';END IF;
  ELSE PERFORM sa_domain.input_id(val);END IF;
 END LOOP;
 ctx:=sa_domain.page_context('people',jsonb_build_object('role',p_role,'search',p_search,'filters',p_filters));after_:=sa_domain.cursor_id(p_cursor,ctx);
 WITH filtered AS NOT MATERIALIZED(
 SELECT u.id,u.name,u.email,u.phone,u.role,u.customer_company_name,u.customer_first_name,u.customer_last_name,u.factory_id,u.approved,u.onboarded,u.disabled
 FROM sa_snapshot_20261019.sa_users u WHERE u.deleted_at IS NULL AND(p_role IS NULL OR u.role=p_role)
 AND(NOT p_filters?'approved' OR p_filters->'approved' @> jsonb_build_array(u.approved))
 AND(NOT p_filters?'registered_by' OR p_filters->'registered_by' @> jsonb_build_array(u.customer_registered_by))
 AND(NOT p_filters?'onboarded' OR u.onboarded=(p_filters->>'onboarded')::boolean)
 AND(NOT p_filters?'disabled' OR u.disabled=(p_filters->>'disabled')::boolean)
 AND(NOT p_filters?'direct' OR coalesce(u.is_direct_deal,false)=(p_filters->>'direct')::boolean)
 AND(NOT p_filters?'coordinator_id' OR u.created_by_id=(p_filters->>'coordinator_id')::bigint)
 AND(NOT p_filters?'dealer_id' OR u.id IN(SELECT user_id FROM sa_snapshot_20261019.sa_user_dealers WHERE dealer_id=(p_filters->>'dealer_id')::bigint))
 AND(NOT p_filters?'zone_id' OR u.zone_id=(p_filters->>'zone_id')::bigint)
 AND(NOT p_filters?'price_type_id' OR u.rmp_price_type_id=(p_filters->>'price_type_id')::bigint)
 AND(NOT p_filters?'factory_id' OR u.id IN(SELECT sa_domain.people_factory_ids((p_filters->>'factory_id')::bigint)))
 AND(NOT p_filters?'manager_id' OR u.factory_manager_id=(p_filters->>'manager_id')::bigint OR(u.role=6 AND u.parent_tailor_id IN(SELECT t.id FROM sa_snapshot_20261019.sa_users t WHERE t.role=5 AND t.factory_manager_id=(p_filters->>'manager_id')::bigint)))
 AND(NOT p_filters?'parent_tailor_id' OR u.parent_tailor_id=(p_filters->>'parent_tailor_id')::bigint)
 AND(p_search='' OR strpos(lower(concat_ws(' ',u.id::text,u.name,u.customer_company_name,u.customer_first_name,u.customer_last_name,CASE WHEN a.role_id IN(0,1,4,10) OR u.id=a.user_id THEN CASE WHEN u.role NOT IN(5,6) THEN u.email END END)),lower(p_search))>0)
 ) SELECT count(*) INTO count_result FROM filtered; RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_people_list(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_people_list(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_people_list(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_coordinator_requests(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_state text:=coalesce((arg->>'state')::text,'pending'::text);
 p_customer_id bigint:=(arg->>'customer_id')::bigint;
 p_cursor text:=NULL;
 p_limit integer:=1;
a sa_domain.actor:=sa_domain.require_roles(ARRAY[0,3]);n int:=sa_domain.page_limit(p_limit);ctx jsonb;after_ bigint;r jsonb;status_ int;
BEGIN
 IF p_state IS NULL OR p_state NOT IN('pending','approved','rejected','all') OR (a.role_id=3 AND p_customer_id IS NOT NULL AND p_customer_id<>a.user_id) THEN RAISE EXCEPTION 'Invalid request filters' USING ERRCODE='22023';END IF;
 IF a.role_id=3 THEN p_customer_id:=a.user_id;END IF;
 ctx:=sa_domain.page_context('coordinator_requests',jsonb_build_object('state',p_state,'customer_id',p_customer_id));after_:=sa_domain.cursor_id(p_cursor,ctx);
 status_:=CASE p_state WHEN 'pending' THEN 0 WHEN 'approved' THEN 1 WHEN 'rejected' THEN 2 END;
 WITH scan AS NOT MATERIALIZED(SELECT * FROM sa_snapshot_20261019.sa_customer_requests WHERE request_type=0 AND (status_ IS NULL OR status=status_) AND (p_customer_id IS NULL OR user_id=p_customer_id) AND id<after_) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_coordinator_requests(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_coordinator_requests(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_coordinator_requests(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_task_page_filtered(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_id bigint:=NULL;
 p_state integer:=(arg->>'state')::integer;
 p_order_id bigint:=(arg->>'order_id')::bigint;
 p_cursor text:=NULL;
 p_limit integer:=1;
 p_query text:=(arg->>'query')::text;
 p_assignment text:=(arg->>'assignment')::text;
a sa_domain.actor:=sa_domain.require_capability('notes');n integer:=sa_domain.page_limit(p_limit);
 matched_order bigint;
 q text:=nullif(btrim(p_query),'');assignment_ text:=coalesce(p_assignment,'all');ctx jsonb;after_ bigint;result_ jsonb;
BEGIN
 IF(p_state IS NOT NULL AND p_state NOT IN(0,1,2)) OR length(q)>200 OR assignment_ NOT IN('all','by_me','to_me') OR p_order_id<=0 THEN
  RAISE EXCEPTION 'Invalid task filter' USING ERRCODE='22023';END IF;
 ctx:=sa_domain.page_context('tasks',jsonb_build_object('id',p_id,'state',p_state,'order',p_order_id,'query',q,'assignment',assignment_));
 after_:=sa_domain.cursor_id(p_cursor,ctx);
 -- Sales number lookup is not present in older installations.
 IF q IS NOT NULL AND to_regclass('sa_domain.sales_order_numbers') IS NOT NULL
   AND to_regprocedure('sa_domain.sales_number_key(text)') IS NOT NULL THEN
   SELECT so.order_id INTO matched_order FROM sa_domain.sales_order_numbers so
   WHERE so.order_number=sa_domain.sales_number_key(q) OR so.prior_uniware_code=upper(q);
 END IF;
 WITH matches AS NOT MATERIALIZED(SELECT DISTINCT task_id FROM sa_domain.task_members(CASE WHEN q IS NULL THEN ARRAY[]::bigint[] END,q) WHERE q IS NOT NULL),
 scan AS NOT MATERIALIZED(SELECT t.* FROM sa_snapshot_20261019.sa_tasks t WHERE t.id<after_ AND(p_id IS NULL OR t.id=p_id)
 AND(p_state IS NULL AND t.status<>2 OR t.status=p_state) AND(p_order_id IS NULL OR t.order_id=p_order_id)
 AND(assignment_='all' OR assignment_='by_me' AND t.created_by_id=a.user_id OR assignment_='to_me' AND t.id IN(SELECT sa_domain.assigned_task_ids()))
 AND(q IS NULL OR position(lower(q) in lower(coalesce(t.note,'')))>0 OR t.order_id::text=q OR t.order_id=matched_order OR t.id IN(SELECT task_id FROM matches))) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_task_page_filtered(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_task_page_filtered(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_task_page_filtered(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_task_assignees(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_cursor text:=NULL;
 p_limit integer:=1;
 p_query text:=(arg->>'query')::text;
 p_role integer:=(arg->>'role')::integer;
a sa_domain.actor:=sa_domain.require_capability('notes');n integer:=sa_domain.page_limit(p_limit);q text:=nullif(btrim(p_query),'');ctx jsonb;after_ bigint;r jsonb;
BEGIN
 IF length(q)>200 OR(p_role IS NOT NULL AND p_role NOT IN(0,1,2,4,11,12)) THEN RAISE EXCEPTION 'Invalid assignee filter' USING ERRCODE='22023';END IF;
 ctx:=sa_domain.page_context('task_assignees',jsonb_build_object('query',q,'role',p_role));after_:=sa_domain.cursor_id(p_cursor,ctx);
 WITH scan AS NOT MATERIALIZED(SELECT * FROM sa_domain.task_assignees() WHERE id<after_ AND(p_role IS NULL OR role=p_role)
 AND(q IS NULL OR position(lower(q) in lower(coalesce(name,'')))>0)) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_task_assignees(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_task_assignees(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_task_assignees(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_responsibilities_list(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_subject_id bigint:=(arg->>'subject_id')::bigint;
 p_kind integer:=(arg->>'kind')::integer;
 p_completed boolean:=(arg->>'completed')::boolean;
 p_cursor text:=NULL;
 p_limit integer:=1;
a sa_domain.actor:=sa_domain.require_capability('goals');n integer:=sa_domain.page_limit(p_limit);
 ctx jsonb:=sa_domain.page_context('responsibilities',jsonb_build_object('subject',p_subject_id,'kind',p_kind,'completed',p_completed));after_ bigint:=sa_domain.cursor_id(p_cursor,ctx);r jsonb;
BEGIN
 IF p_kind IS NOT NULL AND p_kind NOT IN(0,1,2) THEN RAISE EXCEPTION 'Invalid responsibility kind' USING ERRCODE='22023';END IF;
 IF a.role_id<>0 AND p_subject_id IS NOT NULL AND p_subject_id<>a.user_id THEN RAISE EXCEPTION 'Subject unavailable' USING ERRCODE='42501';END IF;
 WITH scan AS NOT MATERIALIZED(SELECT * FROM sa_snapshot_20261019.sa_responsibilities g WHERE id<after_
  AND (p_subject_id IS NULL OR user_id=p_subject_id) AND (p_kind IS NULL OR responsibility_type=p_kind) AND (p_completed IS NULL OR is_completed=p_completed)
  AND NOT EXISTS(SELECT FROM sa_domain.archived_entities x WHERE x.kind='responsibility' AND x.entity_id=g.id AND x.generation=(ctx->>'generation')::bigint)) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_responsibilities_list(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_responsibilities_list(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_responsibilities_list(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_milestones_list(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_subject_id bigint:=(arg->>'subject_id')::bigint;
 p_cursor text:=NULL;
 p_limit integer:=1;
 p_state text:=(arg->>'state')::text;
a sa_domain.actor:=sa_domain.require_roles(ARRAY[0,1]);n integer:=sa_domain.page_limit(p_limit);
 ctx jsonb:=sa_domain.page_context('milestones',jsonb_build_object('subject',p_subject_id,'state',p_state,'day',(now() AT TIME ZONE 'Asia/Kolkata')::date));after_ bigint:=sa_domain.cursor_id(p_cursor,ctx);r jsonb;
BEGIN
 IF p_state IS NULL OR p_state NOT IN('all','pending','achieved','current') THEN RAISE EXCEPTION 'Invalid target state' USING ERRCODE='22023';END IF;
 IF a.role_id=1 AND p_subject_id IS NOT NULL AND p_subject_id<>a.user_id THEN RAISE EXCEPTION 'Coordinator unavailable' USING ERRCODE='42501';END IF;
 WITH scan AS NOT MATERIALIZED(SELECT m.* FROM sa_snapshot_20261019.sa_milestones m WHERE m.id<after_ AND (p_subject_id IS NULL OR m.user_id=p_subject_id)
  AND NOT EXISTS(SELECT FROM sa_domain.archived_entities x WHERE x.kind='milestone' AND x.entity_id=m.id AND x.generation=(ctx->>'generation')::bigint)
  AND (p_state='all' OR (p_state='current' AND (now() AT TIME ZONE 'Asia/Kolkata')::date BETWEEN sa_domain.local_date(m.start_date) AND sa_domain.local_date(m.end_date))
   OR (p_state IN('pending','achieved') AND (SELECT coalesce(sum(o.total_amount),0)>=m.milestone_amount FROM sa_snapshot_20261019.sa_orders o
     WHERE o.customer_sc_id=m.user_id AND o.status=1 AND o.uc_status<>'CANCELLED' AND o.is_deleted IS NOT TRUE AND o.deleted_at IS NULL
      AND o.created_at>=sa_domain.day_start(sa_domain.local_date(m.start_date)) AND o.created_at<sa_domain.day_start(sa_domain.local_date(m.end_date)+1))=(p_state='achieved')))) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_milestones_list(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_milestones_list(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_milestones_list(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_work_queue(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_kind text:=(arg->>'kind')::text;
 p_completed boolean:=(arg->>'completed')::boolean;
 p_order_id bigint:=(arg->>'order_id')::bigint;
 p_cursor text:=NULL;
 p_limit integer:=1;
a sa_domain.actor:=sa_domain.require_roles(CASE WHEN p_kind='cutting' THEN ARRAY[4,9] ELSE ARRAY[4,7,10] END);n int:=sa_domain.page_limit(p_limit);
 ctx jsonb:=sa_domain.page_context('work_queue',jsonb_build_object('kind',p_kind,'completed',p_completed,'order',p_order_id));after_ bigint:=sa_domain.cursor_id(p_cursor,ctx);r jsonb;availability_ jsonb;
BEGIN
 IF p_kind IS NULL OR p_kind NOT IN ('cutting','dispatch') THEN RAISE EXCEPTION 'Invalid queue' USING ERRCODE='22023';END IF;
 WITH scan AS NOT MATERIALIZED(SELECT i.id,i.order_id,i.product_id,i.cutting_master_id,i.sample_order,i.cutting_done,i.assigned_to_tailor_quantity,i.completed_by_tailor_quantity,i.dispatched_quantity,o.due_on,o.is_prime,
  EXISTS(SELECT FROM sa_domain.order_requests r WHERE r.order_id=o.id AND r.state IN('queued','running')) held
  FROM sa_snapshot_20261019.sa_items i JOIN sa_snapshot_20261019.sa_orders o ON o.id=i.order_id
  WHERE i.id<after_ AND (p_order_id IS NULL OR i.order_id=p_order_id) AND o.assigned_worker_id IS NULL AND ((a.role_id<>10 AND i.item_type=0 AND o.assigned_to_id IS NOT NULL AND o.customer_dealer_id IS NULL) OR (a.role_id=10 AND i.item_type IN(0,1) AND o.customer_dealer_id=a.user_id AND o.customer_id<>a.user_id AND o.assigned_to_id IS NULL))
  AND o.is_deleted IS NOT TRUE AND o.deleted_at IS NULL AND o.uc_status<>'CANCELLED'
  AND CASE WHEN p_completed THEN CASE WHEN p_kind='cutting' THEN i.cutting_status=1 ELSE i.dispatched_status=1 END
   ELSE o.status=0 AND CASE WHEN p_kind='cutting' THEN i.cutting_status<>1 WHEN a.role_id=10 THEN EXISTS(SELECT FROM sa_snapshot_20261019.sa_quantities q WHERE q.item_id=i.id AND q.quantity>coalesce(q.dispatched_quantity,0)) ELSE i.completed_by_tailor_quantity>i.dispatched_quantity END END) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_work_queue(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_work_queue(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_work_queue(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_dispatch_queue_filtered(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_completed boolean:=coalesce((arg->>'completed')::boolean,false);
 p_order_id bigint:=(arg->>'order_id')::bigint;
 p_type text:=coalesce((arg->>'type')::text,'all'::text);
 p_sort text:=coalesce((arg->>'sort')::text,'created'::text);
 p_cursor text:=NULL;
 p_limit integer:=1;
a sa_domain.actor:=sa_domain.require_roles(ARRAY[10]);n integer:=sa_domain.page_limit(p_limit);
 ctx jsonb;cur jsonb;after_id bigint;after_key timestamp;after_null boolean;r jsonb;availability_ jsonb;
BEGIN
 IF p_completed IS NULL OR p_type NOT IN ('all','custom','ready_made') OR p_sort NOT IN ('created','due') OR p_type IS NULL OR p_sort IS NULL OR (p_order_id IS NOT NULL AND p_order_id<1) THEN RAISE EXCEPTION 'Invalid queue filter' USING ERRCODE='22023';END IF;
 ctx:=sa_domain.page_context('dealer_dispatch_filtered',jsonb_build_object('completed',p_completed,'order',p_order_id,'type',p_type,'sort',p_sort));
 IF p_cursor IS NOT NULL THEN
  IF length(p_cursor)>2048 THEN RAISE EXCEPTION 'Invalid cursor' USING ERRCODE='22023';END IF;
  BEGIN
   cur:=convert_from(decode(p_cursor,'base64'),'UTF8')::jsonb;
   IF jsonb_typeof(cur)<>'object' OR NOT (cur ?& ARRAY['scope','after','key','null_key']) OR jsonb_typeof(cur->'after')<>'string' OR (SELECT count(*) FROM jsonb_object_keys(cur))<>4 OR cur->>'scope' IS DISTINCT FROM md5(ctx::text) OR jsonb_typeof(cur->'null_key')<>'boolean' OR NOT pg_input_is_valid(cur->>'after','bigint') THEN RAISE EXCEPTION 'Invalid cursor';END IF;
   after_id:=(cur->>'after')::bigint;after_null:=(cur->>'null_key')::boolean;
   IF after_id<1 OR (after_null AND cur->'key'<>'null'::jsonb) OR (NOT after_null AND (jsonb_typeof(cur->'key')<>'string' OR NOT pg_input_is_valid(cur->>'key','timestamp without time zone'))) THEN RAISE EXCEPTION 'Invalid cursor';END IF;
   IF NOT after_null THEN after_key:=(cur->>'key')::timestamp;END IF;
  EXCEPTION WHEN OTHERS THEN RAISE EXCEPTION 'Cursor no longer matches this view; restart pagination' USING ERRCODE='22023';END;
 END IF;
 WITH source AS (
  SELECT i.id,i.order_id,i.product_id,i.cutting_master_id,i.sample_order,i.cutting_done,i.assigned_to_tailor_quantity,i.completed_by_tailor_quantity,i.dispatched_quantity,o.due_on,o.is_prime,
   CASE WHEN p_sort='due' THEN o.due_on ELSE coalesce(o.created_on,o.created_at) END AS sort_key,
   EXISTS(SELECT FROM sa_domain.order_requests q WHERE q.order_id=o.id AND q.state IN('queued','running')) held
  FROM sa_snapshot_20261019.sa_items i JOIN sa_snapshot_20261019.sa_orders o ON o.id=i.order_id
  WHERE (p_order_id IS NULL OR i.order_id=p_order_id) AND o.assigned_worker_id IS NULL AND i.item_type IN(0,1)
   AND o.customer_dealer_id=a.user_id AND o.customer_id<>a.user_id AND o.assigned_to_id IS NULL
   AND o.is_deleted IS NOT TRUE AND o.deleted_at IS NULL AND o.uc_status<>'CANCELLED'
   AND (p_type='all' OR (p_type='custom' AND o.order_item_type=1) OR (p_type='ready_made' AND o.order_item_type=0))
   AND CASE WHEN p_completed THEN i.dispatched_status=1 ELSE o.status=0 AND EXISTS(SELECT FROM sa_snapshot_20261019.sa_quantities q WHERE q.item_id=i.id AND q.quantity>coalesce(q.dispatched_quantity,0)) END
 ),scan AS NOT MATERIALIZED(
  SELECT * FROM source s WHERE after_id IS NULL OR
   CASE WHEN after_null THEN s.sort_key IS NULL AND s.id<after_id
    WHEN s.sort_key IS NULL THEN true
    WHEN p_sort='due' THEN s.sort_key>after_key OR (s.sort_key=after_key AND s.id<after_id)
    ELSE s.sort_key<after_key OR (s.sort_key=after_key AND s.id<after_id) END) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_dispatch_queue_filtered(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_dispatch_queue_filtered(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_dispatch_queue_filtered(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_jobsheets_list(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_item_id bigint:=(arg->>'item_id')::bigint;
 p_tailor_id bigint:=(arg->>'tailor_id')::bigint;
 p_cursor text:=NULL;
 p_limit integer:=1;
a sa_domain.actor:=sa_domain.require_roles(ARRAY[2,4,7,8]);n int:=sa_domain.page_limit(p_limit);
 ctx jsonb:=sa_domain.page_context('jobsheets',jsonb_build_object('item',p_item_id,'tailor',p_tailor_id));after_ bigint:=sa_domain.cursor_id(p_cursor,ctx);r jsonb;
BEGIN
 WITH scan AS NOT MATERIALIZED(SELECT q.id,q.item_id,q.quantity_id,q.item_tailor_id,q.job_sheet_assign_date_id,q.assigned_quantity,q.completed_quantity,it.tailor_id,d.assign_at
  FROM sa_domain.jobsheet_page_ids(p_item_id,p_tailor_id,after_,p_limit) authorized(id)
  JOIN sa_snapshot_20261019.sa_job_sheet_assign_quantities q ON q.id=authorized.id JOIN sa_snapshot_20261019.sa_item_tailors it ON it.id=q.item_tailor_id
  JOIN sa_snapshot_20261019.sa_job_sheet_assign_dates d ON d.id=q.job_sheet_assign_date_id
  WHERE q.id<after_ AND (p_item_id IS NULL OR q.item_id=p_item_id) AND (p_tailor_id IS NULL OR it.tailor_id=p_tailor_id)) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_jobsheets_list(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_jobsheets_list(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_jobsheets_list(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_tailor_work(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_item_id bigint:=(arg->>'item_id')::bigint;
 p_tailor_id bigint:=(arg->>'tailor_id')::bigint;
 p_history boolean:=coalesce((arg->>'history')::boolean,false);
 p_cursor text:=NULL;
 p_limit integer:=1;
a sa_domain.actor:=sa_domain.require_roles(ARRAY[2,4,7,8]);n int:=sa_domain.page_limit(p_limit);
 ctx jsonb:=sa_domain.page_context('tailor_work',jsonb_build_object('item',p_item_id,'tailor',p_tailor_id,'history',p_history));after_ bigint:=sa_domain.cursor_id(p_cursor,ctx);r jsonb;
BEGIN
 WITH scan AS NOT MATERIALIZED(
  SELECT q.id,it.item_id,it.tailor_id,q.id item_tailor_quantity_id,q.quantity_id,q.assigned_quantity assigned,q.completed_quantity inspected,NULL::timestamp occurred_at
  FROM sa_snapshot_20261019.sa_item_tailor_quantities q JOIN sa_snapshot_20261019.sa_item_tailors it ON it.id=q.item_tailor_id
  WHERE p_history IS FALSE AND q.id<after_ AND (p_item_id IS NULL OR it.item_id=p_item_id) AND (p_tailor_id IS NULL OR it.tailor_id=p_tailor_id)
  UNION ALL
  SELECT m.id,it.item_id,it.tailor_id,q.id,q.quantity_id,m.qty,m.completed_quantity,d.marked_at FROM sa_snapshot_20261019.sa_mark_tailor_quantities m
  JOIN sa_snapshot_20261019.sa_item_tailor_quantities q ON q.id=m.item_tailor_quantity_id JOIN sa_snapshot_20261019.sa_item_tailors it ON it.id=q.item_tailor_id
  JOIN sa_snapshot_20261019.sa_job_sheet_mark_tailors mt ON mt.id=m.job_sheet_mark_tailor_id JOIN sa_snapshot_20261019.sa_job_sheet_tailor_mark_dates d ON d.id=mt.job_sheet_tailor_mark_date_id
  WHERE p_history IS TRUE AND m.id<after_ AND (p_item_id IS NULL OR it.item_id=p_item_id) AND (p_tailor_id IS NULL OR it.tailor_id=p_tailor_id)) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_tailor_work(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_tailor_work(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_tailor_work(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_ratings_list(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_entity_kind text:=(arg->>'entity_kind')::text;
 p_entity_id bigint:=(arg->>'entity_id')::bigint;
 p_from_id bigint:=(arg->>'from_id')::bigint;
 p_to_id bigint:=(arg->>'to_id')::bigint;
 p_include_archived boolean:=coalesce((arg->>'include_archived')::boolean,false);
 p_cursor text:=NULL;
 p_limit integer:=1;
a sa_domain.actor:=sa_domain.require_roles(ARRAY[0,1,2,3,4,10,11]);n int:=sa_domain.page_limit(p_limit);ctx jsonb:=sa_domain.page_context('ratings',jsonb_build_object('kind',p_entity_kind,'id',p_entity_id,'from',p_from_id,'to',p_to_id,'archived',p_include_archived));after_ bigint:=sa_domain.cursor_id(p_cursor,ctx);r jsonb;
BEGIN
 IF p_entity_kind IS NULL OR p_entity_kind NOT IN('Order','Item') OR p_entity_id IS NULL OR p_entity_id<1 OR p_include_archived IS NULL THEN RAISE EXCEPTION 'Invalid feedback filters' USING ERRCODE='22023';END IF;
 IF(p_include_archived AND a.role_id<>0) OR NOT sa_domain.rating_entity_visible(p_entity_kind,p_entity_id) THEN RAISE EXCEPTION 'Feedback entity unavailable' USING ERRCODE='42501';END IF;
 WITH rows AS NOT MATERIALIZED(SELECT q.*,m.archived_at,m.reason FROM sa_snapshot_20261019.sa_ratings q LEFT JOIN sa_domain.rating_moderation m ON m.rating_id=q.id AND m.generation=(SELECT generation FROM sa_domain.runtime_state)
 WHERE q.rating_on_type=p_entity_kind AND q.rating_on_id=p_entity_id AND(p_from_id IS NULL OR q.from_id=p_from_id) AND(p_to_id IS NULL OR q.to_id=p_to_id)),
 scan AS NOT MATERIALIZED(SELECT * FROM rows WHERE id<after_ AND(p_include_archived OR archived_at IS NULL)) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_ratings_list(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_ratings_list(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_ratings_list(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_jobs_list(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_state text:=(arg->>'state')::text;
 p_cursor text:=NULL;
 p_limit integer:=1;
context_ jsonb:=sa_domain.ops_context()||jsonb_build_object('resource','jobs','state',p_state,'generation',(SELECT generation FROM sa_domain.runtime_state));
 after_ bigint:=sa_domain.cursor_id(p_cursor,context_);n integer:=sa_domain.page_limit(p_limit);result_ jsonb;
BEGIN
 IF p_state IS NOT NULL AND p_state NOT IN('pending','leased','done','dead') THEN RAISE EXCEPTION 'Invalid job state' USING ERRCODE='22023';END IF;
 WITH scan AS NOT MATERIALIZED(SELECT j FROM sa_domain.outbox j WHERE sequence_id<after_ AND(p_state IS NULL OR status=p_state)) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_jobs_list(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_jobs_list(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_jobs_list(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_audit_list(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_kind text:=(arg->>'kind')::text;
 p_entity_id bigint:=(arg->>'entity_id')::bigint;
 p_cursor text:=NULL;
 p_limit integer:=1;
a jsonb:=sa_domain.ops_context();context_ jsonb;after_ bigint;n integer:=sa_domain.page_limit(p_limit);result_ jsonb;
BEGIN
 IF NOT((a->>'admin')::boolean OR(a->>'platform')::boolean) THEN RAISE EXCEPTION 'Audit requires administrator' USING ERRCODE='42501';END IF;
 IF p_kind IS NOT NULL AND(length(p_kind)>50 OR p_kind !~ '^[a-z_]+$') THEN RAISE EXCEPTION 'Invalid audit kind' USING ERRCODE='22023';END IF;
 context_:=a||jsonb_build_object('resource','audit','kind',p_kind,'entity',p_entity_id);after_:=sa_domain.cursor_id(p_cursor,context_);
 WITH scan AS NOT MATERIALIZED(SELECT * FROM sa_domain.audit WHERE id<after_ AND(p_kind IS NULL OR kind=p_kind) AND(p_entity_id IS NULL OR entity_id=p_entity_id)) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_audit_list(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_audit_list(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_audit_list(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_delivery_failures(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_cursor text:=NULL;
 p_limit integer:=1;
a jsonb:=sa_domain.ops_context();n integer:=sa_domain.page_limit(p_limit);ctx jsonb;after_ bigint;result_ jsonb;
BEGIN
 IF NOT((a->>'admin')::boolean OR(a->>'platform')::boolean) THEN RAISE EXCEPTION 'Administrator required' USING ERRCODE='42501';END IF;
 ctx:=jsonb_build_object('resource','delivery-failures','actor',a->>'auth_id','generation',(SELECT generation FROM sa_domain.runtime_state));after_:=sa_domain.cursor_id(p_cursor,ctx);
 WITH scan AS NOT MATERIALIZED(SELECT * FROM sa_domain.outbox WHERE aggregate_kind='notification' AND sequence_id<after_ AND(status='dead' OR last_error_code IS NOT NULL)) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_delivery_failures(jsonb) OWNER TO sa_worker;
REVOKE ALL ON FUNCTION sa_domain.fc_delivery_failures(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_delivery_failures(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_factories_list(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_search text:=coalesce((arg->>'search')::text,''::text);
 p_cursor text:=NULL;
 p_limit integer:=1;
a sa_domain.actor:=sa_domain.require_roles(ARRAY[0,2,4]);n int:=sa_domain.page_limit(p_limit);ctx jsonb:=sa_domain.page_context('factories',jsonb_build_object('search',p_search));after_ bigint:=sa_domain.cursor_id(p_cursor,ctx);r jsonb;
BEGIN
 IF p_search IS NULL OR length(p_search)>100 THEN RAISE EXCEPTION 'Invalid search' USING ERRCODE='22023';END IF;
 WITH scan AS NOT MATERIALIZED(SELECT id,name FROM sa_snapshot_20261019.sa_factories WHERE nullif(deleted_at,'') IS NULL AND id<after_ AND (p_search='' OR strpos(lower(name),lower(p_search))>0)) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_factories_list(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_factories_list(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_factories_list(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_dealer_stock(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_dealer_id bigint:=(arg->>'dealer_id')::bigint;
 p_customer_id bigint:=(arg->>'customer_id')::bigint;
 p_filters jsonb:=coalesce(arg->'filters','{}'::jsonb);
 p_cursor text:=NULL;
 p_limit integer:=1;
context_ jsonb:=sa_domain.stock_view_context(p_dealer_id,p_customer_id);n int:=sa_domain.page_limit(p_limit);ctx jsonb;after_ bigint;
 kind_ int;product_ bigint;class_ bigint;brand_ bigint;size_ bigint;key_ text;r jsonb;percentage_ int:=(context_->>'visibility_percentage')::int;
BEGIN
 PERFORM sa_domain.check_fields(p_filters,ARRAY['kind','product_id','rmp_class_id','rmp_brand_id','size_id']);
 IF p_filters?'kind' THEN
  IF p_filters->>'kind' IS NULL OR p_filters->>'kind' NOT IN('rmp','custom') THEN RAISE EXCEPTION 'Invalid stock kind' USING ERRCODE='22023';END IF;
  kind_:=CASE p_filters->>'kind' WHEN 'rmp' THEN 0 ELSE 1 END;
 END IF;
 IF p_filters?'product_id' THEN product_:=sa_domain.input_id(p_filters->'product_id');SELECT 'c:'||fingerprint INTO key_ FROM sa_domain.stock_product_keys(ARRAY[product_]);END IF;
 IF p_filters?'rmp_class_id' THEN class_:=sa_domain.input_id(p_filters->'rmp_class_id');END IF;
 IF p_filters?'rmp_brand_id' THEN brand_:=sa_domain.input_id(p_filters->'rmp_brand_id');END IF;
 IF p_filters?'size_id' THEN size_:=sa_domain.input_id(p_filters->'size_id');END IF;
 IF (context_->>'physical')::boolean IS FALSE AND product_ IS NULL AND class_ IS NULL THEN RAISE EXCEPTION 'Choose a product before viewing customer stock' USING ERRCODE='22023';END IF;
 ctx:=sa_domain.page_context('dealer_stock',jsonb_build_object('context',context_,'filters',p_filters));after_:=sa_domain.cursor_id(p_cursor,ctx);
 WITH scan AS NOT MATERIALIZED(SELECT * FROM sa_domain.stock_balances((context_->>'dealer_id')::bigint,CASE WHEN size_ IS NOT NULL THEN ARRAY[size_] END) s
 WHERE s.id<after_ AND (kind_ IS NULL OR s.stock_type=kind_) AND (product_ IS NULL OR s.stock_key=key_)
 AND (class_ IS NULL OR s.rmp_class_id=class_) AND (brand_ IS NULL OR s.rmp_brand_id=brand_) AND (size_ IS NULL OR s.size_id=size_)) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_dealer_stock(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_dealer_stock(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_dealer_stock(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_deliveries_list(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_filters jsonb:=coalesce(arg->'filters','{}'::jsonb);
 p_cursor text:=NULL;
 p_limit integer:=1;
a sa_domain.actor:=sa_domain.require_roles(ARRAY[0,1,4,7,10]);n int:=sa_domain.page_limit(p_limit);ctx jsonb;after_ bigint;start_ timestamp;end_ timestamp;order_ bigint;customer_ bigint;r jsonb;
BEGIN
 PERFORM sa_domain.check_fields(p_filters,ARRAY['from','before','order_id','customer_id']);
 IF p_filters?'from' THEN start_:=(sa_domain.due_timestamp(p_filters->>'from') AT TIME ZONE 'UTC');END IF;
 IF p_filters?'before' THEN end_:=(sa_domain.due_timestamp(p_filters->>'before') AT TIME ZONE 'UTC');END IF;
 IF start_ IS NOT NULL AND end_ IS NOT NULL AND start_>=end_ THEN RAISE EXCEPTION 'Delivery range is empty or reversed' USING ERRCODE='22023';END IF;
 IF p_filters?'order_id' THEN order_:=sa_domain.input_id(p_filters->'order_id');END IF;
 IF p_filters?'customer_id' THEN customer_:=sa_domain.input_id(p_filters->'customer_id');END IF;

  IF a.role_id IN(0,1) AND (order_ IS NULL OR NOT coalesce(sa_domain.can_order(order_),false)) THEN
    RAISE EXCEPTION 'Order unavailable' USING ERRCODE='P0002';
  END IF;
  ctx:=sa_domain.page_context('deliveries',p_filters);after_:=sa_domain.cursor_id(p_cursor,ctx);
 WITH scan AS NOT MATERIALIZED(SELECT d.id,d.item_id,d.dispatched_at,i.order_id,o.customer_id,o.uc_status,o.status FROM sa_snapshot_20261019.sa_job_sheet_dispatched_dates d
 JOIN sa_snapshot_20261019.sa_items i ON i.id=d.item_id JOIN sa_snapshot_20261019.sa_orders o ON o.id=i.order_id
 WHERE d.id<after_ AND (a.role_id<>10 OR (o.customer_dealer_id=a.user_id AND o.customer_id<>a.user_id))
 AND (order_ IS NULL OR o.id=order_) AND (customer_ IS NULL OR o.customer_id=customer_)
 AND (start_ IS NULL OR d.dispatched_at>=start_) AND (end_ IS NULL OR d.dispatched_at<end_)) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_deliveries_list(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_deliveries_list(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_deliveries_list(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_banners_list(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_cursor text:=NULL;
 p_limit integer:=1;
a sa_domain.actor:=sa_domain.catalog_actor();n int:=sa_domain.page_limit(p_limit);ctx jsonb:=sa_domain.page_context('banners','{}');cur jsonb:=sa_domain.catalog_cursor(p_cursor,ctx);r jsonb;
BEGIN
 WITH scan AS NOT MATERIALIZED(SELECT b.* FROM sa_snapshot_20261019.sa_promotional_banners b WHERE b.is_deleted IS NOT TRUE
 AND(b.rmp_brand_id IS NULL OR b.rmp_brand_id IN(SELECT sa_domain.catalog_brand_ids()))
 AND(b.rmp_class_id IS NULL OR EXISTS(SELECT FROM sa_snapshot_20261019.sa_rmp_classes c WHERE c.id=b.rmp_class_id AND c.is_deleted IS NOT TRUE AND EXISTS(SELECT FROM sa_snapshot_20261019.sa_rmp_skus sku WHERE sku.rmp_class_id=c.id AND sku.is_deleted IS NOT TRUE AND sku.rmp_brand_id IN(SELECT sa_domain.catalog_brand_ids()))))
 AND(cur IS NULL OR(sa_domain.catalog_sort(b.position),b.id)>(cur->>'sort',(cur->>'id')::bigint))) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_banners_list(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_banners_list(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_banners_list(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_rmp_search(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_filters jsonb:=coalesce(arg->'filters','{}'::jsonb);
 p_customer_id bigint:=(arg->>'customer_id')::bigint;
 p_cursor text:=NULL;
 p_limit integer:=1;
a sa_domain.actor:=sa_domain.catalog_actor();n integer:=sa_domain.page_limit(p_limit);commercial jsonb:=sa_domain.commercial_context(p_customer_id);
 ctx jsonb;after_ jsonb;raw_ jsonb;page_ jsonb;media_ jsonb;r jsonb;last_ jsonb; summaries_ jsonb;
BEGIN
 IF a.role_id=2 THEN RAISE EXCEPTION 'Ready-made catalogue is not available for this role' USING ERRCODE='42501';END IF;
 PERFORM sa_domain.validate_catalog_filters(p_filters);
 ctx:=sa_domain.page_context('catalog.rmp.ordered',jsonb_build_object('filters',p_filters,'commercial',commercial));after_:=sa_domain.catalog_cursor(p_cursor,ctx);
 WITH scan AS NOT MATERIALIZED(SELECT c.*,sa_domain.catalog_sort(c.position) _sort FROM sa_snapshot_20261019.sa_rmp_classes c
 WHERE c.is_deleted IS NOT TRUE AND (after_ IS NULL OR (sa_domain.catalog_sort(c.position) COLLATE "C",c.id)>((after_->>'sort') COLLATE "C",(after_->>'id')::bigint))
 AND (NOT p_filters?'color_id' OR c.rmp_color_id=(p_filters->>'color_id')::bigint)
 AND EXISTS(SELECT FROM sa_snapshot_20261019.sa_rmp_skus s JOIN sa_snapshot_20261019.sa_rmp_brands b ON b.id=s.rmp_brand_id
 JOIN sa_snapshot_20261019.sa_rmp_categories cat ON cat.id=s.rmp_category_id
 WHERE s.rmp_class_id=c.id AND s.is_deleted IS NOT TRUE AND b.is_deleted IS NOT TRUE AND cat.is_deleted IS NOT TRUE
 AND (NOT p_filters?'brand_id' OR s.rmp_brand_id=(p_filters->>'brand_id')::bigint)
 AND (NOT p_filters?'category_id' OR s.rmp_category_id=(p_filters->>'category_id')::bigint)
 AND (coalesce(p_filters->>'search','')='' OR strpos(lower(concat_ws(' ',c.name,b.name,cat.name,s.name)),lower(p_filters->>'search'))>0))) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_rmp_search(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_rmp_search(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_rmp_search(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_catalog_tree(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_kind text:=coalesce((arg->>'kind')::text,'products'::text);
 p_filters jsonb:=coalesce(arg->'filters','{}'::jsonb);
 p_cursor text:=NULL;
 p_limit integer:=1;
a sa_domain.actor:=sa_domain.catalog_actor();n integer:=sa_domain.page_limit(p_limit);ctx jsonb;after_ jsonb;raw_ jsonb;page_ jsonb;media_ jsonb;r jsonb;
 resource_ text;last_ jsonb;cost_ boolean:=sa_domain.cost_visible();k text;v jsonb;
BEGIN
 PERFORM sa_domain.check_fields(p_filters,ARRAY['base_type_id','category_id','search']);
 IF p_kind IS NULL OR p_kind NOT IN('types','categories','products') OR length(coalesce(p_filters->>'search',''))>100 THEN RAISE EXCEPTION 'Invalid catalogue query' USING ERRCODE='22023';END IF;
 IF p_kind<>'products' AND p_filters-'search'<>'{}'::jsonb THEN RAISE EXCEPTION 'These filters only apply to products' USING ERRCODE='22023';END IF;
 FOR k,v IN SELECT * FROM jsonb_each(p_filters) LOOP
 IF k='search' THEN IF jsonb_typeof(v)<>'string' THEN RAISE EXCEPTION 'Invalid search' USING ERRCODE='22023';END IF;
 ELSE PERFORM sa_domain.input_id(v);END IF;END LOOP;
 ctx:=sa_domain.page_context('catalog.ordered.'||p_kind,p_filters);after_:=sa_domain.catalog_cursor(p_cursor,ctx);
 resource_:=CASE p_kind WHEN 'products' THEN 'base_products' WHEN 'types' THEN 'base_product_types' ELSE 'categories' END;
 WITH scan AS NOT MATERIALIZED(SELECT id,row,sort_key FROM(
 SELECT b.id,to_jsonb(b) row,sa_domain.catalog_sort(b.position) sort_key FROM sa_snapshot_20261019.sa_base_products b
 WHERE p_kind='products' AND b.is_deleted IS NOT TRUE AND (NOT p_filters?'base_type_id' OR b.base_product_type_id=(p_filters->>'base_type_id')::bigint)
 AND (NOT p_filters?'category_id' OR EXISTS(SELECT FROM sa_snapshot_20261019.sa_base_product_categories j WHERE j.base_product_id=b.id AND j.category_id=(p_filters->>'category_id')::bigint AND j.is_deleted IS NOT TRUE))
 AND (coalesce(p_filters->>'search','')='' OR strpos(lower(b.name),lower(p_filters->>'search'))>0)
 UNION ALL SELECT t.id,to_jsonb(t),sa_domain.catalog_sort(t.position) FROM sa_snapshot_20261019.sa_base_product_types t WHERE p_kind='types' AND t.is_deleted IS NOT TRUE
 AND (coalesce(p_filters->>'search','')='' OR strpos(lower(t.name),lower(p_filters->>'search'))>0)
 UNION ALL SELECT c.id,to_jsonb(c),lower(c.name) FROM sa_snapshot_20261019.sa_categories c WHERE p_kind='categories'
 AND (coalesce(p_filters->>'search','')='' OR strpos(lower(c.name),lower(p_filters->>'search'))>0)
 ) x WHERE after_ IS NULL OR (sort_key COLLATE "C",id)>((after_->>'sort') COLLATE "C",(after_->>'id')::bigint)) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_catalog_tree(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_catalog_tree(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_catalog_tree(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_presets_list(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_filters jsonb:=coalesce(arg->'filters','{}'::jsonb);
 p_cursor text:=NULL;
 p_limit integer:=1;
a sa_domain.actor:=sa_domain.catalog_actor('configure');n integer:=sa_domain.page_limit(p_limit);ctx jsonb;after_ bigint;r jsonb;k text;v jsonb;
BEGIN
 PERFORM sa_domain.check_fields(p_filters,ARRAY['id','base_product_id','style_number','search']);
 FOR k,v IN SELECT * FROM jsonb_each(p_filters) LOOP
  IF k IN('id','base_product_id') THEN PERFORM sa_domain.input_id(v);
  ELSIF jsonb_typeof(v)<>'string' OR length(v#>>'{}')>120 THEN RAISE EXCEPTION 'Invalid preset filter' USING ERRCODE='22023';END IF;
 END LOOP;
 ctx:=sa_domain.page_context('presets',p_filters);after_:=sa_domain.cursor_id(p_cursor,ctx);
 WITH scan AS NOT MATERIALIZED(SELECT p.id,p.name,p.style_number,p.comment,p.base_product_id,p.fabric_id,p.category_id,p.branding_enabled,p.created_by_id FROM sa_snapshot_20261019.sa_products p
 WHERE p.product_type=0 AND NOT EXISTS(SELECT FROM sa_domain.archived_presets d WHERE d.product_id=p.id AND d.generation=(ctx->>'generation')::bigint) AND p.id<after_ AND (NOT p_filters?'id' OR p.id=(p_filters->>'id')::bigint)
 AND (NOT p_filters?'base_product_id' OR p.base_product_id=(p_filters->>'base_product_id')::bigint)
 AND (NOT p_filters?'style_number' OR p.style_number=p_filters->>'style_number')
 AND (coalesce(p_filters->>'search','')='' OR strpos(lower(concat_ws(' ',p.name,p.style_number)),lower(p_filters->>'search'))>0)) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_presets_list(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_presets_list(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_presets_list(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_promotions_list(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_filters jsonb:=coalesce(arg->'filters','{}'::jsonb);
 p_cursor text:=NULL;
 p_limit integer:=1;
a sa_domain.actor:=sa_domain.catalog_actor('promotions');n int:=sa_domain.page_limit(p_limit);ctx jsonb:=sa_domain.page_context('promotions',p_filters);cur jsonb:=sa_domain.catalog_cursor(p_cursor,ctx);r jsonb;mode_ text:=coalesce(p_filters->>'mode','assets');date_ date;sort_ timestamp;
BEGIN
 PERFORM sa_domain.check_fields(p_filters,ARRAY['mode','category','upload_date']);
 IF mode_ NOT IN('assets','categories') OR(p_filters?'mode' AND jsonb_typeof(p_filters->'mode')<>'string') OR(p_filters?'category' AND(jsonb_typeof(p_filters->'category')<>'string' OR length(p_filters->>'category')>200)) THEN RAISE EXCEPTION 'Invalid promotion filters' USING ERRCODE='22023';END IF;
 IF p_filters?'upload_date' THEN IF jsonb_typeof(p_filters->'upload_date')<>'string' OR p_filters->>'upload_date' !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' THEN RAISE EXCEPTION 'Invalid upload date' USING ERRCODE='22023';END IF;date_:=(p_filters->>'upload_date')::date;END IF;
 IF mode_<>'assets' THEN RAISE EXCEPTION 'Expected assets' USING ERRCODE='22023'; END IF;
 WITH scan AS NOT MATERIALIZED(SELECT * FROM sa_snapshot_20261019.sa_promotions WHERE is_deleted IS NOT TRUE AND(NOT p_filters?'category' OR category=p_filters->>'category') AND(date_ IS NULL OR upload_date=date_) AND(cur IS NULL OR(updated_at,id)<(sort_,(cur->>'id')::bigint))) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_promotions_list(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_promotions_list(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_promotions_list(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_documents_list(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_kind text:=(arg->>'kind')::text;
 p_state text:=(arg->>'state')::text;
 p_cursor text:=NULL;
 p_limit integer:=1;
 p_legacy boolean:=coalesce((arg->>'legacy')::boolean,false);
a sa_domain.actor:=sa_domain.actor();n integer:=sa_domain.page_limit(p_limit);ctx jsonb;after_ bigint;r jsonb;
BEGIN
 IF p_kind IS NOT NULL AND p_kind NOT IN('catalogue','delivery_challan','tailor_weekly') OR p_state IS NOT NULL AND p_state NOT IN('queued','rendering','ready','failed','expired','legacy_pending') OR p_legacy IS NULL THEN RAISE EXCEPTION 'Invalid document filter' USING ERRCODE='22023';END IF;
 ctx:=sa_domain.page_context('documents',jsonb_build_object('kind',p_kind,'state',p_state,'legacy',p_legacy));after_:=sa_domain.cursor_id(p_cursor,ctx);
 IF p_legacy THEN
  PERFORM sa_domain.catalog_actor('documents');
  IF p_kind IS NOT NULL AND p_kind<>'catalogue' THEN RAISE EXCEPTION 'Legacy history contains catalogues only' USING ERRCODE='22023';END IF;
  WITH scan AS NOT MATERIALIZED(SELECT c.id FROM sa_snapshot_20261019.sa_catalogues c WHERE c.user_id=a.user_id AND c.id<after_ AND(p_state IS NULL OR p_state=CASE WHEN c.is_expired THEN 'expired' WHEN c.status=1 THEN 'ready' WHEN c.status=2 THEN 'failed' ELSE 'legacy_pending' END)) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
 ELSE
  WITH scan AS NOT MATERIALIZED(SELECT d FROM sa_domain.documents d WHERE d.sequence_id<after_ AND(p_kind IS NULL OR d.kind=p_kind) AND(p_state IS NULL OR p_state=CASE WHEN d.expires_at<=now() THEN 'expired' ELSE d.state END) AND sa_domain.document_current(d)) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
 END IF;
END $count$;
ALTER FUNCTION sa_domain.fc_documents_list(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_documents_list(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_documents_list(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_settings_read(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_group text:=(arg->>'group')::text;
 p_cursor text:=NULL;
 p_limit integer:=1;
a sa_domain.actor:=sa_domain.require_roles(ARRAY[0]);n int:=sa_domain.page_limit(p_limit);ctx jsonb:=sa_domain.page_context('settings',jsonb_build_object('group',p_group));after_ bigint:=sa_domain.cursor_id(p_cursor,ctx);r jsonb;
BEGIN
 IF p_group='app_releases' THEN RETURN (SELECT count(*) FROM sa_domain.app_releases);
 ELSIF p_group NOT IN('cities','zones','criteria') OR p_group IS NULL THEN RAISE EXCEPTION 'Unknown settings group' USING ERRCODE='22023';END IF;
 WITH scan AS NOT MATERIALIZED(
  SELECT id,name,zone_id parent_id,false archived FROM sa_snapshot_20261019.sa_cities WHERE p_group='cities' AND id<after_
  UNION ALL SELECT id,name,NULL::bigint,coalesce(is_deleted,false) FROM sa_snapshot_20261019.sa_zones WHERE p_group='zones' AND id<after_
  UNION ALL SELECT id,name,NULL::bigint,false FROM sa_snapshot_20261019.sa_criteria WHERE p_group='criteria' AND id<after_) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_settings_read(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_settings_read(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_settings_read(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_catalog_search_options(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_kind text:=(arg->>'kind')::text;
 p_search text:=(arg->>'search')::text;
 p_customer_id bigint:=(arg->>'customer_id')::bigint;
 p_cursor text:=NULL;
 p_limit integer:=1;
a sa_domain.actor:=sa_domain.catalog_actor();commercial jsonb:=sa_domain.commercial_context(p_customer_id);
 n integer:=sa_domain.page_limit(p_limit);ctx jsonb;after_ jsonb;raw_ jsonb;page_ jsonb;last_ jsonb;media_ jsonb;
BEGIN
 IF a.role_id=0 THEN
  -- Admin search is enabled independently per installation.
  PERFORM sa_domain.v1_catalog_search_options(p_kind,p_search,p_customer_id,NULL,1);
 END IF;
 IF a.role_id NOT IN(0,1,3,10) THEN RAISE EXCEPTION 'Search unavailable for this role' USING ERRCODE='42501';END IF;
 IF p_kind IS NULL OR p_kind NOT IN('categories','brands') OR p_search IS NULL OR length(p_search)>100 THEN
 RAISE EXCEPTION 'Invalid search' USING ERRCODE='22023';END IF;
 ctx:=sa_domain.page_context('catalog.search_options.'||p_kind,jsonb_build_object('search',p_search,'commercial',commercial));
 after_:=sa_domain.catalog_cursor(p_cursor,ctx);
 IF btrim(p_search)='' THEN RETURN 0;END IF;
 WITH candidates AS(
  SELECT c.id,c.name,c.position,c.image,sa_domain.catalog_sort(c.position) sort_,c.id category_id,first_brand.id brand_id
  FROM sa_snapshot_20261019.sa_rmp_categories c
  LEFT JOIN LATERAL(SELECT b.id FROM sa_snapshot_20261019.sa_rmp_brands b
   JOIN sa_snapshot_20261019.sa_rmp_category_brands link ON link.rmp_brand_id=b.id AND link.rmp_category_id=c.id AND link.is_deleted IS NOT TRUE
   WHERE b.is_deleted IS NOT TRUE ORDER BY sa_domain.catalog_sort(b.position) COLLATE "C",b.id LIMIT 1) first_brand ON true
  WHERE p_kind='categories' AND c.is_deleted IS NOT TRUE AND strpos(lower(c.name),lower(p_search))>0
   AND EXISTS(SELECT FROM sa_snapshot_20261019.sa_rmp_skus s WHERE s.rmp_category_id=c.id AND s.is_deleted IS NOT TRUE)
  UNION ALL
  SELECT b.id,b.name,b.position,NULL,sa_domain.catalog_sort(b.position),first_category.id,b.id
  FROM sa_snapshot_20261019.sa_rmp_brands b
  LEFT JOIN LATERAL(SELECT c.id FROM sa_snapshot_20261019.sa_rmp_categories c
   JOIN sa_snapshot_20261019.sa_rmp_category_brands link ON link.rmp_category_id=c.id AND link.rmp_brand_id=b.id AND link.is_deleted IS NOT TRUE
   WHERE c.is_deleted IS NOT TRUE AND EXISTS(SELECT FROM sa_snapshot_20261019.sa_rmp_skus s WHERE s.rmp_category_id=c.id AND s.is_deleted IS NOT TRUE)
   ORDER BY sa_domain.catalog_sort(c.position) COLLATE "C",c.id LIMIT 1) first_category ON true
  WHERE p_kind='brands' AND b.is_deleted IS NOT TRUE AND strpos(lower(b.name),lower(p_search))>0
 ),scan AS NOT MATERIALIZED(SELECT * FROM candidates WHERE after_ IS NULL OR
  (sort_ COLLATE "C",id)>((after_->>'sort') COLLATE "C",(after_->>'id')::bigint)) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_catalog_search_options(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_catalog_search_options(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_catalog_search_options(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_tailor_earnings(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_tailor_id bigint:=(arg->>'tailor_id')::bigint;
 p_week_start date:=(arg->>'week_start')::date;
 p_include_team boolean:=coalesce((arg->>'include_team')::boolean,false);
 p_cursor text:=NULL;
 p_limit integer:=1;
a sa_domain.actor:=sa_domain.require_roles(ARRAY[0,2,4]);n int:=sa_domain.page_limit(p_limit);today_ date:=(now() AT TIME ZONE 'Asia/Kolkata')::date;
 week_ date:=coalesce(p_week_start,today_-((extract(dow FROM today_)::int+1)%7)-7);start_ timestamptz;end_ timestamptz;ctx jsonb;after_ bigint;r jsonb;
BEGIN
 IF extract(dow FROM week_)<>6 OR week_<'2000-01-01'::date OR week_>today_ THEN RAISE EXCEPTION 'Choose a Saturday week start that is not in the future' USING ERRCODE='22023';END IF;
 start_:=week_::timestamp AT TIME ZONE 'Asia/Kolkata';end_:=(week_+7)::timestamp AT TIME ZONE 'Asia/Kolkata';
 ctx:=sa_domain.page_context('tailor_earnings',jsonb_build_object('tailor_id',p_tailor_id::text,'week_start',week_,'include_team',p_include_team));after_:=sa_domain.cursor_id(p_cursor,ctx);
 WITH rows AS NOT MATERIALIZED(SELECT * FROM sa_domain.tailor_earnings_rows(p_tailor_id,start_,end_,p_include_team)),
 scan AS NOT MATERIALIZED(SELECT * FROM rows WHERE id<after_) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_tailor_earnings(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_tailor_earnings(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_tailor_earnings(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_tailor_leaderboard(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_factory_id bigint:=(arg->>'factory_id')::bigint;
 p_from date:=(arg->>'from')::date;
 p_before date:=(arg->>'before')::date;
 p_cursor text:=NULL;
 p_limit integer:=1;
a sa_domain.actor:=sa_domain.require_roles(ARRAY[0,2,4,7,8]);period_ jsonb:=sa_domain.report_period(p_from,p_before);n int:=sa_domain.page_limit(p_limit);factory_ bigint:=p_factory_id;subjects_ bigint[];items_ bigint[];ctx jsonb;cur jsonb;r jsonb;
BEGIN
 IF a.role_id IN(4,7,8) THEN
  IF a.factory_id IS NULL OR(p_factory_id IS NOT NULL AND p_factory_id IS DISTINCT FROM a.factory_id) THEN RAISE EXCEPTION 'Factory outside your scope' USING ERRCODE='42501';END IF;factory_:=a.factory_id;
 END IF;
 IF factory_ IS NOT NULL AND NOT EXISTS(SELECT FROM sa_snapshot_20261019.sa_factories WHERE id=factory_ AND nullif(deleted_at,'') IS NULL) THEN RAISE EXCEPTION 'Factory unavailable' USING ERRCODE='P0002';END IF;
 SELECT coalesce(array_agg(u.id),'{}') INTO subjects_ FROM sa_snapshot_20261019.sa_users u WHERE u.role IN(5,6) AND u.deleted_at IS NULL AND(factory_ IS NULL OR u.id IN(SELECT sa_domain.people_factory_ids(factory_)));
 IF a.role_id<>0 THEN SELECT coalesce(array_agg(x),'{}') INTO items_ FROM sa_domain.scope_item_ids() x;END IF;
 ctx:=sa_domain.report_context('tailor_leaderboard',jsonb_build_object('factory_id',factory_,'period',period_));cur:=sa_domain.catalog_cursor(p_cursor,ctx);
 IF cur IS NOT NULL AND(cur->>'sort' !~ '^[1-9][0-9]{0,9}$') THEN RAISE EXCEPTION 'Invalid report cursor' USING ERRCODE='22023';END IF;
 WITH work AS NOT MATERIALIZED(SELECT * FROM sa_domain.tailor_work_rows(subjects_,(period_->>'start_utc')::timestamptz,(period_->>'end_exclusive_utc')::timestamptz,items_)),
 totals AS(SELECT w.tailor_id,sum(w.assigned) assigned,sum(w.completed) completed,sum(w.amount) amount,bool_or(w.needs_reconciliation) review,bool_or(w.quantity_invalid) quantity_review FROM work w GROUP BY w.tailor_id),
 subjects AS(SELECT u.id,u.name,u.role,u.parent_tailor_id,coalesce(t.assigned,0) assigned,CASE WHEN t.quantity_review THEN NULL ELSE coalesce(t.completed,0) END completed,CASE WHEN t.review THEN NULL ELSE coalesce(t.amount,0) END amount,coalesce(t.review,false) review,coalesce(t.quantity_review,false) quantity_review FROM sa_snapshot_20261019.sa_users u LEFT JOIN totals t ON t.tailor_id=u.id WHERE u.id=ANY(subjects_)),
 ranked AS NOT MATERIALIZED(SELECT s.*,row_number() OVER(ORDER BY completed DESC NULLS LAST,id) position,rank() OVER(ORDER BY completed DESC NULLS LAST) rank FROM subjects s),
 scan AS NOT MATERIALIZED(SELECT * FROM ranked WHERE cur IS NULL OR position>(cur->>'sort')::bigint) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_tailor_leaderboard(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_tailor_leaderboard(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_tailor_leaderboard(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_factory_queue_rows(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_factory_id bigint:=(arg->>'factory_id')::bigint;
 p_phase text:=(arg->>'phase')::text;
 p_after bigint:=9223372036854775807;
 p_count integer:=1;
a sa_domain.actor:=sa_domain.require_roles(ARRAY[2,4]);generation_ bigint:=(SELECT generation FROM sa_domain.runtime_state);
BEGIN
 IF p_count IS NULL OR p_count NOT BETWEEN 1 AND 101 THEN RAISE EXCEPTION 'Invalid page bound' USING ERRCODE='22023';END IF;
 IF p_phase IS NOT NULL AND p_phase NOT IN('unassigned','criteria','cutting','sewing','dispatch','completed') THEN RAISE EXCEPTION 'Invalid production phase' USING ERRCODE='22023';END IF;
 IF a.role_id=4 AND p_factory_id IS NOT NULL AND p_factory_id IS DISTINCT FROM a.factory_id THEN RAISE EXCEPTION 'Factory is outside your scope' USING ERRCODE='42501';END IF;
 
 WITH eligible AS NOT MATERIALIZED(
  SELECT o.id,o.due_on,o.is_prime,o.assigned_to_id,o.status FROM sa_snapshot_20261019.sa_orders o
  WHERE a.role_id=2 AND o.order_item_type IN(1,2) AND o.customer_dealer_id IS NULL AND o.assigned_worker_id IS NULL
  AND o.is_deleted IS NOT TRUE AND o.deleted_at IS NULL AND o.uc_status<>'CANCELLED'
  AND (p_factory_id IS NULL OR o.assigned_to_id IN(SELECT id FROM sa_snapshot_20261019.sa_users WHERE role=4 AND factory_id=p_factory_id))
  UNION ALL
  SELECT o.id,o.due_on,o.is_prime,o.assigned_to_id,o.status FROM sa_snapshot_20261019.sa_orders o
  WHERE a.role_id=4 AND o.assigned_to_id IN(SELECT sa_domain.factory_manager_ids()) AND o.assigned_worker_id IS NULL
  AND o.is_deleted IS NOT TRUE AND o.deleted_at IS NULL AND o.uc_status<>'CANCELLED'
 ),page AS NOT MATERIALIZED(
  SELECT i.id,i.order_id,i.product_id,i.cutting_master_id,i.sample_order,i.total_quantity,i.cutting_done,i.assigned_to_tailor_quantity,
  i.completed_by_tailor_quantity,i.dispatched_quantity,o.due_on,o.is_prime,o.assigned_to_id FROM sa_snapshot_20261019.sa_items i JOIN eligible o ON o.id=i.order_id
  WHERE i.id<p_after AND i.item_type=0 AND CASE p_phase WHEN 'unassigned' THEN o.status=0 AND o.assigned_to_id IS NULL
  WHEN 'criteria' THEN o.status=0 AND EXISTS(SELECT FROM sa_snapshot_20261019.sa_item_criteria c WHERE c.item_id=i.id AND c.is_checked IS NOT TRUE)
  WHEN 'cutting' THEN o.status=0 AND i.cutting_status<>1 WHEN 'sewing' THEN o.status=0 AND i.cutting_status=1 AND i.completed_by_tailor_quantity_status<>1
  WHEN 'dispatch' THEN o.status=0 AND i.completed_by_tailor_quantity_status=1 AND i.dispatched_status<>1
  WHEN 'completed' THEN i.dispatched_status=1 OR o.status=1 ELSE o.status=0 END) SELECT count(*) INTO count_result FROM page;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_factory_queue_rows(jsonb) OWNER TO sa_guard;
REVOKE ALL ON FUNCTION sa_domain.fc_factory_queue_rows(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_factory_queue_rows(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_operational_item_rows(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_tailor_id bigint:=(arg->>'tailor_id')::bigint;
 p_completed boolean:=(arg->>'completed')::boolean;
 p_item_id bigint:=(arg->>'item_id')::bigint;
 p_order_id bigint:=(arg->>'order_id')::bigint;
 p_after bigint:=9223372036854775807;
 p_limit integer:=1;
a sa_domain.actor:=sa_domain.require_roles(ARRAY[0,2,4,7,8]);
BEGIN
 IF p_limit IS NULL OR p_limit NOT BETWEEN 1 AND 101 OR p_after IS NULL OR p_after<1 OR p_tailor_id<1 OR p_item_id<1 OR p_order_id<1 THEN
  RAISE EXCEPTION 'Invalid work filter' USING ERRCODE='22023';END IF;
 IF p_tailor_id IS NOT NULL AND NOT EXISTS(SELECT FROM sa_snapshot_20261019.sa_users u WHERE u.id=p_tailor_id AND u.role IN(5,6) AND sa_domain.can_person(u.id)) THEN RETURN 0;END IF;
  WITH allowed AS NOT MATERIALIZED(SELECT id FROM sa_domain.scope_item_ids() s(id)),
 candidates AS NOT MATERIALIZED(
 SELECT i.* FROM allowed scoped JOIN sa_snapshot_20261019.sa_items i ON i.id=scoped.id
 WHERE i.id<p_after AND i.item_type=0 AND(p_item_id IS NULL OR i.id=p_item_id) AND(p_order_id IS NULL OR i.order_id=p_order_id)
 AND EXISTS(SELECT FROM sa_snapshot_20261019.sa_item_tailors t WHERE t.item_id=i.id AND(p_tailor_id IS NULL OR t.tailor_id=p_tailor_id)
  AND(p_tailor_id IS NULL OR p_completed IS NULL OR t.completed_quantity_status=CASE WHEN p_completed THEN 1 ELSE 0 END))
 AND(p_tailor_id IS NOT NULL OR p_completed IS NULL OR i.completed_by_tailor_quantity_status=CASE WHEN p_completed THEN 1 ELSE 0 END)) SELECT count(*) INTO count_result FROM candidates;
 RETURN count_result;
END $count$;
ALTER FUNCTION sa_domain.fc_operational_item_rows(jsonb) OWNER TO sa_guard;
REVOKE ALL ON FUNCTION sa_domain.fc_operational_item_rows(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_operational_item_rows(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_stock_reconciliation(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_dealer_id bigint:=(arg->>'dealer_id')::bigint;
 p_action text:=coalesce((arg->>'action')::text,'review'::text);
 p_request jsonb:=coalesce(arg->'request','{}'::jsonb);
 p_cursor text:=NULL;
 p_limit integer:=1;
ctx jsonb:=sa_domain.ops_context();context_ jsonb;after_ bigint;n int:=sa_domain.page_limit(p_limit);ids_ bigint[];scan_ bigint[];
 r jsonb;rows_ jsonb;x jsonb;row_ jsonb;key_ uuid;cached_ jsonb;reason_ text;lock_id_ bigint;correction_ bigint;result_ jsonb:='[]';generation_ bigint;
BEGIN
 IF NOT sa_domain.stock_reconciliation_authorized() THEN RAISE EXCEPTION 'Stock reconciliation requires administrator' USING ERRCODE='42501';END IF;
 IF p_dealer_id IS NULL OR p_dealer_id<=0 THEN RAISE EXCEPTION 'Dealer is required' USING ERRCODE='22023';END IF;
 -- This command/query facade is VOLATILE. Keep generation/cursor/evidence reads
 -- in one publication epoch even though the review path executes several SQLs.
 IF NOT pg_try_advisory_xact_lock_shared(20261107,1) THEN RAISE EXCEPTION 'Refresh in progress' USING ERRCODE='55000';END IF;
 IF p_action='review' THEN
  PERFORM sa_domain.check_fields(p_request,ARRAY['receipt_id','order_id','item_id','size_id']);
  FOR x IN SELECT value FROM jsonb_each(p_request) LOOP PERFORM sa_domain.input_id(x);END LOOP;
  SELECT generation INTO generation_ FROM sa_domain.runtime_state;
  context_:=ctx||jsonb_build_object('resource','stock_reconciliation','dealer_id',p_dealer_id::text,'filters',p_request,'generation',generation_);
  after_:=sa_domain.cursor_id(p_cursor,context_);
  SELECT count(*) INTO count_result FROM sa_snapshot_20261019.sa_stocks
   WHERE user_id=p_dealer_id AND id<after_ AND(NOT p_request?'receipt_id' OR id=(p_request->>'receipt_id')::bigint)
   AND(NOT p_request?'order_id' OR order_id=(p_request->>'order_id')::bigint)
   AND(NOT p_request?'item_id' OR item_id=(p_request->>'item_id')::bigint)
   AND(NOT p_request?'size_id' OR size_id=(p_request->>'size_id')::bigint); RETURN count_result;
 ELSIF p_action='history' THEN
  PERFORM sa_domain.check_fields(p_request,ARRAY['receipt_id']);IF p_request?'receipt_id' THEN PERFORM sa_domain.input_id(p_request->'receipt_id');END IF;
  context_:=ctx||jsonb_build_object('resource','stock_reconciliation_history','dealer_id',p_dealer_id::text,'filters',p_request,'generation',(SELECT generation FROM sa_domain.runtime_state));
  after_:=sa_domain.cursor_id(p_cursor,context_);
  WITH scan AS NOT MATERIALIZED(SELECT h FROM sa_domain.stock_reconciliations h WHERE h.dealer_id=p_dealer_id AND h.id<after_
   AND(NOT p_request?'receipt_id' OR h.receipt_id=(p_request->>'receipt_id')::bigint)) SELECT count(*) INTO count_result FROM scan;
 RETURN count_result;
 ELSE RAISE EXCEPTION 'Read only' USING ERRCODE='22023'; END IF;
END $count$;
ALTER FUNCTION sa_domain.fc_stock_reconciliation(jsonb) OWNER TO sa_media_writer;
REVOKE ALL ON FUNCTION sa_domain.fc_stock_reconciliation(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_stock_reconciliation(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_orders(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE a sa_domain.actor:=sa_domain.require_roles(ARRAY[0,1,2,3,4,7,8,9,10,11]);
 f jsonb:=coalesce(arg->'filters','{}');received boolean:=coalesce((arg->>'received')::boolean,false);
BEGIN
 PERFORM sa_domain.validate_order_filters(f);
 IF received AND a.role_id<>10 THEN RAISE EXCEPTION 'Dealer required' USING ERRCODE='42501';END IF;
 RETURN (SELECT count(*) FROM sa_domain.filtered_orders(f) o WHERE NOT received OR o.customer_id<>a.user_id);
END $count$;
ALTER FUNCTION sa_domain.fc_orders(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_orders(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_orders(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_home(arg jsonb) RETURNS bigint
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE count_result bigint;
 p_brand_id bigint:=(arg->>'brand_id')::bigint;
 p_category_id bigint:=(arg->>'category_id')::bigint;
 p_cursor text:=NULL;
 p_limit integer:=1;
a sa_domain.actor:=sa_domain.catalog_actor(); commercial jsonb:=sa_domain.commercial_context(NULL);
 n integer:=least(sa_domain.page_limit(p_limit),30);ctx jsonb;after_ jsonb;raw_ jsonb;page_ jsonb;media_ jsonb;result_ jsonb;last_ jsonb;row_ jsonb;products_ jsonb;total_ bigint;
BEGIN
 IF a.role_id NOT IN(3,10) THEN RAISE EXCEPTION 'Home unavailable for this role' USING ERRCODE='42501'; END IF;
 IF (p_brand_id IS NOT NULL AND p_brand_id<0) OR (p_category_id IS NOT NULL AND (p_category_id<=0 OR p_brand_id IS NULL)) THEN RAISE EXCEPTION 'Invalid home selection' USING ERRCODE='22023'; END IF;
 ctx:=sa_domain.page_context('home.catalog',jsonb_build_object('brand',p_brand_id,'category',p_category_id,'commercial',commercial));
 after_:=sa_domain.catalog_cursor(p_cursor,ctx);

 IF p_brand_id IS NULL THEN RAISE EXCEPTION 'Brand required' USING ERRCODE='22023'; END IF;
 RETURN (SELECT count(DISTINCT c.id) FROM sa_snapshot_20261019.sa_rmp_classes c
 JOIN sa_snapshot_20261019.sa_rmp_skus s ON s.rmp_class_id=c.id AND s.is_deleted IS NOT TRUE
 JOIN sa_snapshot_20261019.sa_rmp_brands b ON b.id=s.rmp_brand_id AND b.is_deleted IS NOT TRUE
 JOIN sa_snapshot_20261019.sa_rmp_categories cat ON cat.id=s.rmp_category_id AND cat.is_deleted IS NOT TRUE
 JOIN sa_snapshot_20261019.sa_authorized_brands ab ON ab.id=b.authorized_brand_id AND ab.is_deleted IS NOT TRUE
 WHERE c.is_deleted IS NOT TRUE AND (p_brand_id=0 OR ab.id=p_brand_id) AND (p_category_id IS NULL OR cat.id=p_category_id));
END $count$;
ALTER FUNCTION sa_domain.fc_home(jsonb) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.fc_home(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_home(jsonb) TO sa_executor;

CREATE FUNCTION sa_domain.fc_sales(arg jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $count$
DECLARE p_kind text:=arg->>'kind'; p_filters jsonb:=coalesce(arg->'filters','{}');
 period_ jsonb:=sa_domain.report_period((arg->>'from')::date,(arg->>'before')::date);
BEGIN
 PERFORM sa_domain.require_roles(ARRAY[0]);
 PERFORM sa_domain.sales_filters(p_filters);
 IF p_kind='customer_directory' THEN
  PERFORM sa_domain.check_fields(p_filters,ARRAY['customer_id','zone_id','coordinator_id','no_orders']);
  RETURN (SELECT jsonb_build_object('customer_directory',count(*)) FROM sa_snapshot_20261019.sa_users u WHERE u.role=3 AND u.deleted_at IS NULL
  AND(NOT p_filters?'customer_id' OR u.id=(p_filters->>'customer_id')::bigint)
  AND(NOT p_filters?'zone_id' OR u.zone_id=(p_filters->>'zone_id')::bigint)
  AND(NOT p_filters?'coordinator_id' OR u.created_by_id=(p_filters->>'coordinator_id')::bigint)
  AND(NOT coalesce((p_filters->>'no_orders')::boolean,false) OR NOT EXISTS(SELECT FROM sa_snapshot_20261019.sa_orders o WHERE o.customer_id=u.id AND o.deleted_at IS NULL AND o.is_deleted IS NOT TRUE)));
 END IF;
 IF p_kind IS NULL OR p_kind NOT IN ('customers','unique_customers','classes','brands','coordinators','order_items','custom_items','rmp_items')
 OR p_filters?'no_orders' OR (p_filters?'comparison' AND p_kind<>'customers') THEN RAISE EXCEPTION 'Invalid report' USING ERRCODE='22023'; END IF;
 RETURN (SELECT jsonb_build_object(
  'unique_customers',count(DISTINCT customer_id) FILTER(WHERE provider_status IS DISTINCT FROM 'CANCELLED'),
  'customers',count(DISTINCT customer_id),'order_items',count(*),
  'custom_items',count(*) FILTER(WHERE item_kind=0),'rmp_items',count(*) FILTER(WHERE item_kind=1),
  'classes',count(DISTINCT class_id) FILTER(WHERE order_kind=0 AND item_kind=1),
  'brands',count(DISTINCT brand_id) FILTER(WHERE order_kind=0 AND item_kind=1),
  'coordinators',count(DISTINCT coordinator_id) FILTER(WHERE order_kind=0 AND item_kind=1))
 FROM sa_domain.sales_rows((period_->>'start_utc')::timestamptz,(period_->>'end_exclusive_utc')::timestamptz,p_filters));
END $count$;
ALTER FUNCTION sa_domain.fc_sales(jsonb) OWNER TO sa_guard;
REVOKE ALL ON FUNCTION sa_domain.fc_sales(jsonb) FROM PUBLIC,anon,authenticated,sa_app;
GRANT EXECUTE ON FUNCTION sa_domain.fc_sales(jsonb) TO sa_executor;

REVOKE CREATE ON SCHEMA sa_domain FROM sa_guard,sa_media_writer,sa_worker;
CREATE FUNCTION sa_domain.v1_filter_counts(p_queries jsonb) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog SET timezone='UTC'
AS $counts$
DECLARE q jsonb; args jsonb; sales_key text; sales_cache jsonb:='{}'; total bigint; result jsonb:='{}'; key_ text;
BEGIN
 PERFORM sa_domain.actor();
 IF p_queries IS NULL OR jsonb_typeof(p_queries)<>'array' OR jsonb_array_length(p_queries)>64 OR octet_length(p_queries::text)>65536 THEN
  RAISE EXCEPTION 'Invalid count batch' USING ERRCODE='22023';
 END IF;
 FOR q IN SELECT value FROM jsonb_array_elements(p_queries) LOOP
  key_:=q->>'key';args:=q->'args';
  IF key_ IS NULL OR length(key_) NOT BETWEEN 1 AND 180 OR result?key_ OR jsonb_typeof(args) IS DISTINCT FROM 'object' THEN
   RAISE EXCEPTION 'Invalid count query' USING ERRCODE='22023';
  END IF;
  IF q->>'source'='sales' THEN
    sales_key:=((args-'kind')||jsonb_build_object('directory',args->>'kind'='customer_directory'))::text;
    IF NOT sales_cache?sales_key THEN
      sales_cache:=sales_cache||jsonb_build_object(sales_key,sa_domain.fc_sales(args));
    END IF;
    total:=(sales_cache->sales_key->>(args->>'kind'))::bigint;
  ELSE
  total:=CASE q->>'source'
    WHEN 'coordinator_customers' THEN sa_domain.fc_coordinator_customers(args)
    WHEN 'people_list' THEN sa_domain.fc_people_list(args)
    WHEN 'coordinator_requests' THEN sa_domain.fc_coordinator_requests(args)
    WHEN 'task_page_filtered' THEN sa_domain.fc_task_page_filtered(args)
    WHEN 'task_assignees' THEN sa_domain.fc_task_assignees(args)
    WHEN 'responsibilities_list' THEN sa_domain.fc_responsibilities_list(args)
    WHEN 'milestones_list' THEN sa_domain.fc_milestones_list(args)
    WHEN 'work_queue' THEN sa_domain.fc_work_queue(args)
    WHEN 'dispatch_queue_filtered' THEN sa_domain.fc_dispatch_queue_filtered(args)
    WHEN 'jobsheets_list' THEN sa_domain.fc_jobsheets_list(args)
    WHEN 'tailor_work' THEN sa_domain.fc_tailor_work(args)
    WHEN 'ratings_list' THEN sa_domain.fc_ratings_list(args)
    WHEN 'jobs_list' THEN sa_domain.fc_jobs_list(args)
    WHEN 'audit_list' THEN sa_domain.fc_audit_list(args)
    WHEN 'delivery_failures' THEN sa_domain.fc_delivery_failures(args)
    WHEN 'factories_list' THEN sa_domain.fc_factories_list(args)
    WHEN 'dealer_stock' THEN sa_domain.fc_dealer_stock(args)
    WHEN 'deliveries_list' THEN sa_domain.fc_deliveries_list(args)
    WHEN 'banners_list' THEN sa_domain.fc_banners_list(args)
    WHEN 'rmp_search' THEN sa_domain.fc_rmp_search(args)
    WHEN 'catalog_tree' THEN sa_domain.fc_catalog_tree(args)
    WHEN 'presets_list' THEN sa_domain.fc_presets_list(args)
    WHEN 'promotions_list' THEN sa_domain.fc_promotions_list(args)
    WHEN 'documents_list' THEN sa_domain.fc_documents_list(args)
    WHEN 'settings_read' THEN sa_domain.fc_settings_read(args)
    WHEN 'catalog_search_options' THEN sa_domain.fc_catalog_search_options(args)
    WHEN 'tailor_earnings' THEN sa_domain.fc_tailor_earnings(args)
    WHEN 'tailor_leaderboard' THEN sa_domain.fc_tailor_leaderboard(args)
    WHEN 'factory_queue_rows' THEN sa_domain.fc_factory_queue_rows(args)
    WHEN 'operational_item_rows' THEN sa_domain.fc_operational_item_rows(args)
    WHEN 'stock_reconciliation' THEN sa_domain.fc_stock_reconciliation(args)
    WHEN 'orders' THEN sa_domain.fc_orders(args)
    WHEN 'home' THEN sa_domain.fc_home(args)
    ELSE NULL END;
  END IF;
  IF total IS NULL THEN RAISE EXCEPTION 'Unsupported count query' USING ERRCODE='22023'; END IF;
  result:=result||jsonb_build_object(key_,total::text);
 END LOOP;
 RETURN jsonb_build_object('counts',result,'as_of',statement_timestamp());
END $counts$;
ALTER FUNCTION sa_domain.v1_filter_counts(jsonb) OWNER TO sa_executor;
REVOKE CREATE ON SCHEMA sa_domain FROM sa_executor;
CREATE FUNCTION canto_api.v1_filter_counts(p_queries jsonb) RETURNS jsonb
 LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog AS $api$
 SELECT sa_domain.v1_filter_counts(p_queries)
$api$;
REVOKE ALL ON FUNCTION sa_domain.v1_filter_counts(jsonb),canto_api.v1_filter_counts(jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION sa_domain.v1_filter_counts(jsonb),canto_api.v1_filter_counts(jsonb) TO sa_app;
NOTIFY pgrst,'reload schema';
COMMIT;
