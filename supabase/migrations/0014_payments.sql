-- Cuenta corriente: cada pago (total, parcial o a cuenta) queda registrado.
-- Saldo de un cliente = total de sus pedidos que cuentan (ni 'nuevo' ni 'cancelado') − sus pagos.
-- Solo el servidor (service_role) lee los pagos.
-- Se cobra en efectivo o transferencia; 'tarjeta' y 'otro' quedan solo para lo cargado antes.

create table payments (
  id uuid primary key default gen_random_uuid(),
  customer_id uuid references customers on delete set null,
  -- null = pago a cuenta, no de un pedido puntual
  order_id uuid references orders on delete set null,
  amount int not null check (amount > 0),
  method text not null check (method in ('efectivo', 'transferencia', 'tarjeta', 'otro')),
  note text,
  user_id uuid references admins (user_id) on delete set null,
  created_at timestamptz not null default now(),
  check (customer_id is not null or order_id is not null)
);
create index payments_customer on payments (customer_id, created_at desc);
create index payments_order on payments (order_id);
alter table payments enable row level security;
grant all on payments to service_role;

-- Lo ya cobrado antes de esta migración: pagado, enviado o entregado se toma como pagado completo.
insert into payments (customer_id, order_id, amount, method, note, created_at)
select customer_id, id, total, coalesce(payment_method, 'otro'), 'Cobrado antes de la cuenta corriente', created_at
from orders
where status in ('pagado', 'enviado', 'entregado') and total > 0;

-- Registra un pago de un pedido (p_order_id) o a cuenta de un cliente (p_customer_id).
-- Si el pedido queda cubierto y estaba 'nuevo' o 'confirmado', pasa a 'pagado'.
create or replace function register_payment(p_order_id uuid, p_customer_id uuid, p_amount int, p_method text, p_note text, p_user_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_order orders%rowtype;
  v_customer uuid := p_customer_id;
  v_id uuid;
begin
  if p_user_id is null or not exists (select 1 from admins where user_id = p_user_id and active) then
    raise exception 'USUARIO_INVALIDO';
  end if;
  if p_amount is null or p_amount <= 0 then
    raise exception 'MONTO_INVALIDO';
  end if;
  if p_method is null or p_method not in ('efectivo', 'transferencia') then
    raise exception 'MEDIO_INVALIDO';
  end if;

  if p_order_id is not null then
    select * into v_order from orders where id = p_order_id for update;
    if not found then
      raise exception 'PEDIDO_INEXISTENTE';
    end if;
    if v_order.status = 'cancelado' then
      raise exception 'PEDIDO_CANCELADO';
    end if;
    v_customer := v_order.customer_id;
  elsif not exists (select 1 from customers where id = p_customer_id) then
    raise exception 'CLIENTE_INEXISTENTE';
  end if;

  insert into payments (customer_id, order_id, amount, method, note, user_id)
  values (v_customer, p_order_id, p_amount, p_method, nullif(btrim(p_note), ''), p_user_id)
  returning id into v_id;

  if p_order_id is not null and v_order.status in ('nuevo', 'confirmado')
     and (select sum(amount) from payments where order_id = p_order_id) >= v_order.total then
    update orders set status = 'pagado' where id = p_order_id;
  end if;
  return v_id;
end;
$$;

revoke execute on function register_payment(uuid, uuid, int, text, text, uuid) from public, anon, authenticated;
grant execute on function register_payment(uuid, uuid, int, text, text, uuid) to service_role;

-- Igual que 0007, más el cobro: en el local no se fía, toda venta queda pagada completa.
create or replace function place_local_sale(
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
  v_order_id uuid;
  v_customer uuid;
  v_subtotal int;
  v_discount int;
  v_value numeric := coalesce(p_discount_value, 0);
begin
  if not exists (select 1 from admins where user_id = p_seller_id and active) then
    raise exception 'VENDEDOR_INVALIDO';
  end if;
  if p_payment_method is null or p_payment_method not in ('efectivo', 'transferencia') then
    raise exception 'MEDIO_INVALIDO';
  end if;

  v_res := place_order('local', p_items, p_customer, null, p_notes, p_price_type, p_payment_method, null);
  v_order_id := (v_res ->> 'order_id')::uuid;
  v_subtotal := (v_res ->> 'subtotal')::int;

  v_discount := case coalesce(p_discount_kind, 'ninguno')
    when 'ninguno' then 0
    when 'porcentaje' then case when v_value between 0 and 100 then round(v_subtotal * v_value / 100)::int end
    when 'monto' then case when v_value >= 0 and v_value = trunc(v_value) and v_value <= v_subtotal then v_value::int end
  end;
  if v_discount is null then
    raise exception 'DESCUENTO_INVALIDO';
  end if;

  update orders set discount = v_discount, seller_id = p_seller_id where id = v_order_id returning customer_id into v_customer;

  if v_subtotal - v_discount > 0 then
    insert into payments (customer_id, order_id, amount, method, user_id)
    values (v_customer, v_order_id, v_subtotal - v_discount, p_payment_method, p_seller_id);
  end if;

  return v_res || jsonb_build_object('discount', v_discount, 'total', v_subtotal - v_discount);
end;
$$;
