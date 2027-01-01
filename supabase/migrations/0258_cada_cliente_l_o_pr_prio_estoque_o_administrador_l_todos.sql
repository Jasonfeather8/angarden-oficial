create policy market_stock_select on public.market_stock
for select to authenticated
using (is_admin() or tenant_id = current_tenant_id())