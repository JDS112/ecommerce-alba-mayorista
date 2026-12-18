-- Clientes:
-- 1. Cada pedido web guarda el nombre, teléfono y localidad que se cargaron (contact_*). Un invitado que
--    escribe un teléfono ya guardado no cambia el nombre de ese cliente: su pedido se ve con lo que escribió.
-- 2. merge_customers: la dueña une dos registros de la misma persona (por ejemplo, compró como invitada
--    y después se registró). Nunca se unen solos: un teléfono no prueba quién es la persona.

alter table orders add column if not exists contact_name text;
alter table orders add column if not exists contact_phone text;
alter table orders add column if not exists contact_city text;

-- Igual que 0002, salvo el upsert de invitados y los contact_*.
create or replace function place_order(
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
      -- Same phone = same guest, but what a guest types never overwrites what is saved: anyone can type
      -- any number. What was typed stays on the order (contact_*).
      on conflict (phone) where auth_user_id is null do update
        set city = coalesce(customers.city, excluded.city),
            email = coalesce(customers.email, excluded.email)
      returning id into v_customer_id;
    end if;
  end if;

  select sum(x.qty * case when v_price_type = 'mayorista' then p.price_wholesale else p.price_retail end)::int
    into v_subtotal
  from unnest(v_ids, v_qtys) as x(id, qty)
  join variants v on v.id = x.id
  join products p on p.id = v.product_id;

  insert into orders (origin, status, customer_id, price_type, delivery_method, payment_method, notes, subtotal,
                      contact_name, contact_phone, contact_city)
  values (
    p_origin,
    case when p_origin = 'web' then 'nuevo' else 'entregado' end,
    v_customer_id,
    v_price_type,
    p_delivery_method,
    p_payment_method,
    nullif(btrim(p_notes), ''),
    v_subtotal,
    case when p_customer is not null and not p_customer ? 'id' then btrim(p_customer ->> 'name') end,
    case when p_customer is not null and not p_customer ? 'id' then v_phone end,
    case when p_customer is not null and not p_customer ? 'id' then nullif(btrim(p_customer ->> 'city'), '') end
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

-- Pasa pedidos y pagos de p_from a p_into y borra p_from. Si p_from tiene cuenta, la cuenta y sus datos
-- (nombre, teléfono, localidad, email) quedan en p_into. Mayorista y notas se conservan de los dos.
create or replace function merge_customers(p_from uuid, p_into uuid, p_user_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_from customers%rowtype;
  v_into customers%rowtype;
begin
  if p_user_id is null or not exists (select 1 from admins where user_id = p_user_id and active and role = 'duena') then
    raise exception 'USUARIO_INVALIDO';
  end if;
  if p_from is null or p_into is null or p_from = p_into then
    raise exception 'MISMO_CLIENTE';
  end if;

  -- Fixed lock order so two merges of the same pair can't deadlock.
  perform 1 from customers where id in (p_from, p_into) order by id for update;
  select * into v_from from customers where id = p_from;
  if not found then
    raise exception 'CLIENTE_INEXISTENTE';
  end if;
  select * into v_into from customers where id = p_into;
  if not found then
    raise exception 'CLIENTE_INEXISTENTE';
  end if;
  if v_from.auth_user_id is not null and v_into.auth_user_id is not null then
    raise exception 'AMBOS_CON_CUENTA';
  end if;

  update orders set customer_id = p_into where customer_id = p_from;
  update payments set customer_id = p_into where customer_id = p_from;
  -- Frees the unique auth_user_id / guest phone before p_into takes them.
  delete from customers where id = p_from;

  update customers set
    auth_user_id = coalesce(v_into.auth_user_id, v_from.auth_user_id),
    name = case when v_from.auth_user_id is not null then v_from.name else v_into.name end,
    phone = case when v_from.auth_user_id is not null then v_from.phone else v_into.phone end,
    city = case when v_from.auth_user_id is not null then coalesce(v_from.city, v_into.city) else coalesce(v_into.city, v_from.city) end,
    email = case when v_from.auth_user_id is not null then coalesce(v_from.email, v_into.email) else coalesce(v_into.email, v_from.email) end,
    type = case when 'mayorista' in (v_from.type, v_into.type) then 'mayorista' else 'minorista' end,
    notes = nullif(concat_ws(E'\n', nullif(btrim(v_into.notes), ''), nullif(btrim(v_from.notes), '')), ''),
    created_at = least(v_from.created_at, v_into.created_at)
  where id = p_into;
end;
$$;

revoke execute on function merge_customers(uuid, uuid, uuid) from public, anon, authenticated;
grant execute on function merge_customers(uuid, uuid, uuid) to service_role;
