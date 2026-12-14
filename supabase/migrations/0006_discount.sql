-- Discount on a whole ticket (punto de venta). subtotal stays the sum of the lines; total is what was charged.
alter table orders add column if not exists discount int not null default 0;
alter table orders drop constraint if exists orders_discount_range;
alter table orders add constraint orders_discount_range check (discount >= 0 and discount <= subtotal);
alter table orders add column if not exists total int generated always as (subtotal + shipping_cost - discount) stored;

-- Counter sale with an optional discount, in one transaction: if the discount is invalid, no stock moves.
-- p_discount_kind: 'ninguno' | 'porcentaje' (0–100) | 'monto' (pesos, up to the subtotal).
create or replace function place_local_sale(
  p_items jsonb,
  p_customer jsonb,
  p_notes text,
  p_price_type text,
  p_payment_method text,
  p_discount_kind text,
  p_discount_value numeric
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_res jsonb;
  v_subtotal int;
  v_discount int;
  v_value numeric := coalesce(p_discount_value, 0);
begin
  v_res := place_order('local', p_items, p_customer, null, p_notes, p_price_type, p_payment_method, null);
  v_subtotal := (v_res ->> 'subtotal')::int;

  v_discount := case coalesce(p_discount_kind, 'ninguno')
    when 'ninguno' then 0
    when 'porcentaje' then case when v_value between 0 and 100 then round(v_subtotal * v_value / 100)::int end
    when 'monto' then case when v_value >= 0 and v_value = trunc(v_value) and v_value <= v_subtotal then v_value::int end
  end;
  if v_discount is null then
    raise exception 'DESCUENTO_INVALIDO';
  end if;

  update orders set discount = v_discount where id = (v_res ->> 'order_id')::uuid;
  return v_res || jsonb_build_object('discount', v_discount, 'total', v_subtotal - v_discount);
end;
$$;

revoke execute on function place_local_sale(jsonb, jsonb, text, text, text, text, numeric) from public, anon, authenticated;
grant execute on function place_local_sale(jsonb, jsonb, text, text, text, text, numeric) to service_role;
