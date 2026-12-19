# Ecommerce Alba

Tienda online mayorista/minorista con pedidos por WhatsApp, cuentas de cliente opcionales y panel admin (stock, pedidos, clientes, punto de venta).

- Diseño: `docs/superpowers/specs/2026-12-11-ecommerce-alba-design.md`
- Stack: Next.js 16 + Tailwind, Supabase (Postgres, Auth, Storage), Vercel.

## Requisitos

- Node.js 22 o superior (probado con 24).
- Una cuenta gratuita en [supabase.com](https://supabase.com) y otra en [vercel.com](https://vercel.com).

## 1. Crear la base de datos (Supabase)

1. En Supabase, **New project**. Elegí la región São Paulo (`sa-east-1`) y guardá la contraseña de la base.
2. Abrí **SQL Editor** y ejecutá, **en este orden**, el contenido de:
   1. `supabase/migrations/0001_schema.sql`
   2. `supabase/migrations/0002_functions.sql`
   3. `supabase/migrations/0003_security.sql`
   4. `supabase/migrations/0004_grants.sql`
   5. `supabase/migrations/0005_category_image.sql`
   6. `supabase/migrations/0006_discount.sql`
   7. `supabase/migrations/0007_staff.sql`
   8. `supabase/migrations/0008_shifts.sql`
   9. `supabase/migrations/0009_opening_hours.sql`
   10. `supabase/migrations/0010_stock_user.sql`
   11. `supabase/migrations/0011_shift_times.sql`
   12. `supabase/migrations/0012_cost.sql`
   13. `supabase/migrations/0013_purchases.sql`
   14. `supabase/migrations/0014_payments.sql`
   15. `supabase/migrations/0015_customers.sql`
   16. `supabase/migrations/0016_branches.sql`
   17. `supabase/migrations/0017_cancel_voids_local_payment.sql`
   18. `supabase/migrations/0018_no_debt.sql`
   19. `supabase/migrations/0019_rls_initplan.sql`
   20. `supabase/migrations/0020_lock_functions.sql`
   21. (opcional, datos de prueba) `supabase/seed.sql`. Antes de cargar el catálogo real, borrá esos productos desde el panel o con `delete from products;`.

   Con la CLI también funciona: `npx supabase link --project-ref <ref>` y después `npx supabase db push`.
3. En **Project Settings → API** copiá la URL del proyecto, la `anon key` y la `service_role key`.

## 2. Configurar el proyecto local

```bash
npm install
cp .env.example .env.local   # completar con los datos del paso 1.3
npm run dev                  # http://localhost:3000
```

| Variable | Valor |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL del proyecto |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | anon key (pública) |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role key. **Es secreta: nunca la compartas ni la subas a git.** |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` en local y el dominio real en producción |

## 3. Login y primer admin

1. En Supabase, **Authentication → URL Configuration**:
   - **Site URL**: el dominio de la tienda (en local, `http://localhost:3000`).
   - **Redirect URLs**: agregá `<dominio>/auth/callback` y `<dominio>/auth/invitacion` (la segunda es para invitar empleados). `/auth/callback` también recibe el link de "¿Olvidaste tu contraseña?".
2. Registrate en la tienda (`/registro`) con el email del dueño y confirmá el email.
3. En el **SQL Editor** de Supabase, convertí esa cuenta en dueña (acceso total):
   ```sql
   insert into admins select id from auth.users where email = 'TU-EMAIL';
   ```
4. Entrá a `/admin`. Para sumar empleados usá **Empleados** en el panel: les llega una invitación por mail para crear su contraseña. Para que ese mail salga a cualquier dirección, configurá un SMTP propio en **Authentication → Emails** (el de Supabase solo manda a los miembros del equipo del proyecto).

## 4. Primeros pasos en el panel

1. **Configuración**: cargá el número de WhatsApp de la tienda con código de país (ej. `5491123456789`), el mínimo mayorista (12 por defecto) y el nombre de la tienda.
2. **Productos**: creá categorías y productos, subí las fotos y generá las variantes (colores × talles).
3. **Stock**: cargá el stock inicial con "+ Ingreso".

## 5. Publicar en Vercel

1. Subí el repositorio a GitHub (privado).
2. En Vercel, **Add New → Project**, importá el repo y cargá las 4 variables de entorno (con `NEXT_PUBLIC_SITE_URL` = dominio final).
3. Después del deploy, actualizá la **Site URL** y las **Redirect URLs** de Supabase con el dominio de Vercel o el propio.

## Desarrollo

```bash
npm test        # tests de reglas de negocio y SQL (PGlite, no necesita Supabase)
npm run build
```

Las reglas de precio y stock viven en `supabase/migrations/0002_functions.sql` (`place_order`, `cancel_order`, `adjust_stock`). Si cambiás la regla mayorista, actualizá también `src/lib/pricing.ts`, que solo la replica para mostrarla en el carrito.
