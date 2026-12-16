-- MR ALL Store: direct QRIS and BCA transfer payments (no payment aggregator).
-- Additive migration. Existing Midtrans records and order data are retained.
begin;

create table if not exists public.manual_payment_upload_tokens (
  token uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete cascade,
  expires_at timestamptz not null default (now() + interval '30 minutes'),
  used_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.manual_payment_upload_tokens enable row level security;
revoke all on public.manual_payment_upload_tokens from anon, authenticated;

create table if not exists public.manual_order_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders(id) on delete restrict,
  method text not null check (method in ('qris_shopee','qris_dana','bca_transfer')),
  subtotal numeric(14,2) not null check (subtotal >= 0),
  admin_fee numeric(14,2) not null check (admin_fee >= 0),
  amount_due numeric(14,2) not null check (amount_due = subtotal + admin_fee),
  proof_path text not null,
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  reviewed_by uuid,
  reviewed_at timestamptz,
  review_note text,
  created_at timestamptz not null default now(),
  unique(order_id)
);
create index if not exists manual_order_payments_status_idx
  on public.manual_order_payments(status, created_at desc);
alter table public.manual_order_payments enable row level security;
drop policy if exists "MR ALL admin reads manual payments" on public.manual_order_payments;
create policy "MR ALL admin reads manual payments"
on public.manual_order_payments for select to authenticated
using (public.is_admin());
revoke all on public.manual_order_payments from anon, authenticated;
grant select on public.manual_order_payments to authenticated;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('mr-all-payment-proofs','mr-all-payment-proofs',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set public=false,file_size_limit=5242880,allowed_mime_types=array['image/jpeg','image/png','image/webp'];

create or replace function public.mr_all_payment_upload_token_valid(p_token text)
returns boolean language sql stable security definer set search_path=public
as $
  select exists(select 1 from public.manual_payment_upload_tokens t
    where t.token::text=p_token and t.used_at is null and t.expires_at>now());
$;
revoke all on function public.mr_all_payment_upload_token_valid(text) from public;
grant execute on function public.mr_all_payment_upload_token_valid(text) to anon,authenticated;

drop policy if exists "MR ALL customer uploads payment proof" on storage.objects;
create policy "MR ALL customer uploads payment proof"
on storage.objects for insert to anon, authenticated
with check (
  bucket_id = 'mr-all-payment-proofs'
  and array_length(storage.foldername(name),1) = 1
  and public.mr_all_payment_upload_token_valid((storage.foldername(name))[1])
  and not exists(select 1 from storage.objects existing
    where existing.bucket_id='mr-all-payment-proofs'
      and existing.name like (storage.foldername(name))[1] || '/%')
);
drop policy if exists "MR ALL admin reads payment proof" on storage.objects;
create policy "MR ALL admin reads payment proof"
on storage.objects for select to authenticated
using (bucket_id='mr-all-payment-proofs' and public.is_admin());

create or replace function public.mr_all_prepare_manual_payment(
  p_order_number text, p_customer_phone text
)
returns table(order_id uuid, order_number text, subtotal numeric, upload_token uuid)
language plpgsql security definer set search_path=public
as $$
declare v_order public.orders%rowtype; v_phone text; v_saved_phone text;
begin
  v_phone := regexp_replace(coalesce(p_customer_phone,''),'[^0-9]','','g');
  if left(v_phone,1)='0' then v_phone:='62'||substr(v_phone,2);
  elsif left(v_phone,1)='8' then v_phone:='62'||v_phone; end if;
  select * into v_order from public.orders
  where upper(order_number)=upper(trim(p_order_number)) for update;
  if not found then raise exception 'Pesanan tidak ditemukan.'; end if;
  v_saved_phone:=regexp_replace(coalesce(v_order.customer_phone,''),'[^0-9]','','g');
  if left(v_saved_phone,1)='0' then v_saved_phone:='62'||substr(v_saved_phone,2);
  elsif left(v_saved_phone,1)='8' then v_saved_phone:='62'||v_saved_phone; end if;
  if v_phone is distinct from v_saved_phone then raise exception 'Nomor WhatsApp tidak cocok.'; end if;
  if v_order.status='cancelled' or v_order.payment_status='paid' then
    raise exception 'Pesanan tidak dapat menerima pembayaran.';
  end if;
  if exists(select 1 from public.manual_order_payments p where p.order_id=v_order.id and p.status in ('pending','approved')) then
    raise exception 'Pembayaran pesanan ini sedang diverifikasi atau sudah disetujui.';
  end if;
  delete from public.manual_payment_upload_tokens where order_id=v_order.id and used_at is null;
  insert into public.manual_payment_upload_tokens(order_id) values(v_order.id)
    returning token into upload_token;
  return query select v_order.id,v_order.order_number,v_order.subtotal,upload_token;
end $$;
revoke all on function public.mr_all_prepare_manual_payment(text,text) from public;
grant execute on function public.mr_all_prepare_manual_payment(text,text) to anon,authenticated;

create or replace function public.mr_all_submit_manual_payment(
  p_upload_token uuid, p_method text, p_proof_path text
)
returns table(payment_id uuid, amount_due numeric, admin_fee numeric)
language plpgsql security definer set search_path=public
as $$
declare v_token public.manual_payment_upload_tokens%rowtype; v_order public.orders%rowtype;
  v_fee numeric(14,2); v_method text; v_id uuid; v_subtotal numeric(14,2);
begin
  if p_method not in ('qris_shopee','qris_dana','bca_transfer') then raise exception 'Metode pembayaran tidak valid.'; end if;
  if p_proof_path is null or p_proof_path !~ ('^'||p_upload_token::text||'/[A-Za-z0-9_-]+[.](jpg|jpeg|png|webp)$') then
    raise exception 'Lokasi bukti pembayaran tidak valid.';
  end if;
  select * into v_token from public.manual_payment_upload_tokens
  where token=p_upload_token and used_at is null and expires_at>now() for update;
  if not found then raise exception 'Sesi unggah kedaluwarsa. Silakan ulangi pembayaran.'; end if;
  select * into v_order from public.orders where id=v_token.order_id for update;
  if not found or v_order.status='cancelled' or v_order.payment_status='paid' then raise exception 'Pesanan tidak dapat dibayar.'; end if;
  if not exists(select 1 from storage.objects where bucket_id='mr-all-payment-proofs' and name=p_proof_path) then
    raise exception 'File bukti pembayaran belum berhasil diunggah.';
  end if;
  if exists(select 1 from public.manual_order_payments where order_id=v_order.id and status in ('pending','approved')) then
    raise exception 'Bukti pembayaran sudah dikirim atau telah disetujui.';
  end if;
  v_subtotal:=v_order.subtotal;
  v_fee:=case when p_method in ('qris_shopee','qris_dana') and v_subtotal>500000 then round(v_subtotal*0.02,0) else 0 end;
  insert into public.manual_order_payments(order_id,method,subtotal,admin_fee,amount_due,proof_path)
  values(v_order.id,p_method,v_subtotal,v_fee,v_subtotal+v_fee,p_proof_path)
  on conflict(order_id) do update set method=excluded.method,subtotal=excluded.subtotal,
    admin_fee=excluded.admin_fee,amount_due=excluded.amount_due,proof_path=excluded.proof_path,
    status='pending',reviewed_by=null,reviewed_at=null,review_note=null,created_at=now()
  returning id into v_id;
  update public.orders set total=v_subtotal+v_fee,payment_status='pending',updated_at=now() where id=v_order.id;
  update public.manual_payment_upload_tokens set used_at=now() where token=p_upload_token;
  return query select v_id,v_subtotal+v_fee,v_fee;
end $$;
revoke all on function public.mr_all_submit_manual_payment(uuid,text,text) from public;
grant execute on function public.mr_all_submit_manual_payment(uuid,text,text) to anon,authenticated;

create or replace function public.mr_all_admin_review_manual_payment(
  p_payment_id uuid, p_approve boolean, p_note text default null
)
returns void language plpgsql security definer set search_path=public
as $$
declare v_payment public.manual_order_payments%rowtype;
begin
  if not public.is_admin() then raise exception using errcode='42501',message='Akses admin diperlukan.'; end if;
  select * into v_payment from public.manual_order_payments where id=p_payment_id for update;
  if not found then raise exception 'Pembayaran tidak ditemukan.'; end if;
  if v_payment.status <> 'pending' then raise exception 'Pembayaran sudah pernah ditinjau.'; end if;
  update public.manual_order_payments set status=case when p_approve then 'approved' else 'rejected' end,
    reviewed_by=auth.uid(),reviewed_at=now(),review_note=left(coalesce(p_note,''),500)
    where id=p_payment_id;
  update public.orders set payment_status=case when p_approve then 'paid' else 'unpaid' end,updated_at=now()
    where id=v_payment.order_id;
end $$;
revoke all on function public.mr_all_admin_review_manual_payment(uuid,boolean,text) from public;
grant execute on function public.mr_all_admin_review_manual_payment(uuid,boolean,text) to authenticated;

commit;
