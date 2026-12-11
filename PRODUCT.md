# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Dueña/dueño de Alba (admin principal):** carga productos, fotos, variantes y stock; revisa y gestiona pedidos web; mira clientes y ventas. Usa el panel en PC/notebook para la carga y en el celular para revisar pedidos nuevos y responder rápido.
- **Vendedores del local:** usan sobre todo el punto de venta (en tablet en el mostrador) y la lista de pedidos.
- **Compradores de la tienda (fuera del panel):** mayoristas (revendedoras, tiendas) y minoristas (clientas finales).

## Product Purpose

Alba es una marca de indumentaria que vende **principalmente vestidos**, y también fajas, camperas y lencería, por mayor y por menor. La web funciona como catálogo con pedidos que se cierran por WhatsApp; el panel admin es el sistema de gestión del negocio: stock por color y talle, pedidos web y del local, clientes y punto de venta, todo sobre un único stock.

Éxito: el admin opera el negocio diario sin ayuda técnica, ve al instante qué pedidos nuevos hay que atender y nunca vende una prenda que no tiene.

## Positioning

Doble precio (minorista/mayorista) con una regla simple y propia: si el pedido suma el mínimo de prendas (12 por defecto, combinando productos), todo pasa a precio mayorista. Stock compartido entre la web y el mostrador.

## Operating Context

- Pedido web → se guarda en el panel con estado `nuevo` y el stock queda reservado → el cliente lo envía por WhatsApp → pago y confirmación por WhatsApp → estados confirmado, pagado, enviado/entregado, o cancelado (devuelve stock).
- Venta en el local: punto de venta en tablet, precio minorista o mayorista elegido a mano, medio de pago registrado (efectivo, transferencia, tarjeta, otro), descuenta stock al instante.
- El panel se usa en PC/notebook, tablet en el mostrador y celular.

## Capabilities and Constraints

- Panel: Resumen, Pedidos, Punto de venta, Productos (fotos, categorías, variantes color × talle), Stock (ingresos/ajustes con historial), Clientes, Configuración (mínimo mayorista, WhatsApp, nombre, umbral de poco stock).
- Montos en ARS enteros, interfaz en español (Argentina).
- Stack existente: Next.js 16 + Tailwind CSS 4, Supabase. Sin pago online, facturación ni impresión de tickets por ahora.

## Brand Commitments

- Nombre: **Alba**.
- Tiene **logo** (archivo pendiente de agregar al proyecto). No hay colores ni tipografía de marca definidos.

## Evidence on Hand

- Catálogo de prueba (seed) con productos de ejemplo que no representan el catálogo real (no son vestidos). No hay fotos reales de producto todavía en el proyecto; no inventar productos, clientes ni cifras.

## Product Principles

1. Lo urgente primero: pedidos nuevos y poco stock se ven sin buscar.
2. Un solo stock, siempre exacto: cada movimiento deja registro.
3. Rápido en el mostrador: el punto de venta funciona con pocos toques en tablet.
4. Operable sin ayuda técnica por la dueña y sus vendedores.
