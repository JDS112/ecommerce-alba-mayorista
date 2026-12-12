---
version: 1
slug: "src-app-admin"
primary_target: "src/app/admin"
related_targets: []
---

# Panel admin de Alba

Scope: todas las rutas bajo /admin (Resumen, Pedidos, Punto de venta, Productos, Stock, Clientes, Configuración). Mode: Operate.
Audiencia: la dueña (PC para cargar, celular para responder pedidos) y vendedores (tablet en el mostrador, POS).
Tarea: ver qué espera respuesta, gestionar pedidos, cargar productos/stock, vender en el local.
Restricciones: logo en public/brand (SVG, tinta + flor turquesa); ARS enteros; misma funcionalidad que hoy.
Memorable: el Horizonte del día, ahora en la paleta del logo.
Decisiones del usuario (2026-12-12): sidebar oscuro en la tinta del logo; turquesa de la flor para lo pendiente (agotados y errores en rojo); serifa solo en títulos de página.

## Direction contract

THESIS: El panel lleva la marca: la tinta del logo sostiene la estructura y la flor turquesa es la única luz, reservada a lo que espera respuesta. Rechaza el admin gris con acento azul y el índigo/coral anterior.

OWN-WORLD: Riel tinta #141A1A con el logotipo en blanco, fondo verde agua niebla #EDF5F4, superficies blancas, tinta #141A1A, hoja #2E6B68 para datos secundarios y destacados, flor #55C4C4 (rellenos) / #138583 (cifras, foco) / #0D6F6D (texto) para pedidos nuevos, badges y poco stock. Rojo de error para agotados. Franjas planas, sin degradés. Títulos de página en Libre Caslon Text bold (eco de la serifa del logo); todo lo demás Hanken Grotesk con cifras tabulares.

STORY: Al entrar, la dueña ve cuántos pedidos esperan, desde cuándo, y qué se está terminando; toca uno y lo atiende. El vendedor abre Punto de venta y cobra en pocos toques.

FIRST VIEWPORT: Riel tinta a la izquierda (arriba en celular) con el logotipo blanco y badges turquesa en Pedidos y Stock; contraído muestra el isotipo. Encabezado "Resumen" en serifa + fecha. Horizonte del día: banda 00–24 h en franjas tinta/hoja/niebla/hoja/tinta, pedidos como marcas, nuevos como puntos turquesa, línea "ahora". Luego franja de cifras (nuevos en turquesa), y dos paneles: pedidos que esperan y poco stock. Acción primaria "Nueva venta en el local" arriba a la derecha.

FORM: seed: none (pinned) — "quiero que adaptes el admin panel al logo"; composición del panel existente conservada.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
