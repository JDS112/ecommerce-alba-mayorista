-- Permisos explícitos por rol. Los proyectos nuevos de Supabase no dan acceso automático a las tablas.
-- RLS (0003) sigue filtrando las filas que cada rol ve.

grant usage on schema public to anon, authenticated, service_role;

-- El servidor (server actions) usa service_role: acceso completo.
grant all on all tables in schema public to service_role;
grant all on all sequences in schema public to service_role;

-- Navegador sin sesión y clientes: solo lectura del catálogo.
grant select on categories, products, variants, settings to anon, authenticated;

-- Clientes registrados: sus propios datos y pedidos (filtrados por RLS).
grant select on customers, orders, order_items to authenticated;
grant update (name, phone, city) on customers to authenticated;
