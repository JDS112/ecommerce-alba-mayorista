# Ecommerce Alba — Plan de implementación

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tienda online de ropa con catálogo, carrito con regla mayorista, pedidos cerrados por WhatsApp, cuentas de cliente opcionales y panel admin con stock, pedidos, clientes y punto de venta.

**Architecture:** Un solo proyecto Next.js (App Router) sirve la tienda (`src/app/(tienda)`) y el panel (`src/app/admin`). Toda la lógica que toca stock y precios vive en funciones de Postgres (`place_order`, `cancel_order`, `adjust_stock`), que corren en una sola transacción y son la única fuente de verdad. Las lecturas públicas usan la clave anon con RLS. Todas las escrituras pasan por server actions que verifican la sesión y usan el cliente service-role; el navegador nunca escribe directo en la base.

**Tech Stack:** Next.js (última) + TypeScript, Tailwind CSS, Supabase (Postgres, Auth, Storage) vía `@supabase/supabase-js` y `@supabase/ssr`, `zod` para validar formularios, Vitest para tests y `@electric-sql/pglite` para testear el SQL sin Docker.

**Spec:** `docs/superpowers/specs/2026-12-11-ecommerce-alba-design.md`

## Global Constraints

- Interfaz en español (Argentina). Precios en ARS, enteros, sin decimales. Formato vía `Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 })`.
- Mobile-first: cada pantalla de la tienda se verifica con un ancho de 375px.
- Regla mayorista: si `sum(cantidad) >= settings.wholesale_min_qty` (inicial **12**), **todo** el pedido va a precio mayorista; si no, todo va a minorista.
- Estados de pedido: `nuevo`, `confirmado`, `pagado`, `enviado`, `entregado`, `cancelado`. Orígenes: `web`, `local`.
- El stock de un pedido web se descuenta **al crearse el pedido**. Cancelar devuelve el stock. El stock nunca puede quedar negativo.
- El comprador nunca necesita registrarse para pedir.
- El historial de un cliente registrado muestra solo los pedidos hechos con la sesión iniciada.
- El servidor recalcula precios y valida stock; los precios que manda el navegador se ignoran.
- Secretos solo en `.env.local` (en `.gitignore`). `SUPABASE_SERVICE_ROLE_KEY` nunca se importa desde un componente cliente.
- No hay Docker en la máquina: los tests de SQL corren en PGlite y la base real es un proyecto en supabase.com.

## Review Focus

1. **Dos compradores piden la última unidad al mismo tiempo:** el segundo recibe "sin stock" y el stock queda en 0, nunca en -1. → test `second order for last unit fails` (Task 3).
2. **Carrito guardado con datos viejos** (producto desactivado o variante agotada desde que se agregó): el checkout muestra qué prenda falla, no un error genérico, y no se crea el pedido. → tests `rejects inactive product` y `rejects out of stock with variant id` (Task 3), mapeo de errores en el checkout (Task 8).
3. **Cantidades manipuladas** (0, negativas, decimales, 100000): se rechazan antes de tocar el stock. → test `rejects invalid quantities` (Task 3).
4. **Teléfonos escritos de distintas formas** ("11 2345-6789", "+54 9 11 2345 6789"): se normalizan para que el mismo invitado no se duplique. → tests de `normalizePhone` (Task 5) y `guest with same phone reuses customer` (Task 3).
5. **Caracteres especiales en el mensaje de WhatsApp** (`&`, `#`, `ñ`, emojis, saltos de línea): el link abre con el texto intacto. → test `whatsappUrl encodes special characters` (Task 5).

---

## Estructura de archivos

```
supabase/migrations/0001_schema.sql      tablas, índices, settings
supabase/migrations/0002_functions.sql   place_order, cancel_order, adjust_stock, is_admin
supabase/migrations/0003_security.sql    RLS, bucket de fotos
supabase/seed.sql                        categorías y productos de ejemplo
tests/db/harness.ts                      PGlite + stub de auth + migraciones
tests/db/*.test.ts                       tests SQL
tests/lib/*.test.ts                      tests de lib
src/lib/pricing.ts                       priceCart (vista del carrito)
src/lib/phone.ts                         normalizePhone, isValidPhone
src/lib/whatsapp.ts                      buildOrderMessage, whatsappUrl
src/lib/format.ts                        formatARS
src/lib/db-errors.ts                     traduce errores de place_order a texto
src/lib/supabase/server.ts               cliente con cookies (anon + sesión)
src/lib/supabase/browser.ts              cliente navegador (solo auth)
src/lib/supabase/admin.ts                cliente service-role (server-only)
src/lib/auth.ts                          getUser, requireAdmin
src/lib/cart.tsx                         CartProvider + useCart (localStorage)
src/middleware.ts                        refresco de sesión (proxy.ts si Next ≥16)
src/app/(tienda)/...                     tienda pública y cuentas
src/app/admin/...                        panel
```

---

### Task 1: Proyecto base

**Files:**
- Create: proyecto Next.js en la raíz, `.env.example`, `vitest.config.ts`, `.gitignore` (agregar `.env*.local`)

**Interfaces:**
- Produces: `npm run dev`, `npm run build`, `npm test` (vitest run), alias `@/` → `src/`.

- [ ] **Step 1:** `git init`. Correr `npx create-next-app@latest . --ts --tailwind --eslint --app --src-dir --import-alias "@/*" --use-npm` (la carpeta tiene `docs/`; si el CLI se niega, generar en una carpeta temporal y mover).
- [ ] **Step 2:** `npm i @supabase/supabase-js @supabase/ssr zod` y `npm i -D vitest @electric-sql/pglite`. Agregar `"test": "vitest run"` en `package.json`.
- [ ] **Step 3:** Crear `.env.example` con `NEXT_PUBLIC_SUPABASE_URL=`, `NEXT_PUBLIC_SUPABASE_ANON_KEY=`, `SUPABASE_SERVICE_ROLE_KEY=`, `NEXT_PUBLIC_SITE_URL=http://localhost:3000`.
- [ ] **Step 4:** Poner `lang="es"` en `src/app/layout.tsx` y borrar el contenido demo de la página inicial.
- [ ] **Step 5:** Verificar con `npm run build` (debe compilar sin errores) y con `npm test -- --passWithNoTests` (debe salir con código 0).
- [ ] **Step 6:** Commit `chore: proyecto base Next.js + Tailwind + Vitest` (incluye `docs/`).

---

### Task 2: Esquema de base de datos y harness de tests

**Files:**
- Create: `supabase/migrations/0001_schema.sql`, `tests/db/harness.ts`, `tests/db/schema.test.ts`

**Interfaces:**
- Produces: `createDb(): Promise<PGlite>` en `tests/db/harness.ts`. Crea el schema `auth` falso (tabla `auth.users(id uuid primary key, email text)`; `auth.uid()` devuelve `nullif(current_setting('request.jwt.claim.sub', true), '')::uuid`), los roles `anon`, `authenticated` y `service_role`, y un schema `storage` mínimo (`storage.buckets(id text primary key, name text, public boolean)`, `storage.objects(id uuid default gen_random_uuid(), bucket_id text, name text)`). Después aplica en orden todos los `.sql` de `supabase/migrations/`.
- Produces: `asUser(db, userId | null, fn)`: corre `fn` con `set local role authenticated` (o `anon` si es null) y la claim `sub`, dentro de una transacción.

Esquema (los nombres y las restricciones son las decisiones de este paso):

```sql
create table categories (id uuid primary key default gen_random_uuid(), name text not null, slug text not null unique, sort int not null default 0);
create table products (
  id uuid primary key default gen_random_uuid(), name text not null, slug text not null unique,
  description text not null default '', category_id uuid references categories on delete set null,
  price_retail int not null check (price_retail > 0), price_wholesale int not null check (price_wholesale > 0),
  images text[] not null default '{}', featured boolean not null default false, active boolean not null default true,
  created_at timestamptz not null default now());
create table variants (
  id uuid primary key default gen_random_uuid(), product_id uuid not null references products on delete cascade,
  color text not null, size text not null, sku text unique, stock int not null default 0 check (stock >= 0),
  unique (product_id, color, size));
create table customers (
  id uuid primary key default gen_random_uuid(), auth_user_id uuid unique references auth.users on delete set null,
  name text not null, phone text not null, email text, city text,
  type text not null default 'minorista' check (type in ('minorista','mayorista')), notes text,
  created_at timestamptz not null default now());
create unique index customers_guest_phone on customers (phone) where auth_user_id is null;
create sequence order_number_seq start 1001;
create table orders (
  id uuid primary key default gen_random_uuid(), number int not null unique default nextval('order_number_seq'),
  origin text not null check (origin in ('web','local')),
  status text not null check (status in ('nuevo','confirmado','pagado','enviado','entregado','cancelado')),
  customer_id uuid references customers, price_type text not null check (price_type in ('minorista','mayorista')),
  delivery_method text check (delivery_method in ('retiro','envio')), shipping_cost int not null default 0 check (shipping_cost >= 0),
  payment_method text check (payment_method in ('efectivo','transferencia','tarjeta','otro')),
  notes text, subtotal int not null, created_at timestamptz not null default now());
create table order_items (
  id uuid primary key default gen_random_uuid(), order_id uuid not null references orders on delete cascade,
  variant_id uuid references variants on delete set null, product_name text not null, color text not null, size text not null,
  quantity int not null check (quantity > 0), unit_price int not null);
create table stock_movements (
  id uuid primary key default gen_random_uuid(), variant_id uuid not null references variants on delete cascade,
  delta int not null, reason text not null check (reason in ('pedido','venta_local','cancelacion','ajuste')),
  order_id uuid references orders, note text, created_at timestamptz not null default now());
create table admins (user_id uuid primary key references auth.users on delete cascade);
create table settings (id int primary key default 1 check (id = 1), wholesale_min_qty int not null default 12 check (wholesale_min_qty > 0),
  whatsapp_number text not null default '', store_name text not null default 'Alba', low_stock_threshold int not null default 3);
insert into settings default values;
```

El total del pedido es `subtotal + shipping_cost` y se calcula al mostrarlo; no se guarda.

- [ ] **Step 1:** Escribir `tests/db/schema.test.ts` con: `settings has one row with wholesale_min_qty 12`; `variant stock cannot go negative` (un `update variants set stock = -1` debe lanzar error); `duplicate color+size on same product fails`; `two guests cannot share a phone but a registered customer can reuse it`.
- [ ] **Step 2:** Correr `npm test tests/db/schema.test.ts`. Debe fallar porque `createDb`/la migración no existe.
- [ ] **Step 3:** Escribir `harness.ts` y `0001_schema.sql`.
- [ ] **Step 4:** Correr `npm test tests/db/schema.test.ts`. Debe pasar (PASS).
- [ ] **Step 5:** Commit `feat(db): esquema y harness PGlite`.

---

### Task 3: Funciones de stock y pedidos

**Files:**
- Create: `supabase/migrations/0002_functions.sql`, `tests/db/orders.test.ts`

**Interfaces:**
- Consumes: el esquema y `createDb`/`asUser` de la Task 2.
- Produces (todas `security definer`, con `set search_path = public`; `execute` revocado a `public`/`anon`/`authenticated` y otorgado solo a `service_role`, salvo `is_admin`):
  - `is_admin() returns boolean`: `exists(select 1 from admins where user_id = auth.uid())`. Se otorga a `authenticated`.
  - `place_order(p_origin text, p_items jsonb, p_customer jsonb, p_delivery_method text, p_notes text, p_price_type text, p_payment_method text, p_auth_user_id uuid) returns jsonb`, que devuelve `{"order_id": uuid, "number": int, "price_type": text, "subtotal": int}`.
    - `p_items`: `[{"variant_id": uuid, "quantity": int}]`.
    - `p_customer`: `{"name","phone","city","email"}`, o `null` (solo se permite si el origen es `local`).
  - `cancel_order(p_order_id uuid) returns void`.
  - `adjust_stock(p_variant_id uuid, p_delta int, p_note text) returns int` (devuelve el stock nuevo).
- Errores, como `raise exception` con este texto exacto al inicio (la Task 5 los traduce): `CARRITO_VACIO`, `CANTIDAD_INVALIDA`, `CLIENTE_REQUERIDO`, `PRODUCTO_INACTIVO:<variant_id>`, `SIN_STOCK:<variant_id>`, `PEDIDO_CANCELADO`, `STOCK_NEGATIVO`.

Algoritmo de `place_order` (no lo determina la firma):
1. Validar: `p_items` no vacío; cada `quantity` es un entero entre 1 y 999 (si no, `CANTIDAD_INVALIDA`); sumar las cantidades de un mismo `variant_id`.
2. Recorrer las variantes **ordenadas por id** (evita deadlocks): hacer `update variants set stock = stock - q where id = v and stock >= q returning ...` haciendo join con `products` para comprobar `active`. Si el producto no está activo → `PRODUCTO_INACTIVO:v`. Si no se actualizó ninguna fila → `SIN_STOCK:v`. La excepción revierte todo.
3. Precio: si el origen es `web`, `mayorista` cuando `sum(q) >= settings.wholesale_min_qty`, si no `minorista`. Si es `local`, usar `p_price_type` (obligatorio).
4. Cliente: si `p_customer->>'id'` viene informado (uso del POS), usar ese cliente tal cual. Si no, y `p_auth_user_id` no es null, hacer upsert por `auth_user_id`. Si no, y hay `p_customer`, hacer upsert del invitado por `phone` (normalizado a dígitos con `regexp_replace(phone, '\D', '', 'g')`) entre los clientes con `auth_user_id is null`. Si es `web` y no hay cliente → `CLIENTE_REQUERIDO`.
5. Insertar el pedido con estado `nuevo` (web) o `entregado` (local) y los `order_items` con copia del nombre, color, talle y precio unitario. Insertar `stock_movements` con delta negativo y razón `pedido`/`venta_local`.

`cancel_order`: bloquear el pedido (`for update`). Si ya está cancelado → `PEDIDO_CANCELADO`. Devolver el stock de cada ítem cuya variante todavía exista, registrar el movimiento con razón `cancelacion` y poner el estado `cancelado`.
`adjust_stock`: si el stock resultante es menor que 0 → `STOCK_NEGATIVO`. Registrar el movimiento con razón `ajuste`.

- [ ] **Step 1:** Escribir `tests/db/orders.test.ts`. Datos: un producto con minorista 10000 y mayorista 7000, y una variante con stock 20. Casos:
  - `web order under minimum uses retail`: 11 unidades → `price_type` `minorista`, `subtotal` 110000, stock 9.
  - `web order at minimum uses wholesale`: 12 unidades repartidas en 2 variantes → `mayorista`, subtotal 84000.
  - `rejects out of stock with variant id`: el mensaje contiene `SIN_STOCK:<id>`, y el stock y la cantidad de pedidos quedan igual (rollback).
  - `second order for last unit fails`: stock 1; el primer pedido funciona, el segundo da `SIN_STOCK` y el stock queda en 0.
  - `rejects inactive product`: da `PRODUCTO_INACTIVO`.
  - `rejects invalid quantities`: 0, -1, 1.5 y 1000 dan `CANTIDAD_INVALIDA`; la lista vacía da `CARRITO_VACIO`.
  - `web order requires customer`: da `CLIENTE_REQUERIDO`.
  - `guest with same phone reuses customer`: con `"11 2345-6789"` y luego `"1123456789"` hay 1 solo cliente.
  - `registered user order links to auth user`: el pedido tiene `customer_id` del cliente con ese `auth_user_id`.
  - `local sale uses given price type and is delivered`.
  - `local sale with existing customer id links it`: `p_customer = {"id": <id>}` no crea un cliente nuevo.
  - `cancel restores stock and cannot repeat`.
  - `adjust_stock rejects negative result`.
  - `anon cannot execute place_order`: con `asUser(db, null, ...)` la llamada lanza `permission denied`.
- [ ] **Step 2:** Correr `npm test tests/db/orders.test.ts`. Debe fallar (FAIL).
- [ ] **Step 3:** Implementar `0002_functions.sql`.
- [ ] **Step 4:** Correr `npm test`. Debe pasar todo (PASS).
- [ ] **Step 5:** Commit `feat(db): place_order, cancel_order, adjust_stock`.

---

### Task 4: Seguridad (RLS), bucket de fotos y datos de ejemplo

**Files:**
- Create: `supabase/migrations/0003_security.sql`, `supabase/seed.sql`, `tests/db/rls.test.ts`

**Interfaces:**
- Produces: bucket público `products`. Políticas:
  - `categories` y `settings`: lectura para `anon` y `authenticated`.
  - `products`: lectura si `active`.
  - `variants`: lectura si su producto está activo.
  - `customers`: lectura y actualización de la fila propia (`auth_user_id = auth.uid()`). Las columnas actualizables son `name`, `phone` y `city` (con `grant update (name, phone, city)`).
  - `orders` y `order_items`: lectura si el pedido pertenece al cliente de `auth.uid()`.
  - `admins` y `stock_movements`: sin políticas (solo service-role).
  - RLS activado en **todas** las tablas.

- [ ] **Step 1:** Escribir `tests/db/rls.test.ts`: `anon sees only active products`; `anon cannot read orders or customers`; `user reads only own orders`; `user cannot update own customer type`; `anon cannot insert orders`.
- [ ] **Step 2:** Correr el test. Debe fallar.
- [ ] **Step 3:** Escribir `0003_security.sql` y `seed.sql`: 3 categorías (Remeras, Pantalones, Buzos), 6 productos con 2 colores × talles S/M/L/XL, stock entre 0 y 15 (al menos una variante en 0), y fotos de placeholder (`https://placehold.co/800x1000`).
- [ ] **Step 4:** Correr `npm test`. Debe pasar.
- [ ] **Step 5:** Commit `feat(db): RLS, storage y seed`.

---

### Task 5: Utilidades de precio, teléfono, WhatsApp y errores

**Files:**
- Create: `src/lib/pricing.ts`, `src/lib/phone.ts`, `src/lib/whatsapp.ts`, `src/lib/format.ts`, `src/lib/db-errors.ts`, `tests/lib/*.test.ts`

**Interfaces:**
- `type PriceType = 'minorista' | 'mayorista'`
- `interface CartLine { variantId: string; productId: string; productName: string; slug: string; image: string | null; color: string; size: string; quantity: number; priceRetail: number; priceWholesale: number }`
- `priceCart(lines: CartLine[], wholesaleMinQty: number): { priceType: PriceType; totalQty: number; missingForWholesale: number; subtotal: number; lines: Array<CartLine & { unitPrice: number; lineTotal: number }> }`: solo para mostrar. Replica la regla de `place_order`.
- `normalizePhone(raw: string): string` (solo dígitos) e `isValidPhone(raw: string): boolean` (de 8 a 15 dígitos).
- `formatARS(n: number): string`
- `buildOrderMessage(o: { number: number; customerName: string; priceType: PriceType; items: { productName: string; color: string; size: string; quantity: number; unitPrice: number }[]; subtotal: number; deliveryMethod: 'retiro' | 'envio'; notes?: string | null }): string`. Formato fijo:
  ```
  Hola! Soy {customerName}. Hice el pedido #{number} en la web:
  • {quantity} x {productName} ({color}, {size}) – {formatARS(unitPrice)}
  Precio {priceType}. Subtotal: {formatARS(subtotal)}
  Entrega: {Retiro en el local | Envío}
  Notas: {notes}            ← solo si hay notas
  ```
- `whatsappUrl(storeNumber: string, text: string): string` → `https://wa.me/${normalizePhone(storeNumber)}?text=${encodeURIComponent(text)}`
- `orderErrorMessage(err: { message: string }, names: Record<string, string>): string`: convierte `SIN_STOCK:<id>` en `"Sin stock suficiente: {names[id]}"`, `PRODUCTO_INACTIVO:<id>` en `"Ya no está disponible: {names[id]}"`, y `CANTIDAD_INVALIDA`/`CARRITO_VACIO` en `"Revisá las cantidades del carrito"`. Cualquier otro error da `"No pudimos registrar el pedido. Probá de nuevo."`.

- [ ] **Step 1:** Tests:
  - `priceCart`: 11 unidades → minorista, `missingForWholesale` 1; 12 unidades → mayorista y faltan 0; carrito vacío → subtotal 0.
  - `normalizePhone("+54 9 11 2345-6789") === "5491123456789"`; `isValidPhone("123") === false`.
  - `formatARS(84000)` contiene `84.000`.
  - `whatsappUrl encodes special characters`: un texto con `& # ñ 👕 \n`, decodificado de vuelta, queda igual.
  - `buildOrderMessage` incluye `#1001` y la línea de notas solo cuando hay notas.
  - `orderErrorMessage` cubre los cuatro casos.
- [ ] **Step 2:** Correr. Debe fallar.
- [ ] **Step 3:** Implementar.
- [ ] **Step 4:** Correr `npm test`. Debe pasar.
- [ ] **Step 5:** Commit `feat(lib): precios, teléfono, whatsapp y errores`.

---

### Task 6: Conexión a Supabase y autenticación

**Prerrequisito del dueño:** crear un proyecto gratuito en supabase.com, completar `.env.local` y aplicar las migraciones y el seed (`npx supabase link` + `npx supabase db push`, o pegarlos en el SQL Editor). Si el proyecto todavía no existe, frenar acá y pedirlo.

**Files:**
- Create: `src/lib/supabase/server.ts`, `src/lib/supabase/browser.ts`, `src/lib/supabase/admin.ts`, `src/lib/auth.ts`, `src/middleware.ts` (o `src/proxy.ts` según la versión de Next)
- Modify: `next.config.ts` (`images.remotePatterns` para el host de Supabase y `placehold.co`)

**Interfaces:**
- `createServerSupabase(): Promise<SupabaseClient>`: `@supabase/ssr` con cookies; usa la clave anon con la sesión del usuario.
- `createBrowserSupabase(): SupabaseClient`
- `supabaseAdmin(): SupabaseClient`: service-role. El archivo empieza con `import 'server-only'`.
- `getUser(): Promise<User | null>`
- `requireAdmin(): Promise<User>`: si no hay sesión, redirige a `/ingresar?next=/admin`. Si hay sesión pero `is_admin()` da false, llama a `notFound()`. **Toda** server action del panel la llama en su primera línea.

- [ ] **Step 1:** Implementar los archivos.
- [ ] **Step 2:** Verificar con `npm run build` (debe compilar). Con `npm run dev`, abrir `/` y comprobar que no haya errores en la consola del servidor.
- [ ] **Step 3:** Commit `feat: clientes Supabase y auth`.

---

### Task 7: Tienda — layout, inicio, catálogo y producto

**Files:**
- Create: `src/lib/cart.tsx`, `src/app/(tienda)/layout.tsx`, `src/app/(tienda)/page.tsx`, `src/app/(tienda)/catalogo/page.tsx`, `src/app/(tienda)/producto/[slug]/page.tsx`, `src/components/ProductCard.tsx`, `src/components/VariantPicker.tsx`

**Interfaces:**
- `CartProvider` y `useCart(): { lines: CartLine[]; add(line: CartLine): void; setQty(variantId: string, qty: number): void; remove(variantId: string): void; clear(): void; count: number }`. Persiste en `localStorage` con la clave `alba-cart-v1`. Si `add` recibe una variante que ya está en el carrito, suma la cantidad.
- El header muestra el nombre de la tienda, un link al catálogo, el ícono del carrito con su contador y "Ingresar" o "Mi cuenta".

Comportamiento:
- **Inicio:** categorías y productos con `featured`.
- **Catálogo:** `?categoria=<slug>&q=<texto>` (búsqueda con `ilike` sobre el nombre). Grilla de 2 columnas en mobile.
- **Tarjeta de producto:** foto, nombre, "Minorista $X" y "Mayorista $Y", y la etiqueta "Agotado" si ninguna variante tiene stock.
- **Producto:** galería, descripción, los dos precios y el texto "Precio mayorista comprando {min}+ prendas (podés combinar productos)". Selector de color, después de talle; los talles sin stock aparecen deshabilitados con "sin stock". La cantidad va de 1 al stock disponible. Botón "Agregar al carrito".

- [ ] **Step 1:** Implementar.
- [ ] **Step 2:** Verificar con `npm run build` y luego manualmente en `npm run dev` a 375px: con el seed, filtrar por categoría, buscar, ver que la variante con stock 0 esté deshabilitada, y agregar 2 variantes (el contador muestra la suma).
- [ ] **Step 3:** Commit `feat(tienda): catálogo y producto`.

---

### Task 8: Carrito, checkout y pedido enviado

**Files:**
- Create: `src/app/(tienda)/carrito/page.tsx`, `src/app/(tienda)/checkout/page.tsx`, `src/app/(tienda)/checkout/actions.ts`, `src/app/(tienda)/pedido-enviado/[id]/page.tsx`

**Interfaces:**
- Consumes: `priceCart`, `place_order`, `orderErrorMessage`, `buildOrderMessage`, `whatsappUrl`, `getUser`, `supabaseAdmin`.
- `placeOrderAction(input: { items: { variantId: string; quantity: number }[]; name: string; phone: string; city: string; deliveryMethod: 'retiro' | 'envio'; notes?: string }): Promise<{ ok: true; orderId: string } | { ok: false; error: string }>`. Valida con zod (`name` 2–80 caracteres, `isValidPhone`, `city` 2–80, `notes` ≤ 500). Llama a `place_order` con origen `web` y `p_auth_user_id = getUser()?.id ?? null`.

Comportamiento:
- **Carrito:** líneas con cantidad editable, subtotal según `priceCart` y el aviso "Te faltan N prendas para precio mayorista" (o "¡Precio mayorista aplicado!"). Botón "Finalizar pedido".
- **Checkout:** formulario. Si hay sesión, se precarga desde el `customers` propio. Si hay error, se muestra el texto de `orderErrorMessage` **y el carrito no se vacía**. Si sale bien, se vacía el carrito y se navega a `/pedido-enviado/{orderId}`.
- **Pedido enviado:** carga el pedido por id (uuid, no adivinable) con `supabaseAdmin`. Muestra "Pedido #N registrado" y el botón grande "Enviar pedido por WhatsApp" con `whatsappUrl(settings.whatsapp_number, buildOrderMessage(...))`. Al montarse intenta una vez `location.href = url`; el botón queda como alternativa.

- [ ] **Step 1:** Implementar.
- [ ] **Step 2:** Verificar manualmente:
  - (a) Un pedido de 11 prendas a precio minorista y uno de 12 a mayorista, con el total igual al de la base.
  - (b) Con 2 pestañas compitiendo por la última unidad, la segunda ve "Sin stock suficiente: <prenda>" y conserva su carrito.
  - (c) El link de WhatsApp abre con el mensaje correcto.
  - (d) El stock bajó en Supabase.
- [ ] **Step 3:** Commit `feat(tienda): carrito, checkout por WhatsApp`.

---

### Task 9: Cuentas de cliente

**Files:**
- Create: `src/app/(tienda)/ingresar/page.tsx`, `src/app/(tienda)/registro/page.tsx`, `src/app/(tienda)/cuenta/page.tsx`, `src/app/(tienda)/cuenta/actions.ts`, `src/app/auth/callback/route.ts`

**Interfaces:**
- `registerAction({ name, phone, city, email, password })`: hace `signUp` y crea el `customers` con `auth_user_id` (vía `supabaseAdmin`). La contraseña tiene un mínimo de 8 caracteres.
- `updateProfileAction({ name, phone, city })`: actualiza solo la fila propia, con el cliente de sesión (RLS).
- `signOutAction()`.
- `/ingresar?next=` redirige a `next` después del login. Lo usa también el admin.

Comportamiento: `/cuenta` exige sesión y muestra los datos editables y la lista de pedidos (número, fecha, estado, total) con detalle desplegable. Lee los pedidos con el cliente de sesión, así que RLS limita la lista a los propios. El registro también aparece como link opcional en el checkout: "¿Querés guardar tu historial? Creá una cuenta".

- [ ] **Step 1:** Implementar.
- [ ] **Step 2:** Verificar manualmente:
  - Registrarse, comprar con la sesión iniciada y ver el pedido en `/cuenta`.
  - Comprar como invitado con el mismo teléfono y comprobar que ese pedido **no** aparece en `/cuenta`.
  - Comprar sin sesión sigue funcionando.
- [ ] **Step 3:** Commit `feat(tienda): cuentas de cliente`.

---

### Task 10: Panel — layout, resumen y configuración

**Files:**
- Create: `src/app/admin/layout.tsx`, `src/app/admin/page.tsx`, `src/app/admin/configuracion/page.tsx`, `src/app/admin/configuracion/actions.ts`

**Interfaces:**
- El layout llama a `requireAdmin()`. Tiene navegación lateral en desktop y menú en mobile: Resumen, Pedidos, Punto de venta, Productos, Stock, Clientes, Configuración.
- `updateSettingsAction({ wholesaleMinQty: int ≥ 1, whatsappNumber: isValidPhone, storeName: 1–60, lowStockThreshold: int ≥ 0 })`.

**Resumen:** cantidad de pedidos `nuevo`, ventas del día (suma de `subtotal + shipping_cost` de los pedidos no cancelados de hoy, en hora de Argentina) y variantes con `stock <= low_stock_threshold`.

- [ ] **Step 1:** Implementar.
- [ ] **Step 2:** Verificar manualmente:
  - Un usuario sin fila en `admins` recibe 404 en `/admin`.
  - Después de `insert into admins values ('<uuid>')`, el mismo usuario entra al panel.
  - Cambiar el mínimo a 6 cambia el aviso del carrito.
- [ ] **Step 3:** Commit `feat(admin): layout, resumen, configuración`.

---

### Task 11: Panel — productos

**Files:**
- Create: `src/app/admin/productos/page.tsx`, `src/app/admin/productos/[id]/page.tsx` (`id = 'nuevo'` para crear), `src/app/admin/productos/actions.ts`, `src/components/admin/ProductForm.tsx`

**Interfaces:**
- `saveProductAction(form: FormData)`: crea o actualiza el producto (nombre, slug autogenerado y editable, descripción, categoría, los dos precios enteros > 0, `featured`, `active`).
- `uploadImageAction(productId, file)`: sube a `products/{productId}/{uuid}.{ext}`. Solo acepta jpg/png/webp de hasta 5 MB y agrega la URL pública a `images`.
- `removeImageAction`, `reorderImagesAction`.
- `saveVariantAction({ productId, id?, color, size, sku? })`: crea la variante con stock 0. El stock se carga desde Stock, con `adjust_stock`, para que quede registrado.
- `deleteVariantAction(id)`.
- `saveCategoryAction` y `deleteCategoryAction`, en una sección dentro de la lista de productos.
- Un producto **no se borra**: se desactiva (`active = false`).

- [ ] **Step 1:** Implementar.
- [ ] **Step 2:** Verificar manualmente: crear un producto con 2 fotos y 4 variantes y verlo en la tienda; desactivarlo y comprobar que desaparece; si un carrito lo tenía, el checkout responde "Ya no está disponible: …".
- [ ] **Step 3:** Commit `feat(admin): productos y fotos`.

---

### Task 12: Panel — stock

**Files:**
- Create: `src/app/admin/stock/page.tsx`, `src/app/admin/stock/actions.ts`

**Interfaces:**
- `adjustStockAction({ variantId, delta: int ≠ 0, note: 1–200 })`: llama a `adjust_stock`. Si recibe `STOCK_NEGATIVO`, muestra "El stock no puede quedar negativo".

Comportamiento: tabla de variantes (producto, color, talle, SKU, stock) con búsqueda y filtro "poco stock". Cada fila tiene botones "+ ingreso" y "− ajuste" con un campo de motivo. Al tocar una variante, se ven sus últimos 20 movimientos.

- [ ] **Step 1:** Implementar.
- [ ] **Step 2:** Verificar manualmente: un ingreso de +10 se refleja en la tienda; un ajuste que dejaría el stock negativo se rechaza; el historial muestra pedido, cancelación y ajuste.
- [ ] **Step 3:** Commit `feat(admin): stock`.

---

### Task 13: Panel — pedidos

**Files:**
- Create: `src/app/admin/pedidos/page.tsx`, `src/app/admin/pedidos/[id]/page.tsx`, `src/app/admin/pedidos/actions.ts`

**Interfaces:**
- `setOrderStatusAction({ orderId, status })`: solo permite `nuevo`, `confirmado`, `pagado`, `enviado` y `entregado`. Rechaza si el pedido ya está `cancelado`. Para cancelar se usa `cancelOrderAction`.
- `cancelOrderAction(orderId)`: llama a `cancel_order`. Antes pide confirmación en la UI con un diálogo propio, no `window.confirm`.
- `setShippingCostAction({ orderId, shippingCost: int ≥ 0 })`.

Comportamiento: lista con filtros por estado y origen, ordenada de más nuevo a más viejo. El detalle muestra ítems, cliente, entrega, notas, subtotal, envío y total, el selector de estado y el botón "Escribir al cliente" (`whatsappUrl(customer.phone, "Hola {name}, te escribimos por tu pedido #{n}")`).

- [ ] **Step 1:** Implementar.
- [ ] **Step 2:** Verificar manualmente: recorrer los estados; cancelar devuelve el stock; un pedido cancelado no se puede reabrir; cargar un envío actualiza el total y el cliente registrado lo ve en `/cuenta`.
- [ ] **Step 3:** Commit `feat(admin): pedidos`.

---

### Task 14: Panel — clientes

**Files:**
- Create: `src/app/admin/clientes/page.tsx`, `src/app/admin/clientes/[id]/page.tsx`, `src/app/admin/clientes/actions.ts`

**Interfaces:**
- `updateCustomerAction({ id, type: 'minorista' | 'mayorista', notes })`

Comportamiento: lista con búsqueda por nombre o teléfono, tipo, si tiene cuenta, cantidad de pedidos y total comprado (sin contar cancelados). El detalle muestra los datos, el tipo, las notas y **todos** sus pedidos.

- [ ] **Step 1:** Implementar.
- [ ] **Step 2:** Verificar manualmente: los totales coinciden con los pedidos y cambiar el tipo no altera los precios de la tienda.
- [ ] **Step 3:** Commit `feat(admin): clientes`.

---

### Task 15: Punto de venta

**Files:**
- Create: `src/app/admin/pos/page.tsx`, `src/app/admin/pos/actions.ts`, `src/components/admin/PosTicket.tsx`

**Interfaces:**
- `posSaleAction({ items: { variantId, quantity }[], priceType: PriceType, paymentMethod: 'efectivo' | 'transferencia' | 'tarjeta' | 'otro', customerId?: string, notes?: string }): Promise<{ ok: true; number: number } | { ok: false; error: string }>`. Llama a `place_order` con origen `local`. Si hay `customerId`, pasa `p_customer = { id: customerId }`.
- La búsqueda de variantes es por nombre de producto o SKU y muestra el stock.

Comportamiento: pantalla de 2 columnas en tablet o PC (buscador | ticket). El ticket en curso vive en el estado del componente, no en el carrito de la tienda. Tiene un selector minorista/mayorista que recalcula con `priceCart` y un `wholesaleMinQty` de 0 o infinito según la opción elegida (en ese caso no aplica la regla automática). También el medio de pago, un buscador de cliente opcional y el botón "Cobrar". Si sale bien, muestra "Venta #N registrada" y limpia el ticket.

- [ ] **Step 1:** Implementar.
- [ ] **Step 2:** Verificar manualmente: una venta mayorista de 2 prendas usa el precio mayorista; el stock baja; la venta aparece en Pedidos como `local`/`entregado` y en las ventas del día del resumen; una variante en 0 no se puede vender.
- [ ] **Step 3:** Commit `feat(admin): punto de venta`.

---

### Task 16: Puesta en producción

**Files:**
- Create: `README.md`

- [ ] **Step 1:** Escribir el README con:
  - Requisitos.
  - Cómo crear el proyecto Supabase y aplicar las migraciones.
  - Cómo crear el primer admin: registrarse en `/registro` y después correr `insert into admins select id from auth.users where email = '<email>'` en el SQL Editor.
  - Configurar en Supabase Auth la Site URL y la redirect `/auth/callback`.
  - Deploy en Vercel con las 4 variables de entorno.
  - Cargar el número de WhatsApp en Configuración.
- [ ] **Step 2:** Verificar con `npm test` y `npm run build`: los dos deben pasar.
- [ ] **Step 3:** Commit `docs: README de puesta en producción`.
