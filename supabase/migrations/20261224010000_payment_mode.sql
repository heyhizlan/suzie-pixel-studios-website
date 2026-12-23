-- Test and live payments can both be set up. The owner switches between them in Admin, Settings. It starts on test.
insert into public.site_settings (key, value) values ('payments', '{"mode":"test"}') on conflict (key) do nothing;

-- A Stripe customer made in test mode does not exist in live mode, so each one gets its own column.
alter table public.profiles add column stripe_test_customer_id text unique;
