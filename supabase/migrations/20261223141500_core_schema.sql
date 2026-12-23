-- Suzie Pixel Studio: core schema
-- Money is always an integer in minor units next to an ISO currency code.
create schema if not exists extensions;
create extension if not exists pg_trgm with schema extensions;
create schema if not exists private;
revoke all on schema private from public;

create function private.touch_updated_at() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at = now(); return new; end $$;

-- ── people ────────────────────────────────────────────────────────────────
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  first_name text not null default '' check (char_length(first_name) <= 80),
  stripe_customer_id text unique,
  terms_accepted_at timestamptz,
  deletion_requested_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index profiles_email_idx on public.profiles (lower(email));

create table public.user_roles (
  user_id uuid not null references public.profiles (id) on delete cascade,
  role text not null check (role in ('owner', 'manager', 'support')),
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table public.marketing_consents (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  user_id uuid references public.profiles (id) on delete set null,
  status text not null default 'subscribed' check (status in ('subscribed', 'unsubscribed')),
  source text not null,
  consent_text text not null,
  consented_at timestamptz not null default now(),
  unsubscribed_at timestamptz,
  unsubscribe_token uuid not null default gen_random_uuid() unique
);
create unique index marketing_consents_email_key on public.marketing_consents (lower(email));
create index marketing_consents_user_idx on public.marketing_consents (user_id);

-- ── catalogue ─────────────────────────────────────────────────────────────
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid references public.categories (id) on delete set null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  short_name text,
  description text not null default '',
  sticker text,
  position int not null default 0,
  is_visible boolean not null default true,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (parent_id is null or parent_id <> id)
);
create index categories_parent_idx on public.categories (parent_id);

-- Bundles are products with kind = 'bundle' so carts, orders, SEO and entitlements share one path.
create table public.products (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'single' check (kind in ('single', 'bundle')),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  sku text unique,
  name text not null check (char_length(name) between 1 and 200),
  short_description text not null default '',
  description text not null default '',
  status text not null default 'draft' check (status in ('draft', 'scheduled', 'published', 'archived')),
  publish_at timestamptz,
  published_at timestamptz,
  primary_category_id uuid references public.categories (id) on delete set null,
  format text not null default 'PDF',
  dimensions text,
  page_count int check (page_count > 0),
  is_editable boolean not null default false,
  software text,
  whats_included text[] not null default '{}',
  how_to_use text not null default '',
  printing_instructions text not null default '',
  license_note text not null default '',
  faqs jsonb not null default '[]',
  age_groups text[] not null default '{}',
  grade_levels text[] not null default '{}',
  occasions text[] not null default '{}',
  tags text[] not null default '{}',
  is_featured boolean not null default false,
  featured_rank int not null default 0,
  image_fit text not null default 'contain' check (image_fit in ('contain', 'cover')),
  image_focus text not null default '50% 50%',
  image_background text,
  seo_title text,
  seo_description text,
  source jsonb not null default '{}',
  search_text text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status <> 'scheduled' or publish_at is not null)
);
create index products_status_idx on public.products (status, published_at desc);
create index products_category_idx on public.products (primary_category_id);
create index products_search_idx on public.products using gin (search_text extensions.gin_trgm_ops);
comment on column public.products.source is 'Original import data (e.g. the Etsy title, tags, materials). Never shown on the storefront.';

create function private.products_search_text() returns trigger language plpgsql set search_path = '' as $$
begin
  new.search_text = lower(concat_ws(' ', new.name, array_to_string(new.tags, ' '), array_to_string(new.occasions, ' '),
    array_to_string(new.grade_levels, ' '), new.format, new.short_description));
  if new.status = 'published' and new.published_at is null then new.published_at = now(); end if;
  return new;
end $$;
create trigger products_search before insert or update on public.products for each row execute function private.products_search_text();

create table public.product_variants (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  name text not null default 'Personal and classroom',
  license_type text not null default 'personal' check (license_type in ('personal', 'extended')),
  price_minor int not null check (price_minor >= 0),
  sale_price_minor int check (sale_price_minor >= 0),
  sale_starts_at timestamptz,
  sale_ends_at timestamptz,
  currency char(3) not null default 'USD' check (currency = upper(currency)),
  is_active boolean not null default true,
  position int not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (product_id, license_type),
  check (sale_price_minor is null or sale_price_minor < price_minor),
  check (sale_ends_at is null or sale_starts_at is null or sale_ends_at > sale_starts_at)
);

create table public.product_categories (
  product_id uuid not null references public.products (id) on delete cascade,
  category_id uuid not null references public.categories (id) on delete cascade,
  primary key (product_id, category_id)
);
create index product_categories_category_idx on public.product_categories (category_id);

create table public.product_images (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  position int not null default 0,
  url text not null,
  alt text not null default '',
  width int not null check (width > 0),
  height int not null check (height > 0),
  variants jsonb not null default '[]',
  fit text check (fit in ('contain', 'cover')),
  focus text,
  background text,
  needs_replacement boolean not null default false,
  source_url text,
  created_at timestamptz not null default now()
);
create index product_images_product_idx on public.product_images (product_id, position);
comment on column public.product_images.needs_replacement is 'Flag for artwork that carries an Etsy watermark or URL. Artwork is never altered automatically.';

create table public.product_files (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  label text not null,
  kind text not null default 'file' check (kind in ('file', 'link')),
  instructions text not null default '',
  position int not null default 0,
  created_at timestamptz not null default now()
);
create index product_files_product_idx on public.product_files (product_id, position);

create table public.product_file_versions (
  id uuid primary key default gen_random_uuid(),
  product_file_id uuid not null references public.product_files (id) on delete cascade,
  version int not null check (version > 0),
  provider text not null check (provider in ('google_drive', 'r2', 'demo', 'external_link')),
  storage_ref text not null,
  file_name text not null,
  mime_type text not null default 'application/pdf',
  size_bytes bigint,
  is_current boolean not null default true,
  status text not null default 'unchecked' check (status in ('unchecked', 'ok', 'missing', 'error')),
  status_message text,
  checked_at timestamptz,
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now(),
  unique (product_file_id, version)
);
create unique index product_file_versions_current on public.product_file_versions (product_file_id) where is_current;
comment on column public.product_file_versions.storage_ref is 'PRIVATE. Internal storage reference; never returned to a browser.';

create table public.bundle_items (
  bundle_id uuid not null references public.products (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  position int not null default 0,
  primary key (bundle_id, product_id),
  check (bundle_id <> product_id)
);
create index bundle_items_product_idx on public.bundle_items (product_id);

create table public.collections (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  name text not null,
  tagline text not null default '',
  description text not null default '',
  tint text not null default '#E3E8FF',
  is_published boolean not null default false,
  position int not null default 0,
  seo_title text,
  seo_description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.collection_products (
  collection_id uuid not null references public.collections (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  position int not null default 0,
  primary key (collection_id, product_id)
);
create index collection_products_product_idx on public.collection_products (product_id);

create table public.slug_redirects (
  from_path text primary key,
  to_path text not null,
  created_at timestamptz not null default now(),
  check (from_path <> to_path)
);

-- ── cart, discounts ───────────────────────────────────────────────────────
create table public.discount_codes (
  id uuid primary key default gen_random_uuid(),
  code text,
  description text not null default '',
  kind text not null check (kind in ('percent', 'fixed')),
  value int not null check (value > 0),
  is_automatic boolean not null default false,
  is_active boolean not null default true,
  min_subtotal_minor int not null default 0 check (min_subtotal_minor >= 0),
  starts_at timestamptz,
  ends_at timestamptz,
  max_redemptions int check (max_redemptions > 0),
  per_customer_limit int check (per_customer_limit > 0),
  scope text not null default 'all' check (scope in ('all', 'categories', 'products')),
  category_ids uuid[] not null default '{}',
  product_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (kind <> 'percent' or value <= 100),
  check (is_automatic or code is not null)
);
create unique index discount_codes_code_key on public.discount_codes (upper(code)) where code is not null;

create table public.carts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references public.profiles (id) on delete cascade,
  guest_token_hash text unique,
  discount_code text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (user_id is not null or guest_token_hash is not null)
);
-- Digital goods: one line per licence, so there is no quantity to get wrong.
create table public.cart_items (
  cart_id uuid not null references public.carts (id) on delete cascade,
  variant_id uuid not null references public.product_variants (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (cart_id, variant_id)
);
create index cart_items_variant_idx on public.cart_items (variant_id);

-- ── orders, payments ──────────────────────────────────────────────────────
create sequence public.order_number_seq start 10001;
create table public.orders (
  id uuid primary key default gen_random_uuid(),
  number text not null unique default 'SPS-' || nextval('public.order_number_seq'),
  user_id uuid references public.profiles (id) on delete set null,
  email text not null,
  customer_name text not null default '',
  status text not null default 'pending' check (status in
    ('pending', 'processing', 'paid', 'failed', 'cancelled', 'partially_refunded', 'refunded', 'disputed')),
  currency char(3) not null,
  subtotal_minor int not null check (subtotal_minor >= 0),
  discount_minor int not null default 0 check (discount_minor >= 0),
  tax_minor int not null default 0 check (tax_minor >= 0),
  total_minor int not null check (total_minor >= 0),
  refunded_minor int not null default 0 check (refunded_minor >= 0),
  discount_id uuid references public.discount_codes (id) on delete set null,
  discount_snapshot jsonb,
  is_test boolean not null default true,
  needs_review boolean not null default false,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (discount_minor <= subtotal_minor)
);
create index orders_user_idx on public.orders (user_id, created_at desc);
create index orders_status_idx on public.orders (status, created_at desc);
create index orders_discount_idx on public.orders (discount_id);

-- Purchase-time snapshot: an order never changes when a product is edited or archived.
create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  product_id uuid references public.products (id) on delete set null,
  variant_id uuid references public.product_variants (id) on delete set null,
  kind text not null,
  product_name text not null,
  product_slug text not null,
  variant_name text not null,
  license_type text not null,
  image_url text,
  unit_price_minor int not null check (unit_price_minor >= 0),
  list_price_minor int not null check (list_price_minor >= 0),
  discount_minor int not null default 0 check (discount_minor >= 0),
  total_minor int not null check (total_minor >= 0),
  refunded_minor int not null default 0,
  currency char(3) not null,
  bundle_snapshot jsonb,
  unique (order_id, variant_id)
);
create index order_items_order_idx on public.order_items (order_id);
create index order_items_product_idx on public.order_items (product_id);
create index order_items_variant_idx on public.order_items (variant_id);

create table public.order_events (
  id bigint generated always as identity primary key,
  order_id uuid not null references public.orders (id) on delete cascade,
  type text not null,
  message text not null,
  actor_id uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index order_events_order_idx on public.order_events (order_id, id);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  provider text not null check (provider in ('stripe', 'demo', 'none')),
  checkout_session_id text unique,
  payment_intent_id text unique,
  status text not null default 'created' check (status in ('created', 'processing', 'succeeded', 'failed', 'expired', 'refunded', 'partially_refunded', 'disputed')),
  amount_minor int not null,
  -- Settlement can be in another currency than the order (a Malaysian account settles in MYR).
  settled_gross_minor int,
  settled_fee_minor int,
  settled_net_minor int,
  settled_currency char(3),
  currency char(3) not null,
  method_type text,
  receipt_url text,
  last_error text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index payments_order_idx on public.payments (order_id);

-- One row per provider event id: the primary key is what makes webhooks idempotent.
create table public.payment_events (
  id text primary key,
  provider text not null,
  type text not null,
  status text not null default 'received' check (status in ('received', 'processed', 'ignored', 'failed')),
  attempts int not null default 1,
  error text,
  order_id uuid references public.orders (id) on delete set null,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz
);
create index payment_events_order_idx on public.payment_events (order_id);

create table public.refunds (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references public.orders (id) on delete cascade,
  provider_refund_id text unique,
  amount_minor int not null check (amount_minor > 0),
  currency char(3) not null,
  reason text not null default '',
  status text not null default 'pending' check (status in ('pending', 'succeeded', 'failed')),
  order_item_ids uuid[] not null default '{}',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index refunds_order_idx on public.refunds (order_id);

create table public.discount_redemptions (
  id uuid primary key default gen_random_uuid(),
  discount_id uuid not null references public.discount_codes (id) on delete cascade,
  order_id uuid not null unique references public.orders (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  amount_minor int not null,
  created_at timestamptz not null default now()
);
create index discount_redemptions_discount_idx on public.discount_redemptions (discount_id, user_id);

-- ── fulfilment ────────────────────────────────────────────────────────────
create table public.entitlements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  license_type text not null default 'personal',
  source text not null check (source in ('purchase', 'bundle', 'free', 'admin')),
  order_id uuid references public.orders (id) on delete cascade,
  order_item_id uuid references public.order_items (id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'suspended', 'revoked')),
  status_reason text,
  granted_at timestamptz not null default now(),
  revoked_at timestamptz,
  check (source not in ('purchase', 'bundle') or order_item_id is not null)
);
-- A purchase can only ever unlock a product once, however many times a webhook is delivered.
create unique index entitlements_order_item_key on public.entitlements (order_item_id, product_id) where order_item_id is not null;
create unique index entitlements_free_key on public.entitlements (user_id, product_id) where source = 'free';
create index entitlements_user_idx on public.entitlements (user_id, status, product_id);
create index entitlements_product_idx on public.entitlements (product_id);
create index entitlements_order_idx on public.entitlements (order_id);

create table public.download_logs (
  id bigint generated always as identity primary key,
  user_id uuid references public.profiles (id) on delete set null,
  product_id uuid references public.products (id) on delete set null,
  product_file_id uuid references public.product_files (id) on delete set null,
  version int,
  outcome text not null check (outcome in ('started', 'denied', 'rate_limited', 'missing', 'error')),
  ip_hash text,
  created_at timestamptz not null default now()
);
create index download_logs_user_idx on public.download_logs (user_id, created_at desc);
create index download_logs_product_idx on public.download_logs (product_id, created_at desc);
create index download_logs_file_idx on public.download_logs (product_file_id);

-- ── customer extras ───────────────────────────────────────────────────────
create table public.wishlists (
  user_id uuid not null references public.profiles (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);
create index wishlists_product_idx on public.wishlists (product_id);

create table public.reviews (
  id uuid primary key default gen_random_uuid(),
  product_id uuid not null references public.products (id) on delete cascade,
  user_id uuid references public.profiles (id) on delete set null,
  display_name text not null,
  rating int not null check (rating between 1 and 5),
  body text not null default '' check (char_length(body) <= 2000),
  status text not null default 'pending' check (status in ('pending', 'published', 'hidden')),
  created_at timestamptz not null default now(),
  unique (product_id, user_id)
);
create index reviews_user_idx on public.reviews (user_id);

-- ── content, operations ───────────────────────────────────────────────────
create table public.homepage_sections (
  key text primary key,
  position int not null,
  is_visible boolean not null default true,
  content jsonb not null default '{}',
  updated_at timestamptz not null default now()
);
create table public.site_settings (
  key text primary key,
  value jsonb not null,
  updated_at timestamptz not null default now()
);
create table public.content_pages (
  slug text primary key,
  kind text not null default 'page' check (kind in ('page', 'article')),
  title text not null,
  excerpt text not null default '',
  body text not null default '',
  is_published boolean not null default true,
  needs_review boolean not null default false,
  seo_title text,
  seo_description text,
  published_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.admin_audit_logs (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles (id) on delete set null,
  actor_email text not null,
  action text not null,
  entity text not null,
  entity_id text,
  summary text not null default '',
  created_at timestamptz not null default now()
);
create index admin_audit_logs_created_idx on public.admin_audit_logs (created_at desc);
create index admin_audit_logs_actor_idx on public.admin_audit_logs (actor_id);

create table public.import_batches (
  id uuid primary key default gen_random_uuid(),
  file_name text not null,
  mapping jsonb not null default '{}',
  created_by uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create table public.import_rows (
  id uuid primary key default gen_random_uuid(),
  batch_id uuid not null references public.import_batches (id) on delete cascade,
  row_number int not null,
  title text not null default '',
  status text not null check (status in ('imported', 'skipped', 'failed')),
  message text not null default '',
  product_id uuid references public.products (id) on delete set null,
  raw jsonb not null default '{}',
  image_urls text[] not null default '{}',
  images_done int not null default 0,
  image_error text,
  unique (batch_id, row_number)
);
create index import_rows_product_idx on public.import_rows (product_id);

-- First-party, cookieless counts. visitor_day is a salted hash that changes every day.
create table public.analytics_events (
  id bigint generated always as identity primary key,
  name text not null,
  visitor_day text not null,
  product_id uuid references public.products (id) on delete set null,
  source text,
  created_at timestamptz not null default now()
);
create index analytics_events_created_idx on public.analytics_events (created_at, name);
create index analytics_events_product_idx on public.analytics_events (product_id);

create table public.rate_limits (
  key text primary key,
  window_start timestamptz not null default now(),
  hits int not null default 1
);

create table public.email_outbox (
  id uuid primary key default gen_random_uuid(),
  dedupe_key text not null unique,
  template text not null,
  recipient text not null,
  subject text not null,
  html text not null,
  text text not null,
  status text not null default 'queued' check (status in ('queued', 'sent', 'failed')),
  attempts int not null default 0,
  error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz
);
create index email_outbox_status_idx on public.email_outbox (status, created_at);

do $$ declare t text; begin
  foreach t in array array['profiles','categories','products','product_variants','collections','discount_codes','carts','orders','payments','homepage_sections','site_settings','content_pages'] loop
    execute format('create trigger touch before update on public.%I for each row execute function private.touch_updated_at()', t);
  end loop;
end $$;
