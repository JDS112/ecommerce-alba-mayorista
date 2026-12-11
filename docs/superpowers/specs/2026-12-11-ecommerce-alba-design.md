# Ecommerce Alba — Documento de diseño

Fecha: 2026-12-11
Estado: borrador para aprobación (rev. 2: stock al recibir el pedido, registro opcional de clientes)

## 1. Intención

Alba es una marca de ropa que hoy no tiene tienda online. Necesita una web propia que funcione como:

- **Catálogo** público de productos con sus variantes de color y talle.
- **Canal de pedidos**: el cliente arma el carrito y envía el pedido. El pago y la confirmación se cierran por **WhatsApp**.
- **Sistema de gestión** del negocio: stock, pedidos, clientes y un **punto de venta (POS)** para el local, todo sobre el mismo stock.

Vende a **mayoristas y minoristas**, con dos precios por producto.

## 2. Objetivos

1. Un comprador desde el celular encuentra un producto, elige color, talle y cantidad, y envía el pedido en pocos pasos.
2. El precio mayorista se aplica solo cuando el carrito llega al mínimo de prendas.
3. El admin ve cada pedido nuevo en el panel y lo sigue hasta que se entrega.
4. El stock es único y exacto: la web y el local descuentan de la misma fuente.
5. El admin carga productos, fotos y stock sin ayuda técnica.

## 3. No objetivos (por ahora)

- Pago online (Mercado Pago, tarjetas).
- Cálculo automático de envíos.
- Facturación electrónica (AFIP/ARCA).
- Impresión de tickets en el POS.
- Integración con la API oficial de WhatsApp Business.
- Varios locales o depósitos.

## 4. Anti-objetivos (sería un fracaso aunque funcione)

- Que la web venda prendas que no hay (stock negativo o pedidos sobre stock agotado).
- Que el comprador **tenga que** registrarse para pedir (registrarse es opcional).
- Que la tienda sea incómoda en el celular.
- Que el admin tenga que tocar la base de datos o el código para la operación diaria.

## 5. Restricciones

- Arranca desde cero, sin datos previos que migrar.
- Costo inicial casi nulo: planes gratuitos de Vercel y Supabase.
- Interfaz en español (Argentina), precios en pesos (ARS) sin decimales.

## 6. Enfoques considerados

| Enfoque | A favor | En contra |
|---|---|---|
| A. Tiendanube | Listo en días, sin mantenimiento técnico | Abono mensual más apps. La regla mayorista exacta y el POS quedan sujetos a lo que permitan las apps. |
| B. WooCommerce | Hosting barato, muchos plugins | Depende de varios plugins combinados, mantenimiento constante, POS pago. |
| **C. Aplicación a medida (elegido)** | Hace exactamente lo acordado, sin abonos de plataforma, la tienda es de la marca | Tarda más en estar lista y los cambios requieren programar. |

**Elección del dueño: C.** La regla mayorista y el POS con stock compartido son específicos del negocio, y en A y B quedarían a medias.

## 7. Stack (aprobado)

- **Next.js** (App Router) con **TypeScript**: tienda pública y panel admin en un solo proyecto.
- **Tailwind CSS** para los estilos, pensado primero para celular.
- **Supabase**: base PostgreSQL, Storage para las fotos y Auth para el login del admin.
- **Vercel** como hosting.
- **WhatsApp** mediante un link `wa.me/<número>?text=<pedido>`, sin API paga.

## 8. Reglas de negocio (decididas)

### 8.1 Precios

- Cada producto tiene **precio minorista** y **precio mayorista**.
- La tienda pública muestra **los dos** precios en cada producto.
- **Regla mayorista (opción B):** si el carrito suma una cantidad de prendas mayor o igual al **mínimo mayorista**, **todo** el pedido usa precio mayorista. Si no llega, **todo** usa precio minorista.
  - Las prendas se cuentan sobre el total del carrito, mezclando productos, colores y talles.
  - El mínimo es configurable desde el panel admin. Valor inicial: 12 *(propuesta; confirmar)*.
  - Si no llega al mínimo, el carrito muestra el aviso "Te faltan N prendas para precio mayorista".
- **En el POS**, el vendedor elige a mano si la venta va con precio minorista o mayorista.

### 8.2 Variantes

- Un producto tiene una o más **variantes**. Cada variante es una combinación de **color + talle**.
- **El stock se lleva por variante.**
- Los precios son por **producto**: todas las variantes cuestan lo mismo *(decisión del diseño; se puede cambiar si hay talles especiales más caros)*.

### 8.3 Pedidos web

1. El comprador agrega variantes al carrito, que se guarda en su navegador.
2. En el checkout completa: nombre, teléfono de WhatsApp, localidad o provincia, forma de entrega (retiro en el local o envío) y notas opcionales.
3. Al confirmar, el servidor **vuelve a calcular precios y valida stock**. Nunca confía en los precios que manda el navegador.
4. Se guarda el pedido con número correlativo y se abre WhatsApp con un mensaje ya armado: número de pedido, detalle de las prendas, tipo de precio aplicado y total.
5. **Estados:** `nuevo → confirmado → pagado → enviado/entregado`, o `cancelado`.
6. El costo del envío se acuerda por WhatsApp. El admin lo puede cargar en el pedido como monto extra.

### 8.4 Stock

- **Momento del descuento (decidido: opción A):** el stock se descuenta **al recibir el pedido web**, que queda reservado. Si el cliente no paga, el admin cancela el pedido y el stock vuelve. Las ventas del POS descuentan al confirmar la venta.
- El descuento es **atómico**, mediante una función de Postgres que valida y descuenta en una sola transacción. Si alguna variante no alcanza, falla todo el pedido o toda la venta y se informa qué variante falta.
- Cancelar un pedido devuelve su stock.
- En la tienda, una variante sin stock se muestra como "sin stock" y no se puede agregar al carrito. Un producto sin ninguna variante con stock se muestra como "agotado".
- El admin puede ajustar el stock a mano (ingreso de mercadería o corrección) y cada ajuste queda registrado con motivo y fecha.

### 8.5 Clientes

- **Registro opcional:** el comprador puede crear una cuenta (email y contraseña, con Supabase Auth) para ver su historial de pedidos y no volver a escribir sus datos en el checkout. **Comprar como invitado sigue siendo posible.**
- **Mi cuenta** (`/cuenta`): datos personales editables y lista de pedidos con su estado y detalle.
- El historial muestra **solo los pedidos hechos con la sesión iniciada**. Los pedidos anteriores como invitado no se vinculan por teléfono, porque el teléfono no está verificado y cualquiera podría ver pedidos ajenos *(decisión del diseño)*.
- Los invitados se identifican por su **teléfono**: al entrar un pedido, se crea el cliente o se actualiza si el teléfono ya existe. Un cliente registrado se identifica por su cuenta.
- El admin ve la lista de clientes con su historial de pedidos y total comprado, y puede marcarlo como mayorista o minorista. Esa marca es informativa: **no cambia el precio**, que lo decide la regla del carrito.
- En el POS, asociar un cliente a la venta es opcional.

### 8.6 Punto de venta (POS)

- Es una pantalla del panel admin, pensada para tablet o PC en el mostrador.
- Permite buscar un producto por nombre o código, elegir color y talle, y ajustar la cantidad.
- El vendedor elige precio minorista o mayorista, y puede asociar un cliente (opcional).
- Medio de pago registrado: efectivo, transferencia, tarjeta u otro. Es solo un registro: no procesa cobros.
- Al confirmar, descuenta stock en el momento y la venta queda registrada como pedido con origen `local` y estado `entregado`.

## 9. Pantallas

### Tienda pública

- **Inicio**: categorías y productos destacados.
- **Catálogo**: grilla con filtro por categoría y búsqueda.
- **Producto**: fotos, descripción, los dos precios, selector de color y talle con disponibilidad, y cantidad.
- **Carrito**: líneas, total, aviso de mínimo mayorista y botón de finalizar.
- **Checkout**: formulario corto, con los datos precargados si la sesión está iniciada. Al confirmar, abre WhatsApp y muestra una pantalla de "pedido enviado".
- **Ingresar / Registrarse** (opcional) y **Mi cuenta**: datos y historial de pedidos.

### Panel admin (`/admin`, con login)

- **Resumen**: pedidos nuevos, ventas del día y variantes con poco stock.
- **Productos**: alta, edición y baja (ocultar). Incluye fotos, categorías, precios y variantes con su stock.
- **Stock**: tabla de variantes con ajuste rápido e historial de movimientos.
- **Pedidos**: lista filtrable por estado y origen (web o local), detalle, cambio de estado, botón para escribirle al cliente por WhatsApp y cancelación.
- **Clientes**: lista, detalle e historial.
- **Punto de venta.**
- **Configuración**: mínimo mayorista, número de WhatsApp de la tienda y datos del negocio.

## 10. Modelo de datos (orientativo)

- `categories` (id, name, slug)
- `products` (id, name, slug, description, category_id, price_retail, price_wholesale, images[], active, created_at)
- `variants` (id, product_id, color, size, sku, stock)
- `customers` (id, auth_user_id (opcional, único), name, phone (único), email, city, type: minorista|mayorista, notes, created_at)
- `orders` (id, number, origin: web|local, status, customer_id, price_type: minorista|mayorista, delivery_method, shipping_cost, payment_method, notes, total, created_at)
- `order_items` (id, order_id, variant_id, product_name, color, size, quantity, unit_price) — guarda una copia del nombre y el precio para que el historial no cambie si después se edita el producto
- `stock_movements` (id, variant_id, delta, reason: pedido|venta_local|cancelacion|ajuste, order_id, note, created_at)
- `settings` (wholesale_min_qty, whatsapp_number, store_name, …)

- `admins` (user_id): usuarios de Supabase Auth con acceso al panel. Compradores y admins usan el mismo sistema de login, y esta tabla los distingue.

**Seguridad (RLS):** el público solo puede leer productos, variantes y categorías activos. Un cliente registrado solo puede leer sus propios datos y pedidos. Los pedidos web se crean únicamente desde el servidor, con validación. Todo lo demás requiere un usuario presente en `admins`.

## 11. Lo que queda a criterio del constructor

- La estructura de carpetas, la librería de componentes y el diseño visual (sobrio, foco en las fotos, mobile-first).
- Optimización de imágenes, SEO básico (metadatos y sitemap).
- Tests: obligatorios para el cálculo de precios del carrito y para la función de descuento de stock.

## 12. Decisiones pendientes del dueño

1. Confirmar el mínimo mayorista inicial (12 prendas). Se puede cambiar después desde el panel.
