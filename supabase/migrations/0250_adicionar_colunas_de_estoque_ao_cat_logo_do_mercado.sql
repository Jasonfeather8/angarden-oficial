alter table public.market_items
  add column if not exists estoque_inicial integer not null default 50,
  add column if not exists is_unico boolean not null default false,
  add column if not exists reposicao_dias integer not null default 3