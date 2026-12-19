-- Change SC only. No generic import/cutover or master-data permission changes.
begin;
create table sa_domain.sc_assignment_files(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null,
 generation bigint not null, created_at timestamptz not null default now(),
 expires_at timestamptz not null default now()+interval '3 days',
 source_id uuid, state text not null, data jsonb not null,
 total integer not null, omitted integer not null default 0, applied integer not null default 0,
 batches integer not null default 0, next_batch integer, reason text
);
create index sc_files_owner on sa_domain.sc_assignment_files(owner_id,generation,created_at desc);
create index sc_files_expiry on sa_domain.sc_assignment_files(expires_at);
alter table sa_domain.sc_assignment_files enable row level security;
alter table sa_domain.sc_assignment_files force row level security;
revoke all on sa_domain.sc_assignment_files from public,anon,authenticated,service_role,sa_app;
grant select,insert,update on sa_domain.sc_assignment_files to sa_executor;
create policy sc_file_owner on sa_domain.sc_assignment_files to sa_executor
 using(owner_id=(select (sa_domain.actor()).auth_id))
 with check(owner_id=(select (sa_domain.actor()).auth_id));
CREATE FUNCTION sa_domain.sc_file_address_matches(term text)
RETURNS SETOF bigint LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
BEGIN
 IF (sa_domain.actor()).role_id<>0 OR coalesce(term,'')='' THEN RETURN; END IF;
 RETURN QUERY SELECT addr.user_id::bigint FROM sa_snapshot_20261019.sa_addresses addr
 WHERE addr.deleted_at IS NULL AND strpos(lower(concat_ws(' ',addr.address,addr.city,addr.state,addr.zip_code)),lower(term))>0;
END $$;
REVOKE ALL ON FUNCTION sa_domain.sc_file_address_matches(text) FROM PUBLIC,anon,authenticated,sa_app,service_role;
GRANT EXECUTE ON FUNCTION sa_domain.sc_file_address_matches(text) TO sa_executor;
grant create on schema sa_domain to sa_executor;

-- Fingerprint the exact order sets, including coverage, to catch drift before applying.
create function sa_domain.sc_assignment_impact(g bigint, ids bigint[])
returns table(customer bigint, pending int, coverage int, impact text, owners jsonb)
language sql stable set search_path=pg_catalog as $$
 select o.customer_id, count(*) filter(where cv.order_id is null)::int,
 count(cv.order_id)::int, md5(string_agg(concat_ws('/',o.id,o.customer_sc_id,cv.order_id is not null),',' order by o.id)),
 jsonb_agg(o.customer_sc_id) filter(where cv.order_id is null)
 from sa_snapshot_20261019.sa_orders o
 left join sa_domain.order_coverage cv on cv.generation=g and cv.order_id=o.id and cv.customer_id=o.customer_id
 where o.customer_id=any(ids) and o.status=0 and o.uc_status is distinct from 'CANCELLED'
 and o.is_deleted is not true and o.deleted_at is null group by o.customer_id
$$;
alter function sa_domain.sc_assignment_impact(bigint,bigint[]) owner to sa_executor;
revoke all on function sa_domain.sc_assignment_impact(bigint,bigint[]) from public,anon,authenticated,service_role,sa_app;

create function sa_domain.v1_assignment_transfer(p_action text,p_input jsonb)
returns jsonb language plpgsql security definer set search_path=pg_catalog set jit=off as $fn$
declare
 a sa_domain.actor:=sa_domain.require_roles(array[0]);
 g bigint; t sa_domain.sc_assignment_files; src sa_domain.sc_assignment_files;
 search_ text:=coalesce(p_input->>'search',''); chosen jsonb:=p_input->'ids';
 sc bigint:=nullif(p_input->>'coordinator_id','')::bigint;
 items jsonb; staff jsonb; entry jsonb; list_ jsonb[]; cnt int; blocked int;
 dest text:=''; n int:=0; orders_ int:=0; b int:=0; k uuid;
 bad boolean; memo text; changed jsonb; expected int; ids bigint[];
begin
 select generation into strict g from sa_domain.runtime_state;
 if jsonb_typeof(p_input) is distinct from 'object' or octet_length(p_input::text)>15728640 then
  raise exception 'Invalid request or file too large' using errcode='22023';
 end if;
 if p_action='history' then
  return (select coalesce(jsonb_agg(r order by r.created_at desc),'[]') from
   (select id,state,created_at,applied,total from sa_domain.sc_assignment_files
    where owner_id=a.auth_id and generation=g and expires_at>now() and source_id is not null
    order by created_at desc limit 40) r);
 elsif p_action='export' then
  if length(search_)>100 or (chosen is not null and (jsonb_typeof(chosen)<>'array' or jsonb_array_length(chosen) not between 1 and 100)) then
   raise exception 'Invalid directory selection' using errcode='22023'; end if;
  -- Mirror the admin directory predicate. Do not export contact or tax details.
  with matches as materialized (
   select u.id,coalesce(nullif(u.customer_company_name,''),nullif(u.name,''),'Account #'||u.id) as label,
          s.id sid,s.name as scname,u.created_by_id as original,g::text||':'||coalesce(v.revision,0)::text as version
   from sa_snapshot_20261019.sa_users u
   left join sa_snapshot_20261019.sa_users s on s.id=u.created_by_id and s.role=1 and s.deleted_at is null
   left join sa_domain.entity_versions v on v.kind='person' and v.entity_id=u.id
   where u.role=3 and u.deleted_at is null and (sc is null or u.created_by_id=sc)
   and (chosen is null or chosen ? u.id::text)
   and (search_='' or strpos(lower(coalesce(u.gst_no,'')),lower(search_))>0
    or (search_ ~ '^[+()0-9 .-]+$' and length(regexp_replace(search_,'[^0-9]','','g'))>=3
     and strpos(regexp_replace(coalesce(u.phone,''),'[^0-9]','','g'),regexp_replace(search_,'[^0-9]','','g'))>0)
    or u.id in (select sa_domain.sc_file_address_matches(search_))
    or strpos(lower(concat_ws(' ',u.id::text,u.name,u.customer_company_name,u.customer_first_name,u.customer_last_name,u.email)),lower(search_))>0)
   order by u.id desc limit 20001
  ) select count(*),coalesce(jsonb_agg(jsonb_build_object('customer_id','C-'||id,'customer_name',label,
         'current_sc_id',coalesce('SC-'||sid,''),'current_sc_name',coalesce(scname,''),
         '_version',version,'_original',original) order by id desc),'[]') into cnt,items from matches;
  if cnt>20000 or octet_length(items::text)>8388608 then raise exception 'Narrow the filter before exporting' using errcode='54000'; end if;
  if chosen is not null and cnt<>jsonb_array_length(chosen) then raise exception 'Refresh the selection' using errcode='PT409';end if;
  select coalesce(jsonb_agg(jsonb_build_object('sc_id','SC-'||id,'sc_name',coalesce(name,'SC-'||id)) order by name,id),'[]')
   into staff from sa_snapshot_20261019.sa_users where role=1 and disabled is not true and deleted_at is null;
  insert into sa_domain.sc_assignment_files(owner_id,generation,state,data,total)
   values(a.auth_id,g,'export',items,cnt) returning * into t;
  return jsonb_build_object('ref','EXP-'||t.id,'expires_at',t.expires_at,'coordinators',staff,
    'rows',(select coalesce(jsonb_agg(x-array['_version','_original'] order by pos),'[]') from jsonb_array_elements(items) with ordinality e(x,pos)));
 elsif p_action='review' then
  select * into src from sa_domain.sc_assignment_files where owner_id=a.auth_id and generation=g
    and state='export' and expires_at>now() and id=substring(p_input->>'ref' from 5)::uuid and 'EXP-'||id=p_input->>'ref';
  if src.id is null then raise exception 'Export unavailable. Download a fresh list.' using errcode='PT409';end if;
  if jsonb_typeof(p_input->'rows') is distinct from 'array' or jsonb_array_length(p_input->'rows') not between 1 and 20000 then
   raise exception 'Choose 1 to 20000 rows' using errcode='22023'; end if;
  with incoming as materialized (
   select x,pos,count(*) over(partition by x->>'customer_id') dup
   from jsonb_array_elements(p_input->'rows') with ordinality e(x,pos)
  ), original as materialized (select x,substring(x->>'customer_id' from 3)::bigint cid from jsonb_array_elements(src.data) x),
  impact as materialized (select * from sa_domain.sc_assignment_impact(g,array(select cid from original))),
  checked as (
    select i.pos, i.x inp, o.x orig, o.cid, target.name target_name, coalesce(im.coverage,0) covered, im.impact,
    coalesce(im.pending,0)-coalesce(already.n,0) moving,
    case when o.cid is null then 'Customer is outside this export'
     when i.dup>1 then 'Duplicate customer'
     when i.x-'new_sc_id' is distinct from o.x-array['_version','_original'] or jsonb_typeof(i.x->'new_sc_id') is distinct from 'string' then 'Restore the original reference columns'
     when i.x->>'new_sc_id' in ('',o.x->>'current_sc_id') then 'keep'
     when target.id is null then 'Choose an active sales coordinator ID'
     when u.id is null or u.created_by_id is distinct from (o.x->>'_original')::bigint or
       o.x->>'_version'<>g::text||':'||coalesce(v.revision,0)::text then 'Customer changed. Download a fresh list'
     when im.pending-coalesce(already.n,0)>1000 then 'Too many pending orders. Reconcile separately'
    end as problem
    from incoming i left join original o on o.x->>'customer_id'=i.x->>'customer_id'
    left join sa_snapshot_20261019.sa_users u on u.id=o.cid and u.role=3 and u.deleted_at is null
    left join sa_domain.entity_versions v on v.kind='person' and v.entity_id=o.cid
    left join sa_snapshot_20261019.sa_users target on 'SC-'||target.id=i.x->>'new_sc_id' and target.role=1 and target.disabled is not true and target.deleted_at is null
    left join impact im on im.customer=o.cid
    left join lateral (select count(*) n from jsonb_array_elements_text(im.owners) as ow(sid)
       where ow.sid=target.id::text) already on true
  )
  select jsonb_agg(jsonb_build_object('row',pos+1,'customer_id',inp->>'customer_id','customer_name',inp->>'customer_name',
    'current_sc_id',inp->>'current_sc_id','current_sc_name',inp->>'current_sc_name','new_sc_id',inp->>'new_sc_id','new_sc_name',coalesce(target_name,''),
    'status',case when problem='keep' then 'unchanged' when problem is null then 'proposed' else 'invalid' end,
    'error',nullif(problem,'keep'),'pending',moving,'coverage',covered,'_impact',impact,'_version',orig->>'_version','_cid',cid,'_original',orig->'_original')
    order by inp->>'new_sc_id',cid),count(*) filter(where problem is not null and problem<>'keep'),count(distinct cid)
    into items,blocked,cnt from checked;
  list_:='{}';
  for entry in select value from jsonb_array_elements(items) loop
   if entry->>'status'='proposed' then
    if dest<>entry->>'new_sc_id' or n=100 or orders_+(entry->>'pending')::int>1000 then
     dest:=entry->>'new_sc_id'; b:=b+1;n:=0;orders_:=0;k:=gen_random_uuid();
    end if;
    n:=n+1;orders_:=orders_+(entry->>'pending')::int;
    entry:=entry||jsonb_build_object('_batch',b,'_key',k);
   end if;
   list_:=array_append(list_,entry);
  end loop;
  insert into sa_domain.sc_assignment_files(owner_id,generation,state,source_id,data,total,omitted,batches,next_batch,expires_at)
    values(a.auth_id,g,case when blocked>0 then 'invalid' when b=0 then 'completed' else 'validated' end,src.id,to_jsonb(list_),
     jsonb_array_length(items),src.total-cnt,b,case when blocked=0 and b>0 then 1 end,src.expires_at) returning * into t;
 elsif p_action in ('status','apply') then
  select * into t from sa_domain.sc_assignment_files where owner_id=a.auth_id and generation=g
     and id=(p_input->>'id')::uuid and source_id is not null and expires_at>now() for update;
  if t.id is null then raise exception 'Review unavailable or expired' using errcode='PT409';end if;
  if p_action='apply' and t.next_batch is not null then
   b:=(p_input->>'batch')::int;
   memo:=btrim(p_input->>'reason');
   if b is null or b>t.next_batch or b<1 or coalesce(length(memo),0) not between 3 and 2000 or (t.reason is not null and t.reason<>memo) then
    raise exception 'Check the batch and reason' using errcode='22023';end if;
   if b=t.next_batch then
    perform sa_domain.person_structure_fence();
    select array_agg((x->>'_cid')::bigint),max(x->>'new_sc_id'),max(x->>'_key')::uuid,
     sum((x->>'pending')::int),jsonb_agg(jsonb_build_object('id',x->>'_cid','version',x->>'_version') order by (x->>'_cid')::bigint)
     into ids,dest,k,expected,items from jsonb_array_elements(t.data) x where (x->>'_batch')::int=b;
    select exists(select from jsonb_array_elements(t.data) x
      left join sa_domain.sc_assignment_impact(g,ids) im on im.customer=(x->>'_cid')::bigint
      left join sa_domain.entity_versions v on v.kind='person' and v.entity_id=(x->>'_cid')::bigint
      left join sa_snapshot_20261019.sa_users u on u.id=(x->>'_cid')::bigint and u.role=3 and u.deleted_at is null
      left join sa_snapshot_20261019.sa_users s on s.id=substring(dest from 4)::bigint and s.role=1 and s.disabled is not true and s.deleted_at is null
      where (x->>'_batch')::int=b and (u.id is null or s.id is null or u.created_by_id is distinct from (x->>'_original')::bigint
       or coalesce(s.name,'')<>x->>'new_sc_name' or x->>'_impact' is distinct from im.impact or x->>'_version'<>g::text||':'||coalesce(v.revision,0)::text))
     or not exists(select from sa_snapshot_20261019.sa_users where 'SC-'||id=dest and role=1 and disabled is not true and deleted_at is null)
     into bad;
    if not bad then
     changed:=sa_domain.v1_customers_reassign(items,substring(dest from 4)::bigint,memo,k);
     if (changed->>'updated_pending_orders')::int is distinct from expected then raise exception 'Order impact changed' using errcode='PT409';end if;
    end if;
    update sa_domain.sc_assignment_files set data=(select jsonb_agg(case when (x->>'_batch')::int=b
     then x||jsonb_build_object('status',case when bad then 'conflict' else 'applied' end) else x end order by pos)
     from jsonb_array_elements(t.data) with ordinality e(x,pos)),
     state=case when bad then 'conflict' when b=t.batches then 'completed' else 'applying' end,
     next_batch=case when not bad and b<t.batches then b+1 end,
     applied=t.applied+case when bad then 0 else cardinality(ids) end, reason=memo
     where id=t.id returning * into t;
   end if;
  end if;
 else raise exception 'Unknown assignment action' using errcode='22023';
 end if;
 return jsonb_build_object('id',t.id,'state',t.state,'expires_at',t.expires_at,'next_batch',t.next_batch,
  'reason',t.reason,'batches',t.batches,'omitted',t.omitted,'rows',
   (select jsonb_agg(x-array['_batch','_key','_version','_cid','_impact','_original'] order by (x->>'row')::int) from jsonb_array_elements(t.data) x));
end $fn$;
alter function sa_domain.v1_assignment_transfer(text,jsonb) owner to sa_executor;
revoke create on schema sa_domain from sa_executor;
create function canto_api.v1_assignment_transfer(p_action text,p_input jsonb) returns jsonb language sql security invoker
 set search_path=pg_catalog as $$ select sa_domain.v1_assignment_transfer(p_action,p_input) $$;
revoke all on function canto_api.v1_assignment_transfer(text,jsonb),sa_domain.v1_assignment_transfer(text,jsonb) from public,anon,authenticated,service_role;
grant execute on function canto_api.v1_assignment_transfer(text,jsonb),sa_domain.v1_assignment_transfer(text,jsonb) to sa_app;
select cron.schedule('scott-expire-sc-files','17 * * * *',$job$delete from sa_domain.sc_assignment_files where expires_at<=now()$job$);
notify pgrst,'reload schema';
commit;
