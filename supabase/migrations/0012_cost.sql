-- Costo por prenda y su copia en cada venta, para calcular la ganancia.
-- products y order_items se leen desde la tienda: el costo queda fuera de esos permisos.

alter table products add column if not exists cost int check (cost >= 0);
-- Copia del costo al vender: si después cambia el costo, las ventas viejas no cambian. Null = sin costo cargado.
alter table order_items add column if not exists unit_cost int;

revoke select on products from anon, authenticated;
grant select (id, name, slug, description, category_id, price_retail, price_wholesale, images, featured, active, created_at)
  on products to anon, authenticated;

revoke select on order_items from authenticated;
grant select (id, order_id, variant_id, product_name, color, size, quantity, unit_price) on order_items to authenticated;

create or replace function set_order_item_cost() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.unit_cost is null then
    select p.cost into new.unit_cost from variants v join products p on p.id = v.product_id where v.id = new.variant_id;
  end if;
  return new;
end;
$$;

drop trigger if exists order_item_cost on order_items;
create trigger order_item_cost before insert on order_items for each row execute function set_order_item_cost();
