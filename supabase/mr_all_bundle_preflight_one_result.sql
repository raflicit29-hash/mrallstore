-- MR ALL IN — one-result database audit (read-only)
-- Run the entire script. It returns ONE result grid; export that grid as CSV.
select 'FUNCTION'::text as section,
       p.oid::regprocedure::text as object_name,
       pg_get_functiondef(p.oid)::text as details
from pg_proc p
join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public'
  and p.proname in ('mr_all_create_order','mr_all_confirm_order','mr_all_cancel_order')

union all

select 'COLUMN',
       c.table_name||'.'||c.column_name,
       'position='||c.ordinal_position||
       '; data_type='||c.data_type||
       '; udt='||c.udt_name||
       '; nullable='||c.is_nullable||
       '; default='||coalesce(c.column_default,'NULL')
from information_schema.columns c
where c.table_schema='public'
  and c.table_name in ('orders','order_items','products')

union all

select 'CONSTRAINT',
       tc.table_name||'.'||tc.constraint_name,
       'type='||tc.constraint_type||
       '; column='||coalesce(kcu.column_name,'')||
       '; references='||coalesce(ccu.table_name||'.'||ccu.column_name,'')||
       '; check='||coalesce(cc.check_clause,'')
from information_schema.table_constraints tc
left join information_schema.key_column_usage kcu
  on tc.constraint_name=kcu.constraint_name and tc.constraint_schema=kcu.constraint_schema
left join information_schema.constraint_column_usage ccu
  on tc.constraint_name=ccu.constraint_name and tc.constraint_schema=ccu.constraint_schema
left join information_schema.check_constraints cc
  on tc.constraint_name=cc.constraint_name and tc.constraint_schema=cc.constraint_schema
where tc.constraint_schema='public'
  and tc.table_name in ('orders','order_items','products')

union all

select
       'RLS_POLICY'::text as section,
       c.relname||'.'||pol.polname as object_name,
       concat(
         'command=', pol.polcmd,
         '; using=', coalesce(pg_get_expr(pol.polqual,pol.polrelid),''),
         '; with_check=', coalesce(pg_get_expr(pol.polwithcheck,pol.polrelid),'')
       ) as details
from pg_class c
join pg_namespace n on n.oid=c.relnamespace
join pg_policy pol on pol.polrelid=c.oid
where n.nspname='public'
  and c.relname in ('orders','order_items','products')

union all

select 'TABLE_GRANT',
       g.table_name||'.'||g.grantee,
       g.privilege_type
from information_schema.role_table_grants g
where g.table_schema='public'
  and g.table_name in ('orders','order_items','products')
order by section, object_name;
