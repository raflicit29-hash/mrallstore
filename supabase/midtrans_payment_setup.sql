-- Midtrans Sandbox payment records. Additive only.
begin;

create table if not exists public.order_payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null unique references public.orders(id) on delete restrict,
  provider text not null default 'midtrans' check (provider = 'midtrans'),
  provider_order_id text not null unique,
  snap_token text,
  redirect_url text,
  transaction_id text unique,
  payment_type text,
  transaction_status text not null default 'created',
  gross_amount bigint not null check (gross_amount > 0),
  currency text not null default 'IDR' check (currency = 'IDR'),
  expiry_time timestamptz,
  last_notification jsonb,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists order_payments_status_idx
  on public.order_payments (transaction_status, created_at desc);

alter table public.order_payments enable row level security;
revoke all on public.order_payments from anon, authenticated;

commit;
