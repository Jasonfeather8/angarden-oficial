create or replace function public.devolver_item_ao_estoque(p_tenant_id uuid, p_item_id text, p_quantidade numeric)
returns integer
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_item public.market_items;
  v_estoque public.market_stock;
  v_disp integer;
  v_qtd integer := greatest(0, floor(coalesce(p_quantidade, 0)));
  v_nova integer;
begin
  select * into v_item from public.market_items m where m.id = p_item_id;
  if v_item.id is null or v_qtd = 0 then
    return null;
  end if;

  insert into public.market_stock (tenant_id, item_id, quantidade, ultima_reposicao)
  values (p_tenant_id, p_item_id, v_item.estoque_inicial, now())
  on conflict (tenant_id, item_id) do nothing;

  select * into v_estoque from public.market_stock s
   where s.tenant_id = p_tenant_id and s.item_id = p_item_id
   for update;

  v_disp := public.estoque_do_item(p_item_id, p_tenant_id);
  v_nova := least(v_item.estoque_inicial, v_disp + v_qtd);

  update public.market_stock s
     set quantidade = v_nova,
         ultima_reposicao = case
           when not v_item.is_unico
            and now() >= s.ultima_reposicao + make_interval(days => v_item.reposicao_dias)
             then now()
           else s.ultima_reposicao
         end,
         -- A peça única volta à vitrine quando retorna ao estoque.
         comprado_por = case when v_item.is_unico and v_nova >= v_item.estoque_inicial then null else s.comprado_por end,
         comprado_em = case when v_item.is_unico and v_nova >= v_item.estoque_inicial then null else s.comprado_em end
   where s.tenant_id = p_tenant_id and s.item_id = p_item_id;

  return v_nova;
end;
$$