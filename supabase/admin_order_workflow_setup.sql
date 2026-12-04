-- MR ALL Store workflow completion: admin order/payment status updates
-- Additive and non-destructive. Cancellation must still use mr_all_cancel_order
-- so stock reversals remain atomic and auditable.

create or replace function public.mr_all_admin_update_order(
  p_order_id uuid,
  p_status text,
  p_payment_status text
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_order public.orders%rowtype;
  v_old_rank integer;
  v_new_rank integer;
begin
  if not public.is_admin() then
    raise exception using errcode = '42501', message = 'Akses admin diperlukan.';
  end if;

  if p_status not in ('pending','confirmed','processing','shipped','completed') then
    raise exception using errcode = 'P0001', message = 'Status pesanan tidak valid. Gunakan tombol pembatalan untuk membatalkan pesanan.';
  end if;
  if p_payment_status not in ('unpaid','pending','paid','refunded') then
    raise exception using errcode = 'P0001', message = 'Status pembayaran tidak valid.';
  end if;

  select * into v_order
  from public.orders
  where id = p_order_id
  for update;

  if not found then
    raise exception using errcode = 'P0001', message = 'Pesanan tidak ditemukan.';
  end if;
  if v_order.status = 'cancelled' then
    raise exception using errcode = 'P0001', message = 'Pesanan yang dibatalkan tidak dapat diubah.';
  end if;
  if v_order.status = 'pending' and p_status <> 'pending' then
    raise exception using errcode = 'P0001', message = 'Konfirmasi pesanan harus melalui tombol Konfirmasi & potong stok.';
  end if;

  v_old_rank := case v_order.status
    when 'pending' then 0 when 'confirmed' then 1 when 'processing' then 2
    when 'shipped' then 3 when 'completed' then 4 else -1 end;
  v_new_rank := case p_status
    when 'pending' then 0 when 'confirmed' then 1 when 'processing' then 2
    when 'shipped' then 3 when 'completed' then 4 else -1 end;

  if v_new_rank < v_old_rank then
    raise exception using errcode = 'P0001', message = 'Status pesanan tidak boleh mundur.';
  end if;

  update public.orders
  set status = p_status,
      payment_status = p_payment_status,
      updated_at = now()
  where id = p_order_id;
end;
$$;

revoke all on function public.mr_all_admin_update_order(uuid, text, text) from public;
grant execute on function public.mr_all_admin_update_order(uuid, text, text) to authenticated;
