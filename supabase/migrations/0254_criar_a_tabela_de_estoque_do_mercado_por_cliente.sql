create table if not exists public.market_stock (
  tenant_id uuid not null references public.tenants(id) on delete cascade,
  item_id text not null references public.market_items(id) on delete cascade,
  quantidade integer not null default 0,
  ultima_reposicao timestamp with time zone not null default now(),
  comprado_por text references public.characters(id) on delete set null,
  comprado_em timestamp with time zone,
  updated_at timestamp with time zone not null default now(),
  updated_by uuid references public.profiles(id) on delete set null,
  constraint market_stock_pkey primary key (tenant_id, item_id),
  constraint market_stock_quantidade_check check (quantidade >= 0)
)