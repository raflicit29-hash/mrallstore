-- Run this SECOND migration after sell_requests_setup.sql.
-- Restrict request reads/updates to the existing MR ALL admin account.

alter table public.sell_requests
  add column if not exists offer_price numeric(14,2),
  add column if not exists admin_note text;

drop policy if exists "MR ALL admin can read sell requests" on public.sell_requests;
create policy "MR ALL admin can read sell requests"
on public.sell_requests for select
to authenticated
using ((auth.jwt() ->> 'email') = 'raflicit29@gmail.com');

drop policy if exists "MR ALL admin can update sell requests" on public.sell_requests;
create policy "MR ALL admin can update sell requests"
on public.sell_requests for update
to authenticated
using ((auth.jwt() ->> 'email') = 'raflicit29@gmail.com')
with check ((auth.jwt() ->> 'email') = 'raflicit29@gmail.com');


-- Table privileges are separate from RLS policies; RLS above still restricts rows.
grant select, update on table public.sell_requests to authenticated;
