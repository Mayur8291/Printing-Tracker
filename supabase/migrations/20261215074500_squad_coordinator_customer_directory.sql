BEGIN;

-- A directory-only projection. Keep the people picker, person_get, orders,
-- media, account commands and the sa_executor row policies assignment-scoped.
GRANT CREATE ON SCHEMA sa_domain TO sa_guard;
GRANT EXECUTE ON FUNCTION sa_domain.page_context(text,jsonb), sa_domain.cursor_id(text,jsonb),
  sa_domain.next_cursor(bigint,jsonb), sa_domain.person_projection(jsonb,sa_domain.actor,text)
  TO sa_guard;

CREATE FUNCTION sa_domain.v1_coordinator_customers(p_filters jsonb, p_cursor text, p_limit integer)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $fn$
DECLARE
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

  WITH scan AS MATERIALIZED (
    SELECT u.id,u.name,u.email,u.phone,u.role,u.customer_company_name,u.customer_first_name,
      u.customer_last_name,u.approved,u.onboarded,u.disabled,pt.name AS price_type,
      CASE WHEN u.created_by_id=a.user_id THEN 'mine'
           WHEN owner.id IS NULL THEN 'unassigned' ELSE 'other' END AS assignment_state
    FROM sa_snapshot_20261019.sa_users u
    LEFT JOIN sa_snapshot_20261019.sa_users owner
      ON owner.id=u.created_by_id AND owner.role=1 AND owner.deleted_at IS NULL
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
        u.customer_first_name,u.customer_last_name,u.email)),lower(term))>0)
    ORDER BY u.id DESC LIMIT n+1
  ), page AS (SELECT * FROM scan ORDER BY id DESC LIMIT n)
  SELECT jsonb_build_object('data',coalesce(jsonb_agg(
    sa_domain.person_projection(to_jsonb(p),a,(ctx->>'generation')||':'||coalesce(v.revision,0))
    || jsonb_build_object('assignment',p.assignment_state,'price_type',p.price_type)
    ORDER BY p.id DESC),'[]'),
    'next_cursor',CASE WHEN (SELECT count(*) FROM scan)>n THEN sa_domain.next_cursor(min(p.id),ctx) END)
  INTO result FROM page p LEFT JOIN sa_domain.entity_versions v ON v.kind='person' AND v.entity_id=p.id;
  RETURN result;
END $fn$;
ALTER FUNCTION sa_domain.v1_coordinator_customers(jsonb,text,integer) OWNER TO sa_guard;
REVOKE CREATE ON SCHEMA sa_domain FROM sa_guard;

CREATE FUNCTION canto_api.v1_coordinator_customers(p_filters jsonb, p_cursor text, p_limit integer)
RETURNS jsonb LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog AS $fn$
  SELECT sa_domain.v1_coordinator_customers(p_filters,p_cursor,p_limit)
$fn$;
REVOKE ALL ON FUNCTION sa_domain.v1_coordinator_customers(jsonb,text,integer),
  canto_api.v1_coordinator_customers(jsonb,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION sa_domain.v1_coordinator_customers(jsonb,text,integer),
  canto_api.v1_coordinator_customers(jsonb,text,integer) TO sa_app;
NOTIFY pgrst,'reload schema';
COMMIT;
