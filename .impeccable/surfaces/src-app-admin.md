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
Restricciones: logo existente pendiente de archivo; ARS enteros; misma funcionalidad que hoy.
Memorable: el Horizonte del día.

## Direction contract

THESIS: Lo que te espera hoy amanece en coral. El panel refuse el gris-con-acento-azul de todo admin: la noche índigo sostiene la estructura, el día lavanda es el fondo de trabajo, y la única luz coral es lo pendiente.

OWN-WORLD: Riel noche #1E1B3A, fondo niebla lavanda #EEEBF3, superficies blancas, tinta #1B1830, violeta del ocaso #8E7CC3 para datos secundarios, coral de primera luz #FF6B4A reservado a pedidos nuevos, badges y faltantes. Franjas planas, sin degradés. Hanken Grotesk, cifras tabulares, escala con contraste fuerte (cifras clave grandes, etiquetas chicas). Inactivo/agotado se desatura a gris.

STORY: Al entrar, la dueña ve cuántos pedidos esperan, desde cuándo, y qué se está terminando; toca uno y lo atiende. El vendedor abre Punto de venta y cobra en pocos toques.

FIRST VIEWPORT: Riel índigo a la izquierda (arriba en celular) con badges coral en Pedidos y Stock. Encabezado "Resumen" + fecha. Debajo el Horizonte del día: banda 00–24 h en franjas planas noche/alba/día/ocaso/noche, cada pedido de hoy como marca, nuevos como puntos coral, línea "ahora". Luego franja de cifras (nuevos en coral, ventas de hoy, prendas), y dos paneles: pedidos que esperan y poco stock. Acción primaria "Nueva venta en el local" arriba a la derecha.

FORM: candidato 7 de 7 de la lista propia (Alba = amanecer); seed: seed:a7bea1c29701a32f. Raises: escala (especimen), coral reservado a la acción (orientación), desaturar lo retirado (catálogo de personajes), color plano sin degradé (mapa de zoo).

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
