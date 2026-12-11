-- Esquema base del ecommerce Alba. Montos en ARS enteros.

create table categories (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  sort int not null default 0
);

create table products (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  description text not null default '',
  category_id uuid references categories on delete set null,
  price_retail int not null check (price_retail > 0),
  price_wholesale int not null check (price_wholesale > 0),
  images text[] not null default '{}',
  featured boolean not null default false,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references products on delete cascade,
  color text not null,
  size text not null,
  sku text unique,
  stock int not null default 0 check (stock >= 0),
  unique (product_id, color, size)
);
create index variants_product on variants (product_id);

create table customers (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users on delete set null,
  name text not null,
  phone text not null,
  email text,
  city text,
  type text not null default 'minorista' check (type in ('minorista', 'mayorista')),
  notes text,
  created_at timestamptz not null default now()
);
create unique index customers_guest_phone on customers (phone) where auth_user_id is null;

create sequence order_number_seq start 1001;

create table orders (
  id uuid primary key default gen_random_uuid(),
  number int not null unique default nextval('order_number_seq'),
  origin text not null check (origin in ('web', 'local')),
  status text not null check (status in ('nuevo', 'confirmado', 'pagado', 'enviado', 'entregado', 'cancelado')),
  customer_id uuid references customers,
  price_type text not null check (price_type in ('minorista', 'mayorista')),
  delivery_method text check (delivery_method in ('retiro', 'envio')),
  shipping_cost int not null default 0 check (shipping_cost >= 0),
  payment_method text check (payment_method in ('efectivo', 'transferencia', 'tarjeta', 'otro')),
  notes text,
  subtotal int not null,
  created_at timestamptz not null default now()
);
create index orders_customer on orders (customer_id);
create index orders_status on orders (status, created_at desc);

create table order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references orders on delete cascade,
  variant_id uuid references variants on delete set null,
  product_name text not null,
  color text not null,
  size text not null,
  quantity int not null check (quantity > 0),
  unit_price int not null
);
create index order_items_order on order_items (order_id);

create table stock_movements (
  id uuid primary key default gen_random_uuid(),
  variant_id uuid not null references variants on delete cascade,
  delta int not null,
  reason text not null check (reason in ('pedido', 'venta_local', 'cancelacion', 'ajuste')),
  order_id uuid references orders,
  note text,
  created_at timestamptz not null default now()
);
create index stock_movements_variant on stock_movements (variant_id, created_at desc);

create table admins (
  user_id uuid primary key references auth.users on delete cascade
);

create table settings (
  id int primary key default 1 check (id = 1),
  wholesale_min_qty int not null default 12 check (wholesale_min_qty > 0),
  whatsapp_number text not null default '',
  store_name text not null default 'Alba',
  low_stock_threshold int not null default 3 check (low_stock_threshold >= 0)
);
insert into settings default values;
