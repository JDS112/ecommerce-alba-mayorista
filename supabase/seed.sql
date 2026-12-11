-- Datos de ejemplo para probar la tienda. Borrarlos antes de cargar el catálogo real.
insert into categories (name, slug, sort) values
  ('Remeras', 'remeras', 1), ('Pantalones', 'pantalones', 2), ('Buzos', 'buzos', 3);

insert into products (name, slug, description, category_id, price_retail, price_wholesale, images, featured)
select p.name, p.slug, p.description, c.id, p.retail, p.wholesale,
       array['https://placehold.co/800x1000/png?text=' || replace(p.name, ' ', '+')], p.featured
from (values
  ('Remera Básica', 'remera-basica', 'Remera de algodón peinado, corte recto.', 'remeras', 12000, 8500, true),
  ('Remera Oversize', 'remera-oversize', 'Remera amplia de algodón pesado.', 'remeras', 15000, 10500, true),
  ('Jogger Rústico', 'jogger-rustico', 'Jogger de frisa con puño.', 'pantalones', 22000, 15500, false),
  ('Jean Mom', 'jean-mom', 'Jean tiro alto de corte mom.', 'pantalones', 32000, 23000, true),
  ('Buzo Canguro', 'buzo-canguro', 'Buzo con capucha y bolsillo canguro.', 'buzos', 30000, 21000, false),
  ('Buzo Cuello Redondo', 'buzo-cuello-redondo', 'Buzo de frisa liviana.', 'buzos', 26000, 18500, false)
) as p(name, slug, description, category, retail, wholesale, featured)
join categories c on c.slug = p.category;

-- 2 colores x 4 talles por producto; stock pseudoaleatorio 0..15 (algunas variantes quedan en 0).
insert into variants (product_id, color, size, sku, stock)
select p.id, col.color, sz.size,
       upper(p.slug) || '-' || upper(left(col.color, 3)) || '-' || sz.size,
       (abs(hashtext(p.slug || col.color || sz.size)) % 16)
from products p
cross join (values ('Negro'), ('Blanco')) as col(color)
cross join (values ('S', 1), ('M', 2), ('L', 3), ('XL', 4)) as sz(size, ord);

-- Garantiza al menos una variante sin stock para probar el caso "sin stock".
update variants set stock = 0 where sku = 'REMERA-BASICA-NEG-XL';
