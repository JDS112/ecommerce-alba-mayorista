-- RLS: el navegador solo lee el catálogo y los datos propios. Toda escritura pasa por
-- server actions con service_role (que saltea RLS) o por las funciones de 0002.

alter table categories enable row level security;
alter table products enable row level security;
alter table variants enable row level security;
alter table customers enable row level security;
alter table orders enable row level security;
alter table order_items enable row level security;
alter table stock_movements enable row level security;
alter table admins enable row level security;
alter table settings enable row level security;

create policy "catalogo publico" on categories for select to anon, authenticated using (true);
create policy "settings publico" on settings for select to anon, authenticated using (true);
create policy "productos activos" on products for select to anon, authenticated using (active);
create policy "variantes de productos activos" on variants for select to anon, authenticated
  using (exists (select 1 from products p where p.id = product_id and p.active));

create policy "cliente propio lee" on customers for select to authenticated
  using (auth_user_id = auth.uid());
create policy "cliente propio edita" on customers for update to authenticated
  using (auth_user_id = auth.uid()) with check (auth_user_id = auth.uid());
revoke update on customers from anon, authenticated;
grant update (name, phone, city) on customers to authenticated;

create policy "pedidos propios" on orders for select to authenticated
  using (customer_id in (select id from customers where auth_user_id = auth.uid()));
create policy "items de pedidos propios" on order_items for select to authenticated
  using (order_id in (
    select o.id from orders o join customers c on c.id = o.customer_id where c.auth_user_id = auth.uid()
  ));

-- Fotos de productos: lectura pública por URL; la subida la hace el servidor con service_role.
insert into storage.buckets (id, name, public) values ('products', 'products', true)
  on conflict (id) do nothing;
