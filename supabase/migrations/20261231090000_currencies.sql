-- Shoppers can see and pay in more than the store's own currency.
-- Exact prices in other currencies, in minor units: {"MYR": 1890}. Anything not listed is converted with the rate in site_settings.
alter table public.product_variants add column local_prices jsonb not null default '{}' check (jsonb_typeof(local_prices) = 'object');
grant select (local_prices) on public.product_variants to anon, authenticated;

-- How many units of the order's currency one unit of the store's currency was worth on that day. Reports divide by it, so totals add up.
alter table public.orders add column fx_rate numeric(14, 6) not null default 1 check (fx_rate > 0);

-- Units per 1 USD. A currency without a rate is not offered. Editable in Admin, Settings.
insert into public.site_settings (key, value) values ('currencies', '{"SGD":1.30,"MYR":4.16,"EUR":0.94}') on conflict (key) do nothing;

-- The terms said "in the store currency", which is no longer the whole story. Untouched if the owner reworded it.
update public.content_pages set body = replace(body, 'Prices are shown in the store currency.', 'Prices are shown in the currency picked in the shop, and that is the currency you pay in.') where slug = 'terms';
