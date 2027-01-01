create trigger market_stock_set_updated_at
before update on public.market_stock
for each row execute function public.set_updated_at()