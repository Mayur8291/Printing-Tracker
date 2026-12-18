BEGIN;
-- Exact legacy category-brand links, filtered by existing executor RLS before
-- seeking. No SKU-derived association and no change to existing selectors.
GRANT CREATE ON SCHEMA sa_domain TO sa_executor;
CREATE FUNCTION sa_domain.v1_category_brands(p_category_id bigint,p_customer_id bigint DEFAULT NULL,p_cursor text DEFAULT NULL,p_limit integer DEFAULT 30) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $f$
DECLARE a sa_domain.actor:=sa_domain.catalog_actor(); commercial jsonb:=sa_domain.commercial_context(p_customer_id);
 n integer:=sa_domain.page_limit(p_limit);ctx jsonb;after_ jsonb;raw_ jsonb;page_ jsonb;last_ jsonb;
BEGIN
 IF a.role_id NOT IN(3,10) THEN RAISE EXCEPTION 'Category brands unavailable for this role' USING ERRCODE='42501'; END IF;
 IF p_category_id IS NULL OR p_category_id<=0 THEN RAISE EXCEPTION 'Invalid category' USING ERRCODE='22023'; END IF;
 ctx:=sa_domain.page_context('catalog.category_brands',jsonb_build_object('category_id',p_category_id,'commercial',commercial));
 after_:=sa_domain.catalog_cursor(p_cursor,ctx);
 WITH scan AS MATERIALIZED(
  SELECT b.id,b.name,b.position,b.main_category,b.authorized_brand_id,sa_domain.catalog_sort(b.position) sort_
  FROM sa_snapshot_20261019.sa_rmp_brands b
  JOIN sa_snapshot_20261019.sa_rmp_categories cat ON cat.id=p_category_id AND cat.is_deleted IS NOT TRUE
   AND EXISTS(SELECT FROM sa_snapshot_20261019.sa_rmp_skus visible WHERE visible.rmp_category_id=cat.id AND visible.is_deleted IS NOT TRUE)
  WHERE b.is_deleted IS NOT TRUE AND EXISTS(SELECT FROM sa_snapshot_20261019.sa_rmp_category_brands cb
   WHERE cb.rmp_brand_id=b.id AND cb.rmp_category_id=cat.id AND cb.is_deleted IS NOT TRUE)
  AND (after_ IS NULL OR (sa_domain.catalog_sort(b.position) COLLATE "C",b.id)>((after_->>'sort') COLLATE "C",(after_->>'id')::bigint))
  ORDER BY sa_domain.catalog_sort(b.position) COLLATE "C",b.id LIMIT n+1)
 SELECT coalesce(jsonb_agg(jsonb_build_object('id',id::text,'name',name,'position',position,'main_category',main_category,
  'authorized_brand_id',authorized_brand_id::text,'_sort',sort_) ORDER BY sort_ COLLATE "C",id),'[]') INTO raw_ FROM scan;
 SELECT coalesce(jsonb_agg(x.value-'_sort' ORDER BY x.ordinality),'[]') INTO page_ FROM jsonb_array_elements(raw_) WITH ORDINALITY x WHERE x.ordinality<=n;
 last_:=raw_->(n-1);
 RETURN jsonb_build_object('data',page_,'context',commercial,'next_cursor',CASE WHEN jsonb_array_length(raw_)>n THEN sa_domain.catalog_next_cursor((last_->>'id')::bigint,last_->>'_sort',ctx) END);
END $f$;
ALTER FUNCTION sa_domain.v1_category_brands(bigint,bigint,text,integer) OWNER TO sa_executor;
REVOKE ALL ON FUNCTION sa_domain.v1_category_brands(bigint,bigint,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION sa_domain.v1_category_brands(bigint,bigint,text,integer) TO sa_app;
CREATE FUNCTION canto_api.v1_category_brands(p_category_id bigint,p_customer_id bigint DEFAULT NULL,p_cursor text DEFAULT NULL,p_limit integer DEFAULT 30) RETURNS jsonb
LANGUAGE sql STABLE SECURITY INVOKER SET search_path=pg_catalog AS $f$
 SELECT sa_domain.v1_category_brands(p_category_id,p_customer_id,p_cursor,p_limit)
$f$;
REVOKE ALL ON FUNCTION canto_api.v1_category_brands(bigint,bigint,text,integer) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION canto_api.v1_category_brands(bigint,bigint,text,integer) TO sa_app;
REVOKE CREATE ON SCHEMA sa_domain FROM sa_executor;
NOTIFY pgrst,'reload schema';
COMMIT;
