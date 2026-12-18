-- Proveedores y compras: cada ingreso de mercadería queda con proveedor, costo y quién lo cargó,
-- suma stock con motivo 'compra' y deja el costo del producto en el de la última compra.
-- Solo el servidor (service_role) las lee: tienen costos.

create table suppliers (
  id uuid primary key default gen_random_uuid(),
  name text not null check (btrim(name) <> ''),
  phone text,
  notes text,
  created_at timestamptz not null default now()
);
create unique index suppliers_name on suppliers (lower(btrim(name)));

create table purchases (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references suppliers,
  user_id uuid references admins (user_id) on delete set null,
  note text,
  total int not null,
  created_at timestamptz not null default now()
);
create index purchases_supplier on purchases (supplier_id, created_at desc);

create table purchase_items (
  id uuid primary key default gen_random_uuid(),
  purchase_id uuid not null references purchases on delete cascade,
  variant_id uuid references variants on delete set null,
  product_name text not null,
  color text not null,
  size text not null,
  quantity int not null check (quantity > 0),
  unit_cost int not null check (unit_cost >= 0)
);
create index purchase_items_purchase on purchase_items (purchase_id);

alter table suppliers enable row level security;
alter table purchases enable row level security;
alter table purchase_items enable row level security;
grant all on suppliers, purchases, purchase_items to service_role;

alter table stock_movements add column if not exists purchase_id uuid references purchases;
alter table stock_movements drop constraint if exists stock_movements_reason_check;
alter table stock_movements add constraint stock_movements_reason_check
  check (reason in ('pedido', 'venta_local', 'cancelacion', 'ajuste', 'compra'));

-- p_items: [{ "variant_id": uuid, "quantity": int, "unit_cost": int }, ...]. Todo o nada.
create or replace function register_purchase(p_supplier_id uuid, p_items jsonb, p_note text, p_user_id uuid) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
begin
  if p_user_id is null or not exists (select 1 from admins where user_id = p_user_id and active) then
    raise exception 'USUARIO_INVALIDO';
  end if;
  if not exists (select 1 from suppliers where id = p_supplier_id) then
    raise exception 'PROVEEDOR_INEXISTENTE';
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

  insert into purchases (supplier_id, user_id, note, total)
  values (p_supplier_id, p_user_id, nullif(btrim(p_note), ''), (select sum(qty * cost) from _items))
  returning id into v_id;

  insert into purchase_items (purchase_id, variant_id, product_name, color, size, quantity, unit_cost)
  select v_id, v.id, p.name, v.color, v.size, i.qty, i.cost
  from _items i join variants v on v.id = i.variant_id join products p on p.id = v.product_id
  order by i.ord;

  -- Agrupado: un UPDATE ... FROM con la misma variante dos veces la sumaría una sola vez.
  update variants v set stock = v.stock + s.qty
  from (select variant_id, sum(qty) as qty from _items group by variant_id) s
  where v.id = s.variant_id;

  insert into stock_movements (variant_id, delta, reason, purchase_id, user_id)
  select variant_id, qty, 'compra', v_id, p_user_id from _items order by ord;

  -- Costo = el de esta compra; si trae talles del mismo modelo a distinto costo, queda el mayor.
  update products p set cost = c.cost
  from (select v.product_id, max(i.cost) as cost from _items i join variants v on v.id = i.variant_id group by v.product_id) c
  where p.id = c.product_id;

  return v_id;
end;
$$;

revoke execute on function register_purchase(uuid, jsonb, text, uuid) from public, anon, authenticated;
grant execute on function register_purchase(uuid, jsonb, text, uuid) to service_role;
