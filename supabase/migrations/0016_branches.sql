-- Sucursales con stock propio.
--
-- branch_stock: prendas físicas por sucursal, color y talle.
-- variants.stock: lo disponible para vender = suma de las sucursales − lo reservado por pedidos web
-- que todavía no tienen sucursal asignada. La tienda sigue leyendo solo variants.stock.
-- order_items.branch_id: de qué sucursal salió cada línea; null = reservada, falta asignar (pedido web).
-- Todo el stock y el historial de antes pasa a la sucursal "Principal".

create table branches (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  active boolean not null default true,
  sort int not null default 0,
  created_at timestamptz not null default now()
);
create unique index branches_name on branches (lower(btrim(name)));

create table branch_stock (
  branch_id uuid not null references branches,
  variant_id uuid not null references variants on delete cascade,
  stock int not null default 0 check (stock >= 0),
  primary key (branch_id, variant_id)
);
create index branch_stock_variant on branch_stock (variant_id);

alter table branches enable row level security;
alter table branch_stock enable row level security;
grant all on branches, branch_stock to service_role;

alter table orders add column if not exists branch_id uuid references branches;
alter table order_items add column if not exists branch_id uuid references branches;
alter table stock_movements add column if not exists branch_id uuid references branches;
alter table purchases add column if not exists branch_id uuid references branches;
create index if not exists orders_branch on orders (branch_id, created_at desc);

alter table stock_movements drop constraint if exists stock_movements_reason_check;
alter table stock_movements add constraint stock_movements_reason_check
  check (reason in ('pedido', 'venta_local', 'cancelacion', 'ajuste', 'compra', 'traspaso', 'asignacion'));

do $$
declare
  v_branch uuid;
begin
  insert into branches (name) values ('Principal') returning id into v_branch;
  insert into branch_stock (branch_id, variant_id, stock) select v_branch, id, stock from variants;
  update order_items set branch_id = v_branch;
  update orders set branch_id = v_branch where origin = 'local';
  update stock_movements set branch_id = v_branch;
  update purchases set branch_id = v_branch;
end;
$$;

-- Suma (o resta) prendas físicas de una sucursal. No toca variants.stock: lo hace quien la llama.
create or replace function branch_add(p_branch_id uuid, p_variant_id uuid, p_delta int) returns int
language plpgsql security definer set search_path = public as $$
declare
  v_stock int;
begin
  if not exists (select 1 from branches where id = p_branch_id and active) then
    raise exception 'SUCURSAL_INVALIDA';
  end if;
  insert into branch_stock (branch_id, variant_id) values (p_branch_id, p_variant_id) on conflict do nothing;
  update branch_stock set stock = stock + p_delta
  where branch_id = p_branch_id and variant_id = p_variant_id and stock + p_delta >= 0
  returning stock into v_stock;
  if not found then
    raise exception 'STOCK_SUCURSAL:%', p_variant_id;
  end if;
  return v_stock;
end;
$$;

-- Ajuste manual en una sucursal: cambia lo físico y lo disponible.
drop function if exists adjust_stock(uuid, int, text, uuid);
create function adjust_stock(p_variant_id uuid, p_delta int, p_note text, p_user_id uuid, p_branch_id uuid) returns int
language plpgsql security definer set search_path = public as $$
declare
  v_stock int;
begin
  if p_user_id is null or not exists (select 1 from admins where user_id = p_user_id and active) then
    raise exception 'USUARIO_INVALIDO';
  end if;
  if not exists (select 1 from variants where id = p_variant_id) then
    raise exception 'VARIANTE_INEXISTENTE';
  end if;

  begin
    v_stock := branch_add(p_branch_id, p_variant_id, p_delta);
  exception when others then
    if sqlerrm like 'STOCK_SUCURSAL%' then
      raise exception 'STOCK_NEGATIVO';
    end if;
    raise;
  end;

  -- Bajar lo físico no puede dejar sin cubrir lo reservado por pedidos web.
  update variants set stock = stock + p_delta where id = p_variant_id and stock + p_delta >= 0;
  if not found then
    raise exception 'STOCK_RESERVADO';
  end if;

  insert into stock_movements (variant_id, delta, reason, note, user_id, branch_id)
  values (p_variant_id, p_delta, 'ajuste', p_note, p_user_id, p_branch_id);

  return v_stock;
end;
$$;

-- Pasar prendas de una sucursal a otra. Lo disponible no cambia.
create or replace function transfer_stock(p_variant_id uuid, p_from uuid, p_to uuid, p_qty int, p_user_id uuid) returns void
language plpgsql security definer set search_path = public as $$
begin
  if p_user_id is null or not exists (select 1 from admins where user_id = p_user_id and active) then
    raise exception 'USUARIO_INVALIDO';
  end if;
  if p_qty is null or p_qty <= 0 or p_from = p_to then
    raise exception 'TRASPASO_INVALIDO';
  end if;
  perform branch_add(p_from, p_variant_id, -p_qty);
  perform branch_add(p_to, p_variant_id, p_qty);
  insert into stock_movements (variant_id, delta, reason, user_id, branch_id)
  values (p_variant_id, -p_qty, 'traspaso', p_user_id, p_from), (p_variant_id, p_qty, 'traspaso', p_user_id, p_to);
end;
$$;

-- Elige de qué sucursal sale cada línea de un pedido web. p_assign: [{ "item_id": uuid, "branch_id": uuid }].
create or replace function assign_order_items(p_order_id uuid, p_assign jsonb, p_user_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_status text;
  r record;
begin
  if p_user_id is null or not exists (select 1 from admins where user_id = p_user_id and active) then
    raise exception 'USUARIO_INVALIDO';
  end if;
  select status into v_status from orders where id = p_order_id for update;
  if not found then
    raise exception 'PEDIDO_INEXISTENTE';
  end if;
  if v_status = 'cancelado' then
    raise exception 'PEDIDO_CANCELADO';
  end if;

  for r in
    select oi.id, oi.variant_id, oi.quantity, (a ->> 'branch_id')::uuid as branch_id
    from jsonb_array_elements(coalesce(p_assign, '[]'::jsonb)) a
    join order_items oi on oi.id = (a ->> 'item_id')::uuid and oi.order_id = p_order_id
    where oi.branch_id is null and oi.variant_id is not null
  loop
    perform branch_add(r.branch_id, r.variant_id, -r.quantity);
    update order_items set branch_id = r.branch_id where id = r.id;
    insert into stock_movements (variant_id, delta, reason, order_id, user_id, branch_id)
    values (r.variant_id, -r.quantity, 'asignacion', p_order_id, p_user_id, r.branch_id);
  end loop;
end;
$$;

-- Cancelar: lo asignado vuelve a su sucursal; lo reservado solo se libera.
create or replace function cancel_order(p_order_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare
  v_status text;
  r record;
begin
  select status into v_status from orders where id = p_order_id for update;
  if not found then
    raise exception 'PEDIDO_INEXISTENTE';
  end if;
  if v_status = 'cancelado' then
    raise exception 'PEDIDO_CANCELADO';
  end if;

  for r in select variant_id, quantity, branch_id from order_items where order_id = p_order_id and variant_id is not null loop
    if r.branch_id is not null then
      -- Una sucursal dada de baja igual recibe lo que se le devuelve.
      insert into branch_stock (branch_id, variant_id) values (r.branch_id, r.variant_id) on conflict do nothing;
      update branch_stock set stock = stock + r.quantity where branch_id = r.branch_id and variant_id = r.variant_id;
    end if;
    update variants set stock = stock + r.quantity where id = r.variant_id;
    insert into stock_movements (variant_id, delta, reason, order_id, branch_id)
    values (r.variant_id, r.quantity, 'cancelacion', p_order_id, r.branch_id);
  end loop;

  update orders set status = 'cancelado' where id = p_order_id;
end;
$$;

-- Venta del local (0014) + sucursal: descuenta de la sucursal del mostrador.
drop function if exists place_local_sale(jsonb, jsonb, text, text, text, text, numeric, uuid);
create function place_local_sale(
  p_items jsonb,
  p_customer jsonb,
  p_notes text,
  p_price_type text,
  p_payment_method text,
  p_discount_kind text,
  p_discount_value numeric,
  p_seller_id uuid,
  p_branch_id uuid
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_res jsonb;
  v_order_id uuid;
  v_customer uuid;
  v_subtotal int;
  v_discount int;
  v_value numeric := coalesce(p_discount_value, 0);
  r record;
begin
  if not exists (select 1 from admins where user_id = p_seller_id and active) then
    raise exception 'VENDEDOR_INVALIDO';
  end if;
  if not exists (select 1 from branches where id = p_branch_id and active) then
    raise exception 'SUCURSAL_INVALIDA';
  end if;
  if p_payment_method is null or p_payment_method not in ('efectivo', 'transferencia') then
    raise exception 'MEDIO_INVALIDO';
  end if;

  v_res := place_order('local', p_items, p_customer, null, p_notes, p_price_type, p_payment_method, null);
  v_order_id := (v_res ->> 'order_id')::uuid;
  v_subtotal := (v_res ->> 'subtotal')::int;

  -- Además de lo disponible (place_order), la sucursal tiene que tener las prendas.
  for r in select variant_id, quantity from order_items where order_id = v_order_id loop
    begin
      perform branch_add(p_branch_id, r.variant_id, -r.quantity);
    exception when others then
      if sqlerrm like 'STOCK_SUCURSAL%' then
        raise exception 'SIN_STOCK:%', r.variant_id;
      end if;
      raise;
    end;
  end loop;
  update order_items set branch_id = p_branch_id where order_id = v_order_id;
  update stock_movements set branch_id = p_branch_id where order_id = v_order_id;

  v_discount := case coalesce(p_discount_kind, 'ninguno')
    when 'ninguno' then 0
    when 'porcentaje' then case when v_value between 0 and 100 then round(v_subtotal * v_value / 100)::int end
    when 'monto' then case when v_value >= 0 and v_value = trunc(v_value) and v_value <= v_subtotal then v_value::int end
  end;
  if v_discount is null then
    raise exception 'DESCUENTO_INVALIDO';
  end if;

  update orders set discount = v_discount, seller_id = p_seller_id, branch_id = p_branch_id
  where id = v_order_id returning customer_id into v_customer;

  if v_subtotal - v_discount > 0 then
    insert into payments (customer_id, order_id, amount, method, user_id)
    values (v_customer, v_order_id, v_subtotal - v_discount, p_payment_method, p_seller_id);
  end if;

  return v_res || jsonb_build_object('discount', v_discount, 'total', v_subtotal - v_discount);
end;
$$;

-- Compra (0013) + sucursal donde entra la mercadería.
drop function if exists register_purchase(uuid, jsonb, text, uuid);
create function register_purchase(p_supplier_id uuid, p_items jsonb, p_note text, p_user_id uuid, p_branch_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  r record;
begin
  if p_user_id is null or not exists (select 1 from admins where user_id = p_user_id and active) then
    raise exception 'USUARIO_INVALIDO';
  end if;
  if not exists (select 1 from suppliers where id = p_supplier_id) then
    raise exception 'PROVEEDOR_INEXISTENTE';
  end if;
  if not exists (select 1 from branches where id = p_branch_id and active) then
    raise exception 'SUCURSAL_INVALIDA';
  end if;

  drop table if exists _items;
  create temp table _items on commit drop as
    select (x ->> 'variant_id')::uuid as variant_id, (x ->> 'quantity')::int as qty, (x ->> 'unit_cost')::int as cost, ord
    from jsonb_array_elements(coalesce(p_items, '[]'::jsonb)) with ordinality as t(x, ord);

  if not exists (select 1 from _items) then
    raise exception 'COMPRA_VACIA';
  end if;
  if exists (select 1 from _items where qty is null or qty <= 0 or cost is null or cost < 0) then
    raise exception 'ITEM_INVALIDO';
  end if;
  if exists (select 1 from _items i where not exists (select 1 from variants v where v.id = i.variant_id)) then
    raise exception 'VARIANTE_INEXISTENTE';
  end if;

  insert into purchases (supplier_id, user_id, note, total, branch_id)
  values (p_supplier_id, p_user_id, nullif(btrim(p_note), ''), (select sum(qty * cost) from _items), p_branch_id)
  returning id into v_id;

  insert into purchase_items (purchase_id, variant_id, product_name, color, size, quantity, unit_cost)
  select v_id, v.id, p.name, v.color, v.size, i.qty, i.cost
  from _items i join variants v on v.id = i.variant_id join products p on p.id = v.product_id
  order by i.ord;

  for r in select variant_id, sum(qty)::int as qty from _items group by variant_id loop
    perform branch_add(p_branch_id, r.variant_id, r.qty);
    update variants set stock = stock + r.qty where id = r.variant_id;
  end loop;

  insert into stock_movements (variant_id, delta, reason, purchase_id, user_id, branch_id)
  select variant_id, qty, 'compra', v_id, p_user_id, p_branch_id from _items order by ord;

  -- Costo = el de esta compra; si trae talles del mismo modelo a distinto costo, queda el mayor.
  update products p set cost = c.cost
  from (select v.product_id, max(i.cost) as cost from _items i join variants v on v.id = i.variant_id group by v.product_id) c
  where p.id = c.product_id;

  return v_id;
end;
$$;

revoke execute on function branch_add(uuid, uuid, int) from public, anon, authenticated;
revoke execute on function adjust_stock(uuid, int, text, uuid, uuid) from public, anon, authenticated;
revoke execute on function transfer_stock(uuid, uuid, uuid, int, uuid) from public, anon, authenticated;
revoke execute on function assign_order_items(uuid, jsonb, uuid) from public, anon, authenticated;
revoke execute on function place_local_sale(jsonb, jsonb, text, text, text, text, numeric, uuid, uuid) from public, anon, authenticated;
revoke execute on function register_purchase(uuid, jsonb, text, uuid, uuid) from public, anon, authenticated;
grant execute on function branch_add(uuid, uuid, int) to service_role;
grant execute on function adjust_stock(uuid, int, text, uuid, uuid) to service_role;
grant execute on function transfer_stock(uuid, uuid, uuid, int, uuid) to service_role;
grant execute on function assign_order_items(uuid, jsonb, uuid) to service_role;
grant execute on function place_local_sale(jsonb, jsonb, text, text, text, text, numeric, uuid, uuid) to service_role;
grant execute on function register_purchase(uuid, jsonb, text, uuid, uuid) to service_role;
