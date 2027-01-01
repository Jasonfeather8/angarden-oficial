create or replace function public.definir_estoque_do_mercado(p_item_id text, p_quantidade integer, p_tenant_id uuid default null)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_item public.market_items;
  v_tenant uuid := coalesce(p_tenant_id, public.current_tenant_id());
  v_qtd integer;
begin
  if auth.uid() is null then
    raise exception 'Sessão inválida.';
  end if;

  if v_tenant is null then
    raise exception 'Escolha o cliente cujo estoque será ajustado.';
  end if;

  if not (public.is_admin() or (public.is_mestre() and v_tenant = public.current_tenant_id())) then
    raise exception 'Somente o Mestre da mesa ou o Administrador ajustam o estoque do Mercado.';
  end if;

  select * into v_item from public.market_items m where m.id = p_item_id;
  if v_item.id is null then
    raise exception 'Mercadoria não encontrada no catálogo.';
  end if;

  -- Sem quantidade informada, o estoque volta ao inicial (reabastecimento).
  if p_quantidade is null then
    v_qtd := v_item.estoque_inicial;
  else
    v_qtd := least(greatest(p_quantidade, 0), v_item.estoque_inicial);
  end if;

  insert into public.market_stock (tenant_id, item_id, quantidade, ultima_reposicao, updated_by)
  values (v_tenant, p_item_id, v_qtd, now(), auth.uid())
  on conflict (tenant_id, item_id) do update
    set quantidade = excluded.quantidade,
        ultima_reposicao = excluded.ultima_reposicao,
        updated_by = excluded.updated_by,
        -- Estoque cheio devolve a peça única à vitrine e apaga o registro do comprador.
        comprado_por = case when excluded.quantidade >= v_item.estoque_inicial then null else public.market_stock.comprado_por end,
        comprado_em = case when excluded.quantidade >= v_item.estoque_inicial then null else public.market_stock.comprado_em end;

  return jsonb_build_object(
    'itemId', p_item_id,
    'tenantId', v_tenant,
    'quantidade', v_qtd,
    'estoqueInicial', v_item.estoque_inicial,
    'isUnico', v_item.is_unico
  );
end;
$$