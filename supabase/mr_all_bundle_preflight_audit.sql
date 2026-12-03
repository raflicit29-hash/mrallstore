-- MR ALL IN — database audit for safe bundle implementation
-- Read-only diagnostic. Run in Supabase SQL Editor and copy the result back.
-- This does not create, update, or delete any database object.

-- 1) Exact definitions of the order RPCs used by the current website.
select
  p.oid::regprocedure as function_signature,
  pg_get_functiondef(p.oid) as function_definition
from pg_proc p
join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public'
  and p.proname in (
    'mr_all_create_order',
    'mr_all_confirm_order',
    'mr_all_cancel_order'
  )
order by p.proname, p.oid;

-- 2) Columns, types, defaults, and nullability for order/inventory tables.
select
  table_name,
  ordinal_position,
  column_name,
  data_type,
  udt_name,
  is_nullable,
  column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in (
    'orders',
    'order_items',
    'products',
    'categories'
  )
order by table_name, ordinal_position;

-- 3) Primary keys, foreign keys, unique constraints, and check constraints.
select
  tc.table_name,
  tc.constraint_name,
  tc.constraint_type,
  kcu.column_name,
  ccu.table_name as foreign_table_name,
  ccu.column_name as foreign_column_name,
  cc.check_clause
from information_schema.table_constraints tc
left join information_schema.key_column_usage kcu
  on tc.constraint_name = kcu.constraint_name
 and tc.constraint_schema = kcu.constraint_schema
left join information_schema.constraint_column_usage ccu
  on tc.constraint_name = ccu.constraint_name
 and tc.constraint_schema = ccu.constraint_schema
left join information_schema.check_constraints cc
  on tc.constraint_name = cc.constraint_name
 and tc.constraint_schema = cc.constraint_schema
where tc.constraint_schema = 'public'
  and tc.table_name in ('orders', 'order_items', 'products')
order by tc.table_name, tc.constraint_type, tc.constraint_name;

-- 4) RLS status and policies for order/inventory tables.
select
  c.relname as table_name,
  c.relrowsecurity as rls_enabled,
  c.relforcerowsecurity as rls_forced,
  pol.polname as policy_name,
  pol.polcmd as policy_command,
  pg_get_expr(pol.polqual, pol.polrelid) as using_expression,
  pg_get_expr(pol.polwithcheck, pol.polrelid) as check_expression
from pg_class c
join pg_namespace n on n.oid = c.relnamespace
left join pg_policy pol on pol.polrelid = c.oid
where n.nspname = 'public'
  and c.relname in ('orders', 'order_items', 'products')
order by c.relname, pol.polname;

-- 5) Grants on relevant tables and RPC execution.
select
  grantee,
  table_name,
  privilege_type
from information_schema.role_table_grants
where table_schema = 'public'
  and table_name in ('orders', 'order_items', 'products')
order by table_name, grantee, privilege_type;
