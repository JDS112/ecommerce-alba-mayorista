-- Lógica de pedidos y stock. Única fuente de verdad para precios y descuentos de stock.
-- Los códigos de error (texto inicial de cada excepción) los traduce src/lib/db-errors.ts.

create function is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from admins where user_id = auth.uid())
$$;

create function place_order(
  p_origin text,
  p_items jsonb,
  p_customer jsonb,
  p_delivery_method text,
  p_notes text,
  p_price_type text,
  p_payment_method text,
  p_auth_user_id uuid
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_item jsonb;
  v_ids uuid[];
  v_qtys int[];
  v_total_qty int;
  v_price_type text;
  v_active boolean;
  v_customer_id uuid;
  v_phone text;
  v_subtotal int;
  v_order_id uuid;
  v_number int;
begin
  if p_origin is null or p_origin not in ('web', 'local') then
    raise exception 'ORIGEN_INVALIDO';
  end if;

  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'CARRITO_VACIO';
  end if;

  for v_item in select * from jsonb_array_elements(p_items) loop
    if coalesce(jsonb_typeof(v_item -> 'quantity'), '') <> 'number'
       or (v_item ->> 'quantity')::numeric <> trunc((v_item ->> 'quantity')::numeric)
       or (v_item ->> 'quantity')::numeric not between 1 and 999 then
      raise exception 'CANTIDAD_INVALIDA';
    end if;
  end loop;

  -- Merge repeated variants; ordering by id keeps lock order stable across concurrent orders.
  select array_agg(id order by id), array_agg(qty order by id), sum(qty)
    into v_ids, v_qtys, v_total_qty
  from (
    select (e ->> 'variant_id')::uuid as id, sum((e ->> 'quantity')::int)::int as qty
    from jsonb_array_elements(p_items) e
    group by 1
  ) merged;

  if p_origin = 'web' then
    select case when v_total_qty >= s.wholesale_min_qty then 'mayorista' else 'minorista' end
      into v_price_type
    from settings s;
  else
    if p_price_type is null or p_price_type not in ('minorista', 'mayorista') then
      raise exception 'TIPO_PRECIO_REQUERIDO';
    end if;
    v_price_type := p_price_type;
  end if;

  -- Validate the customer before touching stock.
  if p_origin = 'web' and (
       p_customer is null
       or coalesce(btrim(p_customer ->> 'name'), '') = ''
       or length(regexp_replace(coalesce(p_customer ->> 'phone', ''), '\D', '', 'g')) < 8
     ) then
    raise exception 'CLIENTE_REQUERIDO';
  end if;

  for i in 1 .. array_length(v_ids, 1) loop
    select p.active into v_active
    from variants v join products p on p.id = v.product_id
    where v.id = v_ids[i];

    if not found then
      raise exception 'SIN_STOCK:%', v_ids[i];
    end if;
    if not v_active then
      raise exception 'PRODUCTO_INACTIVO:%', v_ids[i];
    end if;

    -- Conditional update is atomic: of two concurrent orders for the last unit, only one matches.
    update variants set stock = stock - v_qtys[i]
    where id = v_ids[i] and stock >= v_qtys[i];

    if not found then
      raise exception 'SIN_STOCK:%', v_ids[i];
    end if;
  end loop;

  if p_customer is not null and p_customer ? 'id' then
    select id into v_customer_id from customers where id = (p_customer ->> 'id')::uuid;
    if not found then
      raise exception 'CLIENTE_INEXISTENTE';
    end if;
  elsif p_customer is not null then
    v_phone := regexp_replace(p_customer ->> 'phone', '\D', '', 'g');
    if p_auth_user_id is not null then
      insert into customers (auth_user_id, name, phone, city, email)
      values (p_auth_user_id, btrim(p_customer ->> 'name'), v_phone, p_customer ->> 'city', p_customer ->> 'email')
      on conflict (auth_user_id) do update
        set name = excluded.name, phone = excluded.phone, city = excluded.city,
            email = coalesce(excluded.email, customers.email)
      returning id into v_customer_id;
    else
      insert into customers (name, phone, city, email)
      values (btrim(p_customer ->> 'name'), v_phone, p_customer ->> 'city', p_customer ->> 'email')
      on conflict (phone) where auth_user_id is null do update
        set name = excluded.name, city = excluded.city,
            email = coalesce(excluded.email, customers.email)
      returning id into v_customer_id;
    end if;
  end if;

  select sum(x.qty * case when v_price_type = 'mayorista' then p.price_wholesale else p.price_retail end)::int
    into v_subtotal
  from unnest(v_ids, v_qtys) as x(id, qty)
  join variants v on v.id = x.id
  join products p on p.id = v.product_id;

  insert into orders (origin, status, customer_id, price_type, delivery_method, payment_method, notes, subtotal)
  values (
    p_origin,
    case when p_origin = 'web' then 'nuevo' else 'entregado' end,
    v_customer_id,
    v_price_type,
    p_delivery_method,
    p_payment_method,
    nullif(btrim(p_notes), ''),
    v_subtotal
  )
  returning id, number into v_order_id, v_number;

  insert into order_items (order_id, variant_id, product_name, color, size, quantity, unit_price)
  select v_order_id, v.id, p.name, v.color, v.size, x.qty,
         case when v_price_type = 'mayorista' then p.price_wholesale else p.price_retail end
  from unnest(v_ids, v_qtys) as x(id, qty)
  join variants v on v.id = x.id
  join products p on p.id = v.product_id;

  insert into stock_movements (variant_id, delta, reason, order_id)
  select x.id, -x.qty, case when p_origin = 'web' then 'pedido' else 'venta_local' end, v_order_id
  from unnest(v_ids, v_qtys) as x(id, qty);

  return jsonb_build_object(
    'order_id', v_order_id,
    'number', v_number,
    'price_type', v_price_type,
    'subtotal', v_subtotal
  );
end;
$$;

create function cancel_order(p_order_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_status text;
begin
  select status into v_status from orders where id = p_order_id for update;
  if not found then
    raise exception 'PEDIDO_INEXISTENTE';
  end if;
  if v_status = 'cancelado' then
    raise exception 'PEDIDO_CANCELADO';
  end if;

  -- Variants deleted since the order have variant_id = null and are skipped.
  update variants v set stock = v.stock + oi.quantity
  from order_items oi
  where oi.order_id = p_order_id and oi.variant_id = v.id;

  insert into stock_movements (variant_id, delta, reason, order_id)
  select oi.variant_id, oi.quantity, 'cancelacion', p_order_id
  from order_items oi
  where oi.order_id = p_order_id and oi.variant_id is not null;

  update orders set status = 'cancelado' where id = p_order_id;
end;
$$;

create function adjust_stock(p_variant_id uuid, p_delta int, p_note text) returns int
language plpgsql security definer set search_path = public as $$
declare
  v_stock int;
begin
  update variants set stock = stock + p_delta
  where id = p_variant_id and stock + p_delta >= 0
  returning stock into v_stock;

  if not found then
    if exists (select 1 from variants where id = p_variant_id) then
      raise exception 'STOCK_NEGATIVO';
    end if;
    raise exception 'VARIANTE_INEXISTENTE';
  end if;

  insert into stock_movements (variant_id, delta, reason, note)
  values (p_variant_id, p_delta, 'ajuste', p_note);

  return v_stock;
end;
$$;

revoke execute on function place_order(text, jsonb, jsonb, text, text, text, text, uuid) from public, anon, authenticated;
revoke execute on function cancel_order(uuid) from public, anon, authenticated;
revoke execute on function adjust_stock(uuid, int, text) from public, anon, authenticated;
grant execute on function place_order(text, jsonb, jsonb, text, text, text, text, uuid) to service_role;
grant execute on function cancel_order(uuid) to service_role;
grant execute on function adjust_stock(uuid, int, text) to service_role;

revoke execute on function is_admin() from public;
grant execute on function is_admin() to authenticated, service_role;
