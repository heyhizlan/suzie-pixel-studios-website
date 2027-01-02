-- Freebies of the month. Slot 0 is the mystery one, 1 to 4 are open from the first day. Past months stay, so nothing repeats until everything had a turn.
create table public.freebies (
  month date not null check (extract(day from month) = 1),
  slot smallint not null check (slot between 0 and 4),
  product_id uuid not null references public.products (id) on delete cascade,
  primary key (month, slot),
  unique (month, product_id)
);
create index freebies_product_idx on public.freebies (product_id);
alter table public.freebies enable row level security;
revoke all on public.freebies from anon, authenticated;
