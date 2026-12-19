-- Rendimiento de RLS (linter de Supabase 0003_auth_rls_initplan): `(select auth.uid())` se evalúa una vez
-- por consulta en lugar de una vez por fila. Las reglas no cambian: cada cliente sigue viendo y editando solo lo suyo.

alter policy "cliente propio lee" on customers
  using (auth_user_id = (select auth.uid()));

alter policy "cliente propio edita" on customers
  using (auth_user_id = (select auth.uid()))
  with check (auth_user_id = (select auth.uid()));

alter policy "pedidos propios" on orders
  using (customer_id in (select id from customers where auth_user_id = (select auth.uid())));

alter policy "items de pedidos propios" on order_items
  using (order_id in (
    select o.id from orders o join customers c on c.id = o.customer_id where c.auth_user_id = (select auth.uid())
  ));
