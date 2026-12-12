---
version: 1
slug: "src-app-tienda"
primary_target: "src/app/(tienda)"
related_targets: []
---

# Tienda pública de Alba

Scope: rutas de (tienda): portada, catálogo, producto, carrito, checkout, cuenta, ingreso/registro, pedido enviado. Mode: Persuade en la portada; Operate en catálogo, producto, carrito, checkout y cuenta.
Audiencia: mayoristas (revendedoras, tiendas) y minoristas, sobre todo desde el celular.
Tarea: encontrar prendas, ver precio minorista y mayorista, armar el pedido y cerrarlo por WhatsApp; seguir los pedidos desde la cuenta.
Restricciones: misma marca que el panel (DESIGN.md); logo en public/brand; sin afirmaciones comerciales nuevas; NADA de formas píldora (botones, filtros, etiquetas) — pedido explícito del usuario.
Decisiones del usuario (2026-12-12): portada clara con el logotipo; botones en tinta; turquesa para el precio mayorista, el ahorro y el contador del carrito. Rediseño "muy vacía": portada con categorías con foto, cómo comprar en 3 pasos y novedades; navbar con aviso superior mayorista, buscador e íconos de cuenta/carrito; producto con galería con miniaturas, ahorro mayorista, barra fija de compra en celular y relacionados; cuenta con pedidos en tarjetas con recorrido de estado y datos en panel lateral.

## Direction contract

THESIS: La tienda es el logo abierto y ahora tiene contenido: cada sección muestra la ropa y explica la regla mayorista que hace única a Alba. Rechaza la tienda vacía de grilla suelta y el lenguaje de píldoras.

OWN-WORLD: Fondo blanco, bandas y paneles niebla #EDF5F4; tinta #141A1A para texto, la franja del aviso superior y botones rectangulares de esquina 4px; fotos de producto en rectángulos de esquina 6px; turquesa flor-texto para precio mayorista y ahorro, flor para el contador del carrito; hoja para rutas, numerales de pasos y datos secundarios. Filtros como pestañas subrayadas, nunca píldoras. Títulos h1/h2 en Libre Caslon Text bold; resto Hanken Grotesk. Plano, sin degradés ni sombras.

STORY: La clienta lee la regla mayorista arriba de todo, busca o entra por una categoría con foto, ve en cada prenda cuánto ahorra a precio mayorista, agrega con la barra fija del celular y, desde su cuenta, sigue cada pedido paso a paso.

FIRST VIEWPORT: Franja tinta fina con la regla mayorista. Barra blanca: logotipo, Catálogo, buscador (ícono que despliega en celular), íconos de cuenta y carrito con contador turquesa. Portada en dos columnas sobre niebla: logotipo, regla mayorista y botones "Ver catálogo" / "Cómo comprar" a la izquierda; la foto del producto más nuevo con nombre y precio a la derecha. Debajo: categorías como tarjetas con foto.

FORM: seed: none (pinned) — mundo fijado por la marca y estructura pedida por el usuario en sus respuestas.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
