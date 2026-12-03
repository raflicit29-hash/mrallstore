-- MR ALL Store workflow completion: private customer order lookup
-- Additive migration. No existing rows are changed or deleted.

create or replace function public.mr_all_track_order(
  p_order_number text,
  p_customer_phone text
)
returns table (
  order_number text,
  order_status text,
  payment_status text,
  total numeric,
  created_at timestamptz,
  items jsonb
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_phone text;
begin
  if length(trim(coalesce(p_order_number, ''))) not between 5 and 32 then
    raise exception using errcode = 'P0001', message = 'Nomor pesanan tidak valid.';
  end if;

  v_phone := regexp_replace(coalesce(p_customer_phone, ''), '[^0-9]', '', 'g');
  if length(v_phone) not between 6 and 20 then
    raise exception using errcode = 'P0001', message = 'Nomor WhatsApp tidak valid.';
  end if;

  return query
  select
    o.order_number,
    o.status,
    o.payment_status,
    o.total,
    o.created_at,
    coalesce(
      jsonb_agg(
        jsonb_build_object(
          'product_name', oi.product_name,
          'quantity', oi.quantity,
          'line_total', oi.line_total
        ) order by oi.id
      ) filter (where oi.id is not null),
      '[]'::jsonb
    )
  from public.orders o
  left join public.order_items oi on oi.order_id = o.id
  where upper(o.order_number) = upper(trim(p_order_number))
    and regexp_replace(coalesce(o.customer_phone, ''), '[^0-9]', '', 'g') = v_phone
  group by o.id, o.order_number, o.status, o.payment_status, o.total, o.created_at;
end;
$$;

revoke all on function public.mr_all_track_order(text, text) from public;
grant execute on function public.mr_all_track_order(text, text) to anon, authenticated;
