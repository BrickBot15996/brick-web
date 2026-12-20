-- EUR→RON rate for the donation site's Romanian prices. One row (id = 1), refreshed hourly by the apps/fx Worker
-- with the service role (BNR's published rate); the donate build and the browser only read it.
create table public.fx_rates (
  id int primary key default 1 check (id = 1),
  eur_ron numeric(8,4) not null check (eur_ron > 0),
  rate_date date not null,
  fetched_at timestamptz not null default now()
);
-- Seed so builds work before the Worker's first run.
insert into public.fx_rates (eur_ron, rate_date) values (5.3491, '2026-12-18');

alter table public.fx_rates enable row level security;
revoke all on public.fx_rates from anon, authenticated;
grant select (eur_ron, rate_date, fetched_at) on public.fx_rates to anon;
create policy fx_rates_public on public.fx_rates for select to anon using (true);
