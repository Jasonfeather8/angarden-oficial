alter table public.market_items
  add constraint market_items_estoque_inicial_check check (estoque_inicial >= 0),
  add constraint market_items_reposicao_dias_check check (reposicao_dias >= 1)