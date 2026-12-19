-- Linter de Supabase (0028/0029): funciones security definer que se podían llamar por /rest/v1/rpc.
-- Las de trigger igual fallan si se llaman sueltas, y el trigger no revisa este permiso al dispararse.
revoke execute on function orders_require_payment() from public, anon, authenticated;
revoke execute on function payments_keep_orders_paid() from public, anon, authenticated;
revoke execute on function set_order_item_cost() from public, anon, authenticated;
-- Ni la app ni ninguna política la usan; queda solo para el servidor.
revoke execute on function is_admin() from public, anon, authenticated;

-- Para que no vuelva a pasar: las funciones nuevas nacen sin permiso para la tienda; cada migración da el que haga falta.
alter default privileges revoke execute on functions from public;
alter default privileges in schema public revoke execute on functions from anon, authenticated;
