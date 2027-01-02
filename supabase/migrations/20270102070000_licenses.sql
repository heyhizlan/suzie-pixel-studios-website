-- One row per printable and project. A customer registers one before downloading, and another for every new project.
create table public.licenses (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  user_id uuid not null references public.profiles (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete restrict,
  project text not null check (char_length(project) between 1 and 80),
  license_type text not null check (license_type in ('personal', 'extended')),
  created_at timestamptz not null default now()
);
create unique index licenses_project_key on public.licenses (user_id, product_id, lower(project));
create index licenses_product_idx on public.licenses (product_id);

alter table public.licenses enable row level security;
revoke all on public.licenses from anon, authenticated;
grant select on public.licenses to authenticated;
create policy "own licenses" on public.licenses for select to authenticated using ((select auth.uid()) = user_id);
