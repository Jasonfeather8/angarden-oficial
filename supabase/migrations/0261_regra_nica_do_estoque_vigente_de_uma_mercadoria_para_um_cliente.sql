create or replace function public.estoque_do_item(p_item_id text, p_tenant_id uuid)
returns integer
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  v_item public.market_items;
  v_estoque public.market_stock;
begin
  if p_tenant_id is not null
     and p_tenant_id is distinct from public.current_tenant_id()
     and not (public.is_admin() or public.is_privileged()) then
    raise exception 'Sem permissão para consultar o estoque deste cliente.';
  end if;

  select * into v_item from public.market_items m where m.id = p_item_id;
  if v_item.id is null then
    return 0;
  end if;

  if p_tenant_id is not null then
    select * into v_estoque from public.market_stock s
     where s.tenant_id = p_tenant_id and s.item_id = p_item_id;
  end if;

  -- Peça única: existe uma só no cliente e não há reposição automática.
  if v_item.is_unico then
    return coalesce(v_estoque.quantidade, v_item.estoque_inicial);
  end if;

  -- Sem registro de consumo, o cliente enxerga o estoque inicial cheio.
  if v_estoque.tenant_id is null then
    return v_item.estoque_inicial;
  end if;

  -- Passado o prazo, o estoque volta ao inicial — nunca abaixo do que já havia.
  if now() >= v_estoque.ultima_reposicao + make_interval(days => v_item.reposicao_dias) then
    return greatest(v_estoque.quantidade, v_item.estoque_inicial);
  end if;

  return v_estoque.quantidade;
end;
$$