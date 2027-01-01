create trigger market_items_normalizar_estoque
before insert or update on public.market_items
for each row execute function public.normalizar_estoque_do_item()