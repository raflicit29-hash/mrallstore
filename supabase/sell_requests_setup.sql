-- MR ALL Store: customer sell-to-us requests
-- Run once in Supabase SQL Editor. Creates a public upload bucket and
-- allows anonymous visitors to submit requests, but not read submissions.

create table if not exists public.sell_requests (
  id uuid primary key default gen_random_uuid(),
  customer_name text not null,
  customer_phone text not null,
  item_name text not null,
  category text not null,
  condition text not null,
  description text,
  photo_urls text[] not null,
  status text not null default 'new',
  created_at timestamptz not null default now()
);

alter table public.sell_requests enable row level security;

drop policy if exists "Public can submit sell requests" on public.sell_requests;
create policy "Public can submit sell requests"
on public.sell_requests for insert
to anon, authenticated
with check (
  char_length(customer_name) between 1 and 80
  and char_length(customer_phone) between 6 and 20
  and char_length(item_name) between 1 and 120
  and cardinality(photo_urls) between 1 and 5
  and status = 'new'
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sell-photos', 'sell-photos', true, 5242880, array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "Public can upload sell request photos" on storage.objects;
create policy "Public can upload sell request photos"
on storage.objects for insert
to anon, authenticated
with check (
  bucket_id = 'sell-photos'
  and (storage.foldername(name))[1] is not null
);

-- Important: do not add a public SELECT policy on sell_requests.
-- Review submissions from Supabase Dashboard until an authenticated admin
-- workflow is implemented.