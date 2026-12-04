-- MR ALL IN — FULL READ-ONLY AUDIT
-- Safe diagnostic only: SELECT statements; does not create, alter, update, or delete anything.
-- Run the whole file in Supabase SQL Editor and export the single result grid as CSV.
with relevant_tables as (
  select unnest(array[
    'products','categories','orders','order_items','inventory_movements',
    'warranties','sell_requests','mr_all_campaigns','mrall_store_inventory'
  ]) as table_name
)
select 'FUNCTION'::text as section,
       p.oid::regprocedure::text as object_name,
       pg_get_functiondef(p.oid)::text as details
from pg_proc p
join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public'
  and (p.proname='is_admin' or p.proname like 'mr_all_%' or p.proname like 'mrall_%')

union all

select 'TABLE_COLUMN',
       c.table_name||'.'||c.column_name,
       'position='||c.ordinal_position||
       '; type='||c.data_type||
       '; udt='||c.udt_name||
       '; nullable='||c.is_nullable||
       '; default='||coalesce(c.column_default,'NULL')
from information_schema.columns c
join relevant_tables rt on rt.table_name=c.table_name
where c.table_schema='public'

union all

select 'TABLE_RLS',
       c.relname,
       'rls_enabled='||c.relrowsecurity||'; force_rls='||c.relforcerowsecurity
from pg_class c
join pg_namespace n on n.oid=c.relnamespace
join relevant_tables rt on rt.table_name=c.relname
where n.nspname='public' and c.relkind in ('r','p')

union all

select 'RLS_POLICY',
       n.nspname||'.'||c.relname||'.'||pol.polname,
       'command='||pol.polcmd||
       '; roles='||array_to_string(array(select r.rolname from pg_roles r where r.oid=any(pol.polroles)),',')||
       '; using='||coalesce(pg_get_expr(pol.polqual,pol.polrelid),'')||
       '; with_check='||coalesce(pg_get_expr(pol.polwithcheck,pol.polrelid),'')
from pg_policy pol
join pg_class c on c.oid=pol.polrelid
join pg_namespace n on n.oid=c.relnamespace
where (n.nspname='public' and c.relname in (select table_name from relevant_tables))
   or (n.nspname='storage' and c.relname='objects')

union all

select 'TABLE_GRANT',
       g.table_schema||'.'||g.table_name||'.'||g.grantee,
       g.privilege_type
from information_schema.role_table_grants g
where (g.table_schema='public' and g.table_name in (select table_name from relevant_tables))
   or (g.table_schema='storage' and g.table_name='objects')

union all

select 'TRIGGER',
       n.nspname||'.'||c.relname||'.'||t.tgname,
       pg_get_triggerdef(t.oid)
from pg_trigger t
join pg_class c on c.oid=t.tgrelid
join pg_namespace n on n.oid=c.relnamespace
where not t.tgisinternal
  and n.nspname='public'
  and c.relname in (select table_name from relevant_tables)

union all

select 'STORAGE_BUCKET',
       b.id,
       'name='||b.name||'; public='||b.public||
       '; file_size_limit='||coalesce(b.file_size_limit::text,'NULL')||
       '; allowed_mime_types='||coalesce(array_to_string(b.allowed_mime_types,','),'NULL')
from storage.buckets b
where b.id in ('sell-photos')

order by section, object_name;
