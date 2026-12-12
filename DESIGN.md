---
name: Alba
description: Alba, a dress brand selling wholesale and retail; its back office and its public store, both dressed in its own logo.
colors:
  noche: "#141a1a"
  noche-2: "#243030"
  noche-texto: "#cbd8d6"
  noche-tenue: "#8fa3a0"
  tinta: "#141a1a"
  tinta-2: "#566664"
  apagado: "#627170"
  niebla: "#edf5f4"
  dia: "#cfe5e2"
  linea: "#dbe9e7"
  borde: "#7f9390"
  hoja: "#2e6b68"
  flor: "#55c4c4"
  flor-fuerte: "#138583"
  flor-texto: "#0d6f6d"
  flor-suave: "#dbf2f1"
  flor-tinta: "#0a5654"
  ok: "#1f7a55"
  ok-suave: "#e3f4ec"
  error: "#b42318"
  error-suave: "#fdecea"
  surface: "#ffffff"
typography:
  display:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "3.75rem"
    fontWeight: 800
    lineHeight: 1
    letterSpacing: "-0.05em"
    fontFeature: "tnum"
  headline:
    fontFamily: "Libre Caslon Text, Georgia, serif"
    fontSize: "28px"
    fontWeight: 700
    lineHeight: 1.25
    letterSpacing: "-0.01em"
  title:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "1rem"
    fontWeight: 600
    lineHeight: 1.5
  body:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "0.875rem"
    fontWeight: 400
    lineHeight: 1.43
    fontFeature: "tnum"
  label:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 500
    lineHeight: 1.33
    fontFeature: "tnum"
  store-heading:
    fontFamily: "Libre Caslon Text, Georgia, serif"
    fontSize: "1.875rem"
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: "-0.01em"
  nav-label:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "15px"
    fontWeight: 500
  micro:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "11px"
    fontWeight: 700
    fontFeature: "tnum"
  micro-badge:
    fontFamily: "Hanken Grotesk, system-ui, sans-serif"
    fontSize: "10px"
    fontWeight: 800
    lineHeight: 1.6
    fontFeature: "tnum"
rounded:
  sm: "4px"
  md: "6px"
  lg: "8px"
  xl: "12px"
  2xl: "16px"
  full: "9999px"
spacing:
  1: "4px"
  2: "8px"
  3: "12px"
  4: "16px"
  5: "20px"
  6: "24px"
  10: "40px"
components:
  button-primary:
    backgroundColor: "{colors.noche}"
    textColor: "{colors.surface}"
    typography: "{typography.body}"
    rounded: "{rounded.full}"
    padding: "10px 20px"
  button-primary-hover:
    backgroundColor: "{colors.noche-2}"
  button-primary-disabled:
    backgroundColor: "{colors.dia}"
    textColor: "{colors.apagado}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.full}"
    padding: "8px 16px"
  button-secondary-hover:
    backgroundColor: "{colors.niebla}"
  input:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.lg}"
    padding: "8px 12px"
  panel:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.2xl}"
    padding: "20px"
  nav-rail:
    backgroundColor: "{colors.noche}"
    textColor: "{colors.noche-texto}"
    width: "240px"
  nav-rail-collapsed:
    width: "76px"
  nav-item-active:
    backgroundColor: "{colors.noche-2}"
    textColor: "{colors.surface}"
    rounded: "{rounded.lg}"
    padding: "10px 12px"
  nav-badge:
    backgroundColor: "{colors.flor}"
    textColor: "{colors.noche}"
    rounded: "{rounded.full}"
    padding: "0 8px"
  status-pill-nuevo:
    backgroundColor: "{colors.flor-suave}"
    textColor: "{colors.flor-tinta}"
    rounded: "{rounded.full}"
    padding: "2px 10px"
  status-pill-entregado:
    backgroundColor: "{colors.ok-suave}"
    textColor: "{colors.ok}"
    rounded: "{rounded.full}"
    padding: "2px 10px"
  status-pill-neutral:
    backgroundColor: "{colors.niebla}"
    textColor: "{colors.tinta-2}"
    rounded: "{rounded.full}"
    padding: "2px 10px"
  filter-chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.tinta-2}"
    rounded: "{rounded.full}"
    padding: "6px 12px"
  filter-chip-active:
    backgroundColor: "{colors.noche}"
    textColor: "{colors.surface}"
  store-notice-strip:
    backgroundColor: "{colors.noche}"
    textColor: "{colors.noche-texto}"
    padding: "8px 16px"
  store-icon-link:
    textColor: "{colors.tinta}"
    rounded: "{rounded.sm}"
    width: "40px"
    height: "40px"
  store-icon-link-hover:
    backgroundColor: "{colors.niebla}"
  store-button:
    backgroundColor: "{colors.noche}"
    textColor: "{colors.surface}"
    rounded: "{rounded.sm}"
    padding: "12px 24px"
  store-button-hover:
    backgroundColor: "{colors.noche-2}"
  store-button-disabled:
    backgroundColor: "{colors.dia}"
    textColor: "{colors.tinta-2}"
  store-button-secondary:
    textColor: "{colors.tinta}"
    rounded: "{rounded.sm}"
    padding: "12px 24px"
  store-button-secondary-hover:
    backgroundColor: "{colors.surface}"
  store-button-whatsapp:
    backgroundColor: "{colors.ok}"
    textColor: "{colors.surface}"
    rounded: "{rounded.sm}"
    padding: "12px 24px"
  store-field:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.sm}"
    padding: "8px 12px"
  store-band:
    backgroundColor: "{colors.niebla}"
    rounded: "{rounded.md}"
    padding: "40px 24px"
  category-tab:
    textColor: "{colors.tinta-2}"
    padding: "12px 0"
  category-tab-active:
    textColor: "{colors.tinta}"
  variant-chip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.tinta}"
    rounded: "{rounded.sm}"
    padding: "8px 12px"
  variant-chip-active:
    backgroundColor: "{colors.noche}"
    textColor: "{colors.surface}"
  variant-chip-disabled:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.apagado}"
  cart-count:
    backgroundColor: "{colors.flor}"
    textColor: "{colors.noche}"
    rounded: "3px"
    padding: "0 4px"
    height: "18px"
  wholesale-notice:
    backgroundColor: "{colors.flor-suave}"
    textColor: "{colors.flor-tinta}"
    rounded: "{rounded.sm}"
    padding: "12px"
  product-image:
    backgroundColor: "{colors.niebla}"
    rounded: "{rounded.md}"
  order-card:
    backgroundColor: "{colors.surface}"
    rounded: "{rounded.md}"
    padding: "20px"
  order-track-dot:
    backgroundColor: "{colors.hoja}"
    rounded: "{rounded.full}"
    width: "12px"
    height: "12px"
  account-side-panel:
    backgroundColor: "{colors.niebla}"
    rounded: "{rounded.md}"
    padding: "20px"
  buybar:
    backgroundColor: "{colors.surface}"
    padding: "12px 16px"
---

# Design System: Alba

Scope: one brand world, two surfaces. The admin panel (every route under `/admin`) is scoped by the `.panel` class on the admin layout: mist ground, ink rail, tabular figures. The public store (every route under `src/app/(tienda)`) is scoped by the `.tienda` class on the store layout: white ground, white sticky header, mist bands. Both load Hanken Grotesk and Libre Caslon Text 700 once, in the root layout, and share every color token in `src/app/globals.css`. Where a rule below names only the panel or only the store, it holds on that surface alone; everything else holds on both.

## Overview

**Creative North Star: "Ink and First Light"**

The panel wears the logo. The logo's ink holds the structure: a dark rail down the left edge, the primary buttons, the active filter. The logo's turquoise flower is the only light in the room, and it is reserved for what is waiting on a person: new orders, pending badges, stock that is running out. Everything else sits on a pale sea-green mist with white working surfaces, so the eye lands on turquoise only when something needs an answer.

The world is flat and calm. Depth comes from tone (ink rail, mist ground, white panels), never from shadow. Type splits along one seam: page titles are set in a bold old-style serif that echoes the logotype, and everything operational (tables, figures, forms, navigation) is a sturdy grotesque with tabular figures, because this is a tool for counting dresses and pesos. Density is moderate: comfortable 20 to 24px panel padding, 14px body text, rows sized for a tablet thumb at the counter.

The signature is the Horizonte del día on the Resumen page: a 24-hour band in flat stripes of ink, leaf, and day, with the day's orders as ticks, new ones as turquoise dots, and an ink "ahora" line. It replaced an earlier indigo and coral "Primera luz" panel, which is no longer in code.

The store is the same logo opened outward. The ground turns white, the ink logotype sits in a white sticky header, and mist returns as bands with 6px corners: the full-bleed home hero (square cornered), the "Cómo comprar" steps, the account side panel, the empty cart, the order-sent page; the footer is a full-width mist band. A thin ink strip above the header states the wholesale rule. The store has no pill shapes: buttons are ink rectangles with 4px corners, photos and cards have 6px corners, category filters are underline tabs, and the only circles are the 12px status dots on the account order track. Turquoise keeps its job of marking what matters to the person in front of it; for a shopper that is the wholesale deal: the wholesale price on every product, the cart count, and the "precio mayorista aplicado" notice. Headings (`h1`, `h2`) are set in the serif; everything else stays in the grotesque.

**Key Characteristics:**
- Panel: ink rail (collapsible to an isotype-only strip on desktop) carrying the white logotype.
- Store: ink notice strip, white sticky header with the ink logotype, search, and icon links; white ground; mist bands for the hero, the buying steps, the footer, and the moments that frame a purchase.
- Panel: mist ground, white panels. Both surfaces: no shadows.
- Turquoise means "waiting on you" in the panel and "the wholesale deal" in the store; red means "out" or "failed"; green means "done".
- Serif for page titles in the panel, for `h1` and `h2` in the store; grotesque for everything else (with tabular figures in the panel).
- Panel: pill-shaped actions and status, softly rounded containers. Store: no pills; 4px-corner controls, 6px-corner photos and containers, underline tabs.

## Colors

A two-tone logo palette: deep green-black ink and pale sea mist, lit by a single turquoise, with leaf green as the quiet secondary and red and green held strictly for semantic states.

### Primary
- **Night Ink** (`noche` / `tinta`, same value): the rail background, primary button fill, active filter chip, the night bands of the Horizonte, and all primary text; in the store also the notice strip above the header, the secondary button's border, the active category tab's underline, and the selected gallery thumbnail's border. Two token names exist for one value: `noche` for surfaces, `tinta` for text.
- **Night Ink Raised** (`noche-2`): hover and active state on ink surfaces (active nav item, primary button hover, rail dividers, active chip count).

### Secondary
- **Leaf** (`hoja`): the quiet accent. Panel: dawn and dusk bands of the Horizonte, the featured-product star, the user avatar, input focus border, dashed drop-zone hover. Store: secondary details and quiet links, such as the product breadcrumb, "Ver todo" section links and the category arrows, the size and color line on cart and order items, the "N disponibles" stock line, the serif step numerals in "Cómo comprar", the done part of the order track, and the field focus border.

### Tertiary
- **Flower** (`flor`): the logo turquoise as a fill only, always with Night Ink text: rail badges, alert chip counts, the active nav icon, the store's cart count (a square 18px badge with 3px corners).
- **Flower Strong** (`flor-fuerte`): turquoise for figures and marks on white: the new-orders count, the new-order dots on the Horizonte, the focus ring and text caret on both surfaces.
- **Flower Text** (`flor-texto`): turquoise for running text on white: "esperan respuesta", low-stock quantities; in the store, the wholesale price (semibold) on cards, the hero caption, the buy bar, and the product page; the wholesale rule's emphasis on the home hero; the "Llegá a N prendas" step title; and "mayorista" on account orders.
- **Flower Wash** (`flor-suave`) with **Flower Deep** (`flor-tinta`): the "nuevo" status pill pair, text selection on both surfaces, the alert chip hover, and, in the store, the "¡Precio mayorista aplicado!" notice, the product page's wholesale-saving notice, and the "Agregado al carrito" confirmation.

### Neutral
- **Mist** (`niebla`): the panel's page ground, row hover, neutral pill fill. In the store: the 6px bands (home hero, "Cómo comprar", empty cart, empty order list, order sent), the footer, the account side panel, the image well behind every photo, the not-yet-wholesale cart notice, and the hover fill of the header icon links.
- **Day** (`dia`): the daylight band of the Horizonte, disabled button fill on both surfaces, toggle-off track, panel scrollbar thumb, dashed drop-zone border.
- **Hairline** (`linea`): row dividers, secondary button border, small inline field borders, the stat-strip dividers; in the store, the header's bottom rule and the footer's top rule, the category tab track, the price rules on the product page, the buy bar's top rule, cart and order dividers, order card borders, the pending stretch of the order track, and sold-out variant chips.
- **Field Stroke** (`borde`): the resting border of every text field on both surfaces, plus the store's unselected variant chips, the step rules in "Cómo comprar", the pending order-track dots, the category tab hover underline, and the scrollbar thumb. The only stroke dark enough (3:1 on white) to mark a control against white.
- **Ink Soft** (`tinta-2`): secondary text, table headers, captions, sub-lines; in the store, the footer, retail prices, resting category tabs, and disabled button text. The most used text token after ink. Also the field hover border on both surfaces.
- **Muted** (`apagado`): placeholders on both surfaces, cancelled orders, disabled text, sold-out variants.
- **Rail Text** (`noche-texto`) and **Rail Dim** (`noche-tenue`): resting nav labels and resting icons on the ink rail.
- **Surface** (`surface`, white): panels, inputs, secondary buttons, unselected chips; the store's whole ground, header, buy bar, order cards, and the small tags laid on photos.

### Semantic
- **OK** (`ok` on `ok-suave`): "entregado" status, success feedback; the store's WhatsApp send button (OK fill, white text) and auth success notices.
- **Error** (`error` on `error-suave`): "Agotado", failed actions, error feedback, out-of-stock chip and its count; store form and checkout errors.

### Named Rules
**The One Light Rule.** Turquoise appears only on things that are waiting on a person: new orders, pending counts, low stock. It is never decoration, never a brand flourish on a button, never a hover color for routine actions. In the store the same light marks the wholesale deal and nothing else: the wholesale price, the cart count, the wholesale rule, and the wholesale and added-to-cart notices.

**The Fill-or-Text Rule.** Use `flor` only as a fill behind ink text. On white, turquoise text or marks use `flor-fuerte` (figures, dots, focus) or `flor-texto` (sentences), never `flor`.

**The Red Means Out Rule.** Out-of-stock and errors are red; low-but-not-zero stock is turquoise. Do not blur them.

## Typography

**Display Font:** Libre Caslon Text 700 (with Georgia, serif), panel page titles and store headings only
**Body Font:** Hanken Grotesk 400 to 800 (with system-ui, sans-serif)

Both families load once in the root layout (`--font-hanken`, `--font-caslon`); `--font-sans` is Hanken, so every surface defaults to it.

**Character:** A bold, bookish serif that echoes the logotype sits over a plain, firm grotesque. The serif names the page; the grotesque does the work. Tabular figures are on for the whole panel (`font-variant-numeric: tabular-nums` on `.panel`), so prices, counts, and times align in columns; the store uses proportional figures except where prices and counts must line up (product-page prices, cart and order totals, the cart count, the gallery counter), which set `tabular-nums` locally.

### Hierarchy
- **Display** (800, 60px, 1.0, tracking -0.05em): the big figures in the Resumen stat strip (new orders, today's sales, pieces sold). Sales step down to 48px below md.
- **Headline** (Caslon 700, 28px, ~1.25, -0.01em): one per page, the page title. Applied by the `.panel h1` rule, so every `h1` inside the panel is serif regardless of its utilities.
- **Title** (600, 16px to 18px): panel and section headings (`h2`), "Horizonte del día", product-editor section titles at 18px.
- **Body** (400 to 500, 14px, ~1.43): the working size for tables, lists, captions, buttons. Inputs run at 16px so phones do not zoom on focus.
- **Label** (500, 12px): table headers, pill text (700), secondary row lines, chip counts.
- **Nav Label** (500, 15px): panel rail item labels, one step above body so the rail reads at arm's length.
- **Micro** (700, 11px): Horizonte axis labels and the "ahora" tag, the "Portada" photo tag.
- **Micro Badge** (800, 10px, 16px line): the pending count pinned to an icon on the collapsed desktop rail, and nowhere else.
- **Store Heading** (Caslon 700, -0.01em): every `h1` and `h2` in the store, applied by the `.tienda :is(h1, h2)` rule, which overrides any weight utility on the element. Page titles and home section heads ("Categorías", "Destacados", "Cómo comprar", "Novedades") are 30px, section heads stepping down to 24px on phones; the product title is 30px, 36px from sm; side headings ("Mis pedidos", "Mis datos") 20px; "Descripción" 18px; the cart title 24px. Store body runs at 16px, controls and product cards at 14px; product names 14px medium; the product-page wholesale price 24px semibold and retail price 18px.

### Named Rules
**The Serif Names, Sans Works Rule.** The serif is for headings and nothing else: in the panel, page titles (`h1`) only; in the store, `h1` and `h2`. Figures, buttons, prices, product names, and labels stay in Hanken Grotesk on both surfaces. The one exception is the large Leaf step numerals (1, 2, 3) in the store's "Cómo comprar" band, which are set in the serif as ornament, not as data.

**The Sentence Case Rule.** No uppercase labels, no letter-spaced small caps, no kickers above titles. Hierarchy comes from size and weight.

## Layout

Two-pane shell: the ink rail on the left (240px open, 76px collapsed, collapse state persisted in an `admin-nav` cookie, sticky full height) and a fluid main column. Below md (768px) the rail becomes a sticky top bar with the small logotype and a horizontally scrolling nav row; collapsing is desktop only.

Main column padding is 16px by 24px on phones and 40px by 32px from md up. Content stacks in panels with a 20px gap. Panels pad 20px, 24px from md; list panels drop the padding and pad rows instead (20px to 24px sides, 12px vertical). The Resumen splits into a 1.4fr / 1fr two-column grid from lg (1024px). The stat strip is three columns from sm (640px), separated by hairline dividers rather than separate cards.

Spacing follows Tailwind's 4px step, with 8px, 12px, and 20px doing most of the work.

The store is a single centered column, 1152px max (`max-w-6xl`), padded 16px on the sides, 24px top and bottom (32px from sm). An ink notice strip runs full width above the header. The white header is sticky with 8px vertical padding: the logotype (100px wide, 124px from sm), a "Catálogo" text link, then search and the account and cart icon links pushed right. From md the search is an always-on field up to 448px wide; below md it is a search icon that opens a full-width row under the bar. The home stacks with 64px gaps (80px from sm): the two-column mist hero, a photo grid of categories (two columns, four from lg), "Destacados", the "Cómo comprar" band (three columns from sm), then "Novedades". Section heads pair a serif `h2` with a Leaf "Ver todo" link at the right. Product grids run two columns on phones, three from sm, four from lg, with 16px column gaps (24px from sm) and 32px row gaps; product images are 4:5. The product page splits into two equal columns from md with a 48px gap, the info column sticky 96px from the top; below md the add-to-cart buy bar is pinned to the bottom of the screen. The account page splits into the order list and a 340px side panel from md. Cart and checkout narrow to 672px or 512px columns. The footer is a full-width Mist band.

## Elevation & Depth

Flat on both surfaces. Panel depth is tonal: ink rail, mist ground, white panels on top. The store separates its sticky header from the white ground with a Hairline bottom rule and its pinned buy bar with a Hairline top rule, closes on a Mist footer over a Hairline, and sets the moments that matter apart with mist bands. Panels, buttons, inputs, chips, product cards, and the store header carry no shadow. The one shadow in the panel is the thumb of the on/off toggle, which needs a lift to read as a physical knob.

### Shadow Vocabulary
- **Toggle knob** (`box-shadow: 0 1px 3px rgb(20 26 26 / 0.25)`): the white thumb of the switch control only.

### Named Rules
**The Tone-Not-Shadow Rule.** Separate surfaces by background tone and hairlines (`linea`), never by drop shadows. The Horizonte stays flat stripes with hard edges, no gradients.

## Shapes

The panel has two shape families. Actions and status are pills: buttons, filter chips, status pills, rail badges, avatar, toggle. Containers and fields are softly rounded rectangles that grow with their size: 6px for thumbnails, the Horizonte band, and small inline fields; 8px for inputs, nav items, and notices; 12px for dialogs and the collapsed-rail header target; 16px for panels.

The store has no pill shapes; the owner rejected them. Two radii do all the work: 4px (`rounded-sm`) for every control and small block (buttons, fields, header icon links, variant chips, gallery thumbnails, notices, the hero caption bar, the "Agotado" and photo-count tags) and 6px (`rounded-md`) for every photo and container (product and category photos, cart thumbnails, the gallery track, mist bands, order cards, the account side panel). The cart count is a square 18px badge with 3px corners. Category filters are underline tabs, not chips. The only circles are the 12px status dots on the account order track.

On both surfaces borders are single 1px lines (Hairline for dividers, Field Stroke for controls); dashed 2px borders mark panel drop zones only.

## Components

### Buttons
Quiet and confident: ink pills in the panel, ink rectangles in the store; no icon-only chrome unless space demands it (the store header's icon links are the labelled exception).
- **Shape:** full pill in the panel; a 4px-corner rectangle in the store.
- **Primary:** Night Ink fill, white 14px semibold text, 10px by 20px, optional leading 16px icon with 8px gap. One per page header at most ("Nueva venta en el local").
- **Hover / Focus:** fill steps to Night Ink Raised; focus shows the panel-wide 2px Flower Strong outline at 2px offset. Disabled goes to Day fill with Muted text.
- **Secondary:** white pill with a Hairline border, ink text, 8px by 16px; hover gives a Day border and Mist fill.
- **Store:** two shared classes in `src/components/store-ui.ts`, one size. Primary (`buttonPrimary`): Night Ink rectangle with 4px corners, white 14px semibold text, 12px by 24px, optional leading 17px icon with 8px gap, hover to Night Ink Raised over 150ms; full width for "Continuar", "Enviar pedido", the auth forms, and "Agregar al carrito" from md. Disabled goes to Day fill with Ink Soft text. Secondary (`buttonSecondary`): same size and corners, no fill, 1px Night Ink border, ink text, white fill on hover; it sits on Mist (the hero's "Cómo comprar"). The WhatsApp send button is the one exception to ink: a full-width OK rectangle with 4px corners and white text that dims to 90% on hover.
- **Store header icon links:** 40px square, 4px corners, 20px ink icons at 1.75 stroke, Mist fill on hover: account, cart, and the phone search toggle. Each carries an `aria-label` and a `title`.

### Chips
- **Style:** white pills, 14px medium, 6px by 12px, each with a small count bubble.
- **State:** active is a Night Ink fill with white text and a Night Ink Raised count. Alert chips (low stock) show a Flower count and hover to Flower Wash; danger chips (Agotados) show an Error count on Error Wash and hover to Error Wash.
- **Store category tabs:** one row of underline tabs on a Hairline track, 24px apart, 14px medium, 12px vertical padding, scrolling sideways on phones without a scrollbar. Resting: Ink Soft text with a transparent 2px underline. Hover: ink text with a Field Stroke underline. Active (`aria-current="page"`): ink text with a 2px Night Ink underline. A search term carries across tabs.
- **Store variant chips:** 4px-corner rectangles, at least 48px wide, 14px, 8px by 12px, 1px Field Stroke border that darkens to Night Ink on hover. Selected: Night Ink fill and border, white text. Sold out: Hairline border, Muted struck-through text, not-allowed cursor.

### Status Pills
- **Style:** 12px bold pill, 2px by 10px. "nuevo" is Flower Wash with Flower Deep text; "entregado" is OK Wash with OK text; "cancelado" is Mist with Muted struck-through text; every other state is Mist with Ink Soft text.

### Cards / Containers
- **Corner Style:** 16px.
- **Background:** white on the Mist ground.
- **Shadow Strategy:** none (see Elevation & Depth).
- **Border:** none; internal rows divide with Hairline.
- **Internal Padding:** 20px, 24px from md; list panels pad rows instead.
- **Store:** 6px corners. Order cards are white with a 1px Hairline border and 20px padding; every other store container is a Mist band.

### Inputs / Fields
- **Style:** white, 1px Field Stroke border, 8px by 12px, 16px text, Muted placeholder. Radius is 8px in the panel and 4px in the store (`fieldClass` in `store-ui.ts`).
- **Hover:** the border darkens to Ink Soft on both surfaces.
- **Focus:** the border shifts to Leaf plus the 2px Flower Strong focus ring at 2px offset, on both surfaces.
- **Search variant:** panel, 44px tall with a leading search icon and a trailing clear button or spinner; store header, a 4px-corner field with a leading 17px Ink Soft search icon (40px left padding), 14px text from md and 16px on phones, submitting to the catalog with no separate button.
- **Quantity fields (store):** the same stroke and radius, narrow (64px to 80px), 16px text.

### Navigation
- **Rail:** Night Ink, white logotype (150px wide) at the top, collapse toggle beside it. Items are 15px medium, 10px by 12px, 8px radius, 18px icons at 1.75 stroke. Resting: Rail Text label, Rail Dim icon. Hover: Night Ink Raised at 60% with white text. Active: Night Ink Raised fill, white text, Flower icon.
- **Badges:** Flower pill with Night Ink 12px extrabold count, right-aligned; on the collapsed rail they shrink to 10px and pin to the icon's top-right corner.
- **Collapsed (desktop only):** 76px, the isotype replaces the logotype and the whole header becomes the expand target; labels go screen-reader only and become tooltips. The isotype appears on the rail only in this state.
- **Footer:** "Ver tienda" link, Leaf avatar with initials, name and email, sign-out.
- **Mobile:** sticky top bar with the small white logotype, horizontally scrolling item row, store link and sign-out at the right.
- **Store notice strip:** full-width Night Ink above the header, 8px by 16px, 12px Rail Text centered, the threshold in white semibold ("Precio mayorista llevando N+ prendas"); the "podés combinar productos" tail shows from sm.
- **Store header:** white, sticky, Hairline bottom rule. Ink logotype at the left links home (100px, 124px from sm), then a 14px medium "Catálogo" text link that turns Leaf on hover; at the right the search, the account icon link (to "Mi cuenta" or "Ingresar"), and the cart icon link. The cart icon carries a square Flower badge (11px bold tabular Night Ink count, 18px tall, min 18px wide, 3px corners) pinned to its top-right corner when the cart is not empty.
- **Store footer:** Mist band with a Hairline top rule, 32px vertical padding, the 96px ink logotype and a 14px Ink Soft wholesale line; centered on phones, split left and right from sm.
- **Store breadcrumb:** 14px Leaf text above the product title, links underline on hover.

### Store Bands
Mist bands with 6px corners on the white store ground.
- **Home hero:** the one full-bleed band in the store: square-cornered mist running edge to edge right under the header (it breaks out of the 1152px column with `mx-[calc(50%-50vw)]`; the store wrapper carries `overflow-x-clip`). Two equal columns from md. Left, the text column re-aligns to the store column's left edge (max 576px, 48px/80px vertical padding, 48–64px gutter before the photo): the large ink logotype as the page `h1` (240px wide, 320px from sm), a 16px (18px from sm) Ink Soft line stating the wholesale rule with its threshold in Flower Text semibold, and the primary "Ver catálogo" beside the secondary "Cómo comprar". Right: the newest uploaded product photo bleeding to the viewport edge (4:5 on phones, 4:3 from sm, from md up to 640px or the viewport minus 8rem, cropped toward the top at 50% 20%), with a white 4px-corner caption bar inset 16px carrying the product name and "$ … mayorista" in Flower Text; no label above the name.
- **Destacados strip:** the home's one moving element. A row of product cards inside the 1152px store column (192px wide, 256px from sm) sliding left at about 37px/s on a linear CSS loop (`.marquee` in `globals.css`; the list is rendered twice and the track moves -50%, repeated until one copy holds 8 cards). The column edges fade out over 2rem with a mask. Motion stops on hover, on keyboard focus inside the row, and with a "Pausar / Reanudar" button (4px corners, Field Stroke border, 14px Ink Soft text, Pause/Play icon) beside "Ver todo". With reduced motion the row is static and scrolls by hand; the clone and the button are hidden.
- **Product card hover** (every store card): the photo scales to 1.03 over 500ms, the product's second photo (when it has one and is in stock) fades in over it, a Night Ink bar with white 12px semibold "Ver producto" and an arrow slides up from the photo's bottom edge (300ms ease-out; with reduced motion it only fades), and the name underlines. Keyboard focus shows the same state.
- **Cómo comprar:** a band padded 40px by 24px (56px by 40px from sm) with three steps, each under a Field Stroke top rule: a 36px Leaf serif numeral, a 16px semibold title (the threshold step's title in Flower Text), and a 14px Ink Soft line. The hero's secondary button scrolls here.
- **Empty states:** the empty cart and the order-sent page use a centered band with the 64px isotype above a serif heading; the empty order list uses the 56px isotype.

### Category Tiles
On the home, each category is a 3:4 photo (6px corners, Mist well; the isotype at 25% opacity when there is no photo) that scales to 103% on hover over 500ms, with its name in semibold and a Leaf arrow below; the arrow nudges right on hover.

### Product Card
A borderless link: a 4:5 photo on a Mist well with 6px corners that scales to 103% on hover over 500ms, then the product name (14px medium, underlined on hover), the wholesale price first (14px semibold Flower Text, "mayorista" in regular weight), and the retail price below (12px Ink Soft, "minorista"). A sold-out product dims its photo to 60% grayscale and carries a white 4px-corner "Agotado" tag in 12px Error semibold at the top left. An empty grid is a 6px Mist block with a centered Ink Soft line.

### Product Page
The gallery is a horizontal snap track of 4:5 photos in a 6px Mist well, with a white 4px-corner "n / N" count at the bottom right and a row of square thumbnails (4px corners, 2px Night Ink border on the current photo, the rest at 70% opacity). The info column runs: Leaf breadcrumb, serif title, then the prices as two rows between Hairline rules (retail 18px; wholesale 24px semibold Flower Text, labelled "Precio mayorista · N+ prendas"), a Flower Wash note with the per-garment saving, color and size variant chips, an 80px quantity field, and the buy bar.
- **Buy bar (`.buybar`):** below md it is fixed to the bottom of the screen: white, Hairline top rule, 12px by 16px, a status line (the chosen color, size, and quantity, or the product name, over the wholesale price in Flower Text; after adding, "Agregado al carrito." with a "Ver carrito" link in Flower Deep) beside the primary button. From md it sits inline and the button runs full width. The button reads "Elegí un talle" and stays disabled until a size is chosen. When a buy bar is on the page, the store footer gets 88px of bottom padding on phones so the bar never covers it (`.tienda:has(.buybar) footer` in `globals.css`).

### Store Notices
4px-corner blocks with 12px padding (12px by 16px on the product page), 14px text: "¡Precio mayorista aplicado!" in Flower Deep medium on Flower Wash; the product page's saving note and the inline "Agregado al carrito" in Flower Deep on Flower Wash; the not-yet-wholesale hint in ink on Mist; errors, the sold-out product block, and the cancelled-order line in Error on Error Wash; auth success in OK on OK Wash.

### Account Orders

Since the account refresh:
- **Header:** "Hola, {first name}" as the serif `h1` over a hairline rule. When there are orders, a stat row on the right shows Pedidos, Prendas compradas and En curso (24px semibold tabular; En curso in Leaf).
- **Order groups:** orders split into "En curso" (nuevo to enviado) and "Pedidos anteriores".
- **Card footer:** every card ends in a hairline footer with "Repetir pedido", an outline button with 4px corners (Night Ink border, RotateCcw icon). It refills the cart at today's prices, capped at today's stock, and then says how many units went in and how many were unavailable. Active orders add a Leaf "Consultar por WhatsApp" link.
- **Mis datos:** reads as a label/value record with an "Editar datos" outline button that swaps in the form. It opens straight into the form when a field is missing.
- **Empty state:** restates the wholesale rule.
Each order is a white card with 6px corners, a 1px Hairline border, and 20px padding: "Pedido #N" in semibold with the date at the right, the status track, then a disclosure under a Hairline rule that shows the units, the price type ("mayorista" in Flower Text medium), a Leaf "Ver detalle" link, and the total, opening onto the item lines.
- **Status track:** five steps (nuevo, confirmado, pagado, enviado, entregado) in equal columns joined by a 2px line, Leaf up to the current step and Hairline after it. Each step is a 12px circle with a 2px border: filled Leaf when done, white with a Leaf border at the current step, white with a Field Stroke border ahead. Labels are 11px (12px from sm): current in semibold ink, done in Leaf, ahead in Ink Soft. These dots are the store's only circles. A cancelled order shows an Error on Error Wash line instead of the track.
- **Side panel:** "Mis datos" in a Mist block with 6px corners and 20px padding, sticky from md, holding the profile form (4px fields, primary button) and a quiet Ink Soft sign-out link under a faint Field Stroke rule.

### Horizonte del día (signature)
A 56px-tall band in a white panel, mapping 00 to 24 h. Flat stripes: Night Ink 00 to 06, Leaf 06 to 07, Day 07 to 19, Leaf 19 to 20, Night Ink 20 to 24, 6px radius. Each order is a 3px tick 24px tall (Night Ink on day, Rail Text on night, Muted at 60% if cancelled) that grows to 36px on hover. New orders are 16px Flower Strong dots with a 3px white ring, sitting above the band, scaling to 125% on hover. A 2px Night Ink "ahora" line with an 11px bold time tag marks the current minute. Axis labels at 00, 06, 12, 18, 24 in 11px Ink Soft.

### Stat Strip
One white panel split into three columns by Hairline dividers. Each column: 14px medium Ink Soft label, a Display figure, a 14px Ink Soft sub-line. The new-orders figure turns Flower Strong only when the count is above zero.

### Image Library (panel)

Every photo uploaded to the store is shared. "Elegir de la librería" in the product editor's Fotos header, and "Librería" in a category's photo panel, open a native `<dialog>` (16px corners, white, Night Ink backdrop at 50%). It has a header with the title, a search by product or category, and a close button. The body is a 3/5-column grid of 4:5 thumbnails with 8px corners, each captioned with the first product that uses it.
- **Products:** pick several (2px Night Ink border plus a square check badge), then confirm with "Agregar N" in a footer. Photos the product already has are left out.
- **Categories:** one click picks the photo.

Storage files are deleted only when no product or category uses them any more.

The **Imágenes** screen (`/admin/imagenes`, in the rail after Stock) is the library's home. It lists every file in the bucket, unused ones included, newest first, as white 16px cards: a 4:5 photo, the products and categories that use it as links (up to 3, then "y N más"), and size and date. It has a search, underline tabs (Todas / En uso / Sin usar, the unused count in Flower Text), "Subir fotos" (Night Ink, 6px corners; files can also be dropped anywhere on the page) that uploads to `libreria/`, and a white action bar to mark unused photos (a "Sin usar" tag with a 3px checkbox) and delete them through an inline confirm with a focused Cancelar. Photos in use cannot be marked.

### Stock Grid (panel)

`/admin/stock` is organized by product, not as one row per variant. Each product is a white 16px-corner block with its name, an "Oculto en la tienda" tag when inactive (4px corners, mist), its unit total, and an "Editar" link. Inside sits a color × size grid of stock numbers: 48×40px cells with 6px corners and semibold tabular figures. A cell is white with a Hairline border when stocked, Flower Soft with Flower Ink text at the low-stock threshold or below, and Error Soft with Error text at 0. A dot marks a combination that does not exist, and the color column stays pinned while sizes scroll on phones. Search and filter results dim the cells that do not match to 35% instead of hiding them, so the grid keeps its shape. Filters are a live search plus underline tabs (Todo / Poco stock / Agotado) with counts, the low count in Flower Text and the out-of-stock count in Error.

Picking a cell outlines it in Night Ink and opens a sticky 360px side panel; on phones the panel sits above the grids and scrolls into view. The panel holds:
- A three-way segmented control on mist (Ingreso / Salida / Conteo, each with a one-line hint).
- A quantity field flanked by 44px square − / + buttons.
- A "Queda 12 → 17" preview whose result turns Flower Text at the threshold and Error at 0 or below.
- Preset reasons as a 2-column grid of 6px-corner options, with the selected one in Night Ink. The "Otro / Otra" reasons make the note mandatory.
- A full-width Night Ink submit with 6px corners that names its effect ("Sumar 5", "Restar 2", "Fijar en 12").
- The last 15 movements, as signed deltas in OK green or Error with the reason and date.

Each product header also has a "Vaciar stock" text action (PackageX icon, Error on hover). It opens an inline confirm in an Error Soft box: it states how many sizes and units go to 0, offers the exit reasons plus "Conteo de inventario" as 6px-corner options (Pérdida preselected), and has an optional note. The buttons are a red "Dejar N talles en 0" and a focused "Cancelar"; Escape also cancels. Every size gets its own logged movement.

The page uses no pill shapes.

## Do's and Don'ts

### Do:
- **Do** keep turquoise for what waits on a person: new orders, pending badges, low stock (The One Light Rule).
- **Do** put `flor` only behind Night Ink text; use `flor-fuerte` for turquoise figures and marks on white and `flor-texto` for turquoise sentences.
- **Do** in the store, use turquoise for the wholesale deal only: the wholesale price in Flower Text semibold, the cart count as a square Flower badge, the applied-wholesale notice in Flower Wash.
- **Do** set page titles as a plain `h1` inside `.panel`, and store headings as a plain `h1` or `h2` inside `.tienda`, so they pick up Libre Caslon Text 700; keep everything else in Hanken Grotesk.
- **Do** separate surfaces with tone (Mist ground and white panels in the panel; white ground and Mist bands in the store) and Hairline dividers.
- **Do** in the panel, use pills for actions, chips, status, and counts, and 8px to 16px radii for fields and containers.
- **Do** in the store, use 4px corners (`rounded-sm`) for controls and small blocks, 6px (`rounded-md`) for photos and containers, and underline tabs for filters; build buttons and fields from `store-ui.ts`.
- **Do** give every text field and selectable control on white a Field Stroke (`borde`) border; Hairline is for dividers, not controls.
- **Do** keep inputs at 16px text so phones do not zoom.
- **Do** use the white logotype from `public/brand/` on the ink rail (open and mobile) and the white isotype only on the collapsed desktop rail; in the store, the ink logotype in the header and hero, the 64px isotype in the empty-cart and order-sent bands, the 56px isotype in the empty order list, and the 96px logotype in the footer.

### Don't:
- **Don't** use turquoise for decoration, routine hovers, or primary buttons; primary actions are Night Ink.
- **Don't** add drop shadows to panels, buttons, or chips; the toggle knob is the only shadow.
- **Don't** use gradients, including in the Horizonte; its bands are flat with hard edges.
- **Don't** set section headings, figures, or labels in the serif.
- **Don't** add uppercase or letter-spaced labels, or kickers above titles.
- **Don't** color low-but-available stock red; red is for out of stock and errors only.
- **Don't** bring back the indigo and coral "Primera luz" palette or a gray admin with a blue accent.
- **Don't** use pill shapes anywhere in the store: no `rounded-full` buttons, chips, tabs, links, badges, or fields. The 12px order-track dots are the only circles.
- **Don't** turn the store back into a gray, neutral Tailwind shop with a black hero block, or fill store buttons with turquoise; store actions are Night Ink (WhatsApp is the one OK-green exception).
