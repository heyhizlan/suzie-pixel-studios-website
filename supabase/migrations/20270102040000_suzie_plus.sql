create table public.plus_signups (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  plan text not null check (plan in ('monthly','yearly','lifetime')),
  is_test boolean not null,
  signed_up_at timestamptz not null default now(),
  session_id text unique,
  closed boolean not null default false,
  product_ids uuid[]
);
create unique index plus_open_signup on public.plus_signups(user_id,is_test) where not closed;
alter table public.plus_signups enable row level security;
revoke all on public.plus_signups from anon, authenticated;
