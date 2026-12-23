-- Row Level Security.
-- Model: the browser never talks to these tables directly. The server reads customer data as the
-- `authenticated` role with the customer's id, so the policies below decide what comes back even if
-- application code has a bug. Tables without a policy are server-only.

-- Create the profile for every new sign-up. user_metadata is only used for the display name.
create function private.handle_new_user() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, email, first_name)
  values (new.id, coalesce(new.email, ''), left(coalesce(new.raw_user_meta_data ->> 'first_name', new.raw_user_meta_data ->> 'given_name', split_part(coalesce(new.raw_user_meta_data ->> 'full_name', ''), ' ', 1), ''), 80))
  on conflict (id) do nothing;
  return new;
end $$;
revoke execute on function private.handle_new_user() from public, anon, authenticated;
create trigger on_auth_user_created after insert on auth.users for each row execute function private.handle_new_user();

create function private.sync_user_email() returns trigger language plpgsql security definer set search_path = '' as $$
begin update public.profiles set email = coalesce(new.email, '') where id = new.id; return new; end $$;
revoke execute on function private.sync_user_email() from public, anon, authenticated;
create trigger on_auth_user_email_changed after update of email on auth.users for each row
  when (old.email is distinct from new.email) execute function private.sync_user_email();

do $$ declare t record; begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
    execute format('revoke all on public.%I from anon, authenticated', t.tablename);
  end loop;
end $$;
revoke all on all sequences in schema public from anon, authenticated;

-- Public catalogue: published rows only, and never internal columns (source, storage refs).
grant usage on schema extensions to anon, authenticated;
grant select on public.categories, public.product_categories, public.bundle_items, public.collections, public.collection_products to anon, authenticated;
grant select (id, kind, slug, name, short_description, description, status, publish_at, published_at, primary_category_id, format, dimensions, page_count,
  is_editable, software, whats_included, how_to_use, printing_instructions, license_note, faqs, age_groups, grade_levels, occasions, tags,
  is_featured, seo_title, seo_description) on public.products to anon, authenticated;
grant select (id, product_id, name, license_type, price_minor, sale_price_minor, sale_starts_at, sale_ends_at, currency, is_active) on public.product_variants to anon, authenticated;
grant select (id, product_id, position, url, alt, width, height, variants) on public.product_images to anon, authenticated;
create policy "visible categories" on public.categories for select to anon, authenticated using (is_visible);
create policy "published products" on public.products for select to anon, authenticated using (status = 'published' or (status = 'scheduled' and publish_at <= now()));
-- The sub-selects below run under the products policy, so "exists" already means "is live".
create policy "variants of published products" on public.product_variants for select to anon, authenticated
  using (is_active and exists (select 1 from public.products p where p.id = product_id));
create policy "images of published products" on public.product_images for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id));
create policy "categories of published products" on public.product_categories for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = product_id));
create policy "items of published bundles" on public.bundle_items for select to anon, authenticated
  using (exists (select 1 from public.products p where p.id = bundle_id));
create policy "published collections" on public.collections for select to anon, authenticated using (is_published);
create policy "items of published collections" on public.collection_products for select to anon, authenticated
  using (exists (select 1 from public.collections c where c.id = collection_id and c.is_published));

-- Customers: their own rows, read-only, apart from first name and wishlist.
grant select on public.profiles, public.marketing_consents, public.orders, public.order_items, public.entitlements, public.wishlists, public.reviews, public.refunds to authenticated;
grant select (id, order_id, status, amount_minor, currency, method_type, receipt_url, created_at) on public.payments to authenticated;
grant update (first_name) on public.profiles to authenticated;
grant insert, delete on public.wishlists to authenticated;

create policy "own profile" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "edit own name" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);
create policy "own consent" on public.marketing_consents for select to authenticated using ((select auth.uid()) = user_id);
create policy "own orders" on public.orders for select to authenticated using ((select auth.uid()) = user_id);
create policy "own order items" on public.order_items for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));
create policy "own payments" on public.payments for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));
create policy "own refunds" on public.refunds for select to authenticated
  using (exists (select 1 from public.orders o where o.id = order_id and o.user_id = (select auth.uid())));
create policy "own entitlements" on public.entitlements for select to authenticated using ((select auth.uid()) = user_id);
create policy "own reviews" on public.reviews for select to authenticated using ((select auth.uid()) = user_id);
create policy "own wishlist" on public.wishlists for select to authenticated using ((select auth.uid()) = user_id);
create policy "add to own wishlist" on public.wishlists for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "remove from own wishlist" on public.wishlists for delete to authenticated using ((select auth.uid()) = user_id);

-- Everything else (files, storage references, payment events, audit log, outbox, roles …) has RLS on and no policy:
-- only the server's own database role can read it.
