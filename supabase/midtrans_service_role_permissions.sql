-- MR ALL Store: explicit privileges for the Midtrans Edge Function.
-- Run this in Supabase SQL Editor for project sjwmeoqctebgilpvfzmd.
-- This grants access only to the service_role used by the trusted Edge Function.
-- Do NOT grant these privileges to anon or authenticated.

begin;

grant select on table public.orders to service_role;
grant update (payment_status) on table public.orders to service_role;
grant select on table public.order_items to service_role;
grant select, insert, update on table public.order_payments to service_role;

commit;
