-- MR ALL IN: repair admin table privileges
-- RLS policies remain responsible for restricting rows to the admin account.
begin;
grant select, update on table public.sell_requests to authenticated;
grant select on public.orders to authenticated;
grant select on public.order_items to authenticated;
grant select on public.inventory_movements to authenticated;
grant select, insert, update, delete on public.warranties to authenticated;
grant usage, select on sequence public.warranties_id_seq to authenticated;
commit;
