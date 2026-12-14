-- Empleados: everyone in `admins` gets into the panel; `role` decides what they see.
-- Existing rows become 'duena' (full access). A baja sets active = false, so past sales keep the seller's name.
alter table admins add column if not exists name text not null default '';
alter table admins add column if not exists role text not null default 'duena';
alter table admins add column if not exists active boolean not null default true;
alter table admins add column if not exists created_at timestamptz not null default now();
alter table admins drop constraint if exists admins_role_check;
alter table admins add constraint admins_role_check check (role in ('duena', 'vendedor'));

create or replace function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid() and active)
$$;

-- Who rang up each counter sale.
alter table orders add column if not exists seller_id uuid references admins (user_id) on delete set null;
create index if not exists orders_seller on orders (seller_id, created_at desc);

-- Same as 0006, plus the seller. Replaces the old signature so nothing can record a sale without one by mistake.
drop function if exists place_local_sale(jsonb, jsonb, text, text, text, text, numeric);
create function place_local_sale(
  p_items jsonb,
  p_customer jsonb,
  p_notes text,
  p_price_type text,
  p_payment_method text,
  p_discount_kind text,
  p_discount_value numeric,
  p_seller_id uuid
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_res jsonb;
  v_subtotal int;
  v_discount int;
  v_value numeric := coalesce(p_discount_value, 0);
begin
  if not exists (select 1 from admins where user_id = p_seller_id and active) then
    raise exception 'VENDEDOR_INVALIDO';
  end if;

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

  update orders set discount = v_discount, seller_id = p_seller_id where id = (v_res ->> 'order_id')::uuid;
  return v_res || jsonb_build_object('discount', v_discount, 'total', v_subtotal - v_discount);
end;
$$;

revoke execute on function place_local_sale(jsonb, jsonb, text, text, text, text, numeric, uuid) from public, anon, authenticated;
grant execute on function place_local_sale(jsonb, jsonb, text, text, text, text, numeric, uuid) to service_role;
