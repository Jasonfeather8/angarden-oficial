create or replace function public.comprar_do_mercado(p_character_id text, p_itens jsonb)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_rem public.characters;
  v_ficha public.fichas;
  v_item public.market_items;
  v_estoque public.market_stock;
  v_pedido jsonb;
  v_item_id text;
  v_qtd numeric;
  v_lote numeric;
  v_linha numeric;
  v_total numeric := 0;
  v_disp integer;
  v_lidas text[] := array[]::text[];
  v_baixadas text[] := array[]::text[];
  v_linhas jsonb := '[]'::jsonb;
  v_dinheiro numeric;
  v_saldo numeric;
begin
  if auth.uid() is null then
    raise exception 'Sessão inválida.';
  end if;

  if p_itens is null or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) = 0 then
    raise exception 'Selecione ao menos um item para comprar.';
  end if;

  select * into v_rem from public.characters c where c.id = p_character_id;
  if v_rem.id is null then
    raise exception 'Personagem não encontrado.';
  end if;
  if not (
    v_rem.created_by = auth.uid()
    or public.is_admin()
    or (public.is_mestre() and v_rem.tenant_id = public.current_tenant_id())
  ) then
    raise exception 'Você só pode comprar para os seus personagens.';
  end if;

  select * into v_ficha from public.fichas f where f.character_id = p_character_id for update;
  if v_ficha.character_id is null then
    raise exception 'Ficha não encontrada.';
  end if;
  if not (public.is_admin() or public.is_mestre()) and not v_ficha.pode_comprar then
    raise exception 'Este personagem está impedido de comprar no Mercado.';
  end if;

  -- 1ª passada: confere item, acesso à seção e estoque, e fecha o custo total.
  for v_pedido in select * from jsonb_array_elements(p_itens) loop
    v_item_id := coalesce(v_pedido ->> 'itemId', v_pedido ->> 'item_id', '');
    if v_item_id = '' then
      raise exception 'Item inválido na compra.';
    end if;
    if v_item_id = any(v_lidas) then
      continue;
    end if;
    v_lidas := v_lidas || v_item_id;

    select * into v_item from public.market_items m where m.id = v_item_id;
    if v_item.id is null then
      raise exception 'Mercadoria não encontrada no catálogo.';
    end if;

    if not (public.is_admin() or public.is_mestre()) then
      if v_item.is_epico and not v_ficha.acesso_mercado_epico then
        raise exception 'O personagem não tem acesso ao Arsenal Épico para comprar %.', v_item.nome;
      end if;
      if left(v_item.categoria, 7) = 'arcano_' and not coalesce(v_ficha.acesso_mercado_arcano, true) then
        raise exception 'O personagem não tem acesso ao Mercado Arcano para comprar %.', v_item.nome;
      end if;
    end if;

    v_qtd := greatest(1, coalesce(public.safe_numeric(v_pedido ->> 'quantidade'), 1));
    v_lote := case when v_item.categoria = 'mercado_progeteis' then 12 else 1 end;

    v_disp := public.estoque_do_item(v_item_id, v_ficha.tenant_id);
    if v_disp < v_qtd then
      raise exception 'Estoque insuficiente para %: restam % unidades.', v_item.nome, v_disp;
    end if;

    v_total := v_total + round(coalesce(v_item.preco, 0) * v_qtd / v_lote, 2);
  end loop;

  v_total := round(v_total, 2);
  v_dinheiro := coalesce(public.safe_numeric(v_ficha.dados -> 'recursos' ->> 'dinheiro'), 0);
  if v_dinheiro < v_total then
    raise exception 'Saldo insuficiente: o personagem possui % Moedas e a compra custa %.', v_dinheiro, v_total;
  end if;

  -- 2ª passada: baixa o estoque sob trava e entrega as unidades no inventário.
  for v_pedido in select * from jsonb_array_elements(p_itens) loop
    v_item_id := coalesce(v_pedido ->> 'itemId', v_pedido ->> 'item_id', '');
    if v_item_id = '' or v_item_id = any(v_baixadas) then
      continue;
    end if;
    v_baixadas := v_baixadas || v_item_id;

    select * into v_item from public.market_items m where m.id = v_item_id;
    v_qtd := greatest(1, coalesce(public.safe_numeric(v_pedido ->> 'quantidade'), 1));
    v_lote := case when v_item.categoria = 'mercado_progeteis' then 12 else 1 end;
    v_linha := round(coalesce(v_item.preco, 0) * v_qtd / v_lote, 2);

    insert into public.market_stock (tenant_id, item_id, quantidade, ultima_reposicao, updated_by)
    values (v_ficha.tenant_id, v_item_id, v_item.estoque_inicial, now(), auth.uid())
    on conflict (tenant_id, item_id) do nothing;

    select * into v_estoque from public.market_stock s
     where s.tenant_id = v_ficha.tenant_id and s.item_id = v_item_id
     for update;

    -- Relê o disponível já com a linha travada: duas compras simultâneas não vendem a mesma unidade.
    v_disp := public.estoque_do_item(v_item_id, v_ficha.tenant_id);
    if v_disp < v_qtd then
      raise exception 'Estoque insuficiente para %: restam % unidades.', v_item.nome, v_disp;
    end if;

    update public.market_stock s
       set quantidade = greatest(0, v_disp - v_qtd),
           ultima_reposicao = case
             when not v_item.is_unico
              and now() >= v_estoque.ultima_reposicao + make_interval(days => v_item.reposicao_dias)
               then now()
             else v_estoque.ultima_reposicao
           end,
           updated_by = auth.uid()
     where s.tenant_id = v_ficha.tenant_id and s.item_id = v_item_id;

    if v_item.is_unico then
      update public.market_stock s
         set comprado_por = p_character_id, comprado_em = now()
       where s.tenant_id = v_ficha.tenant_id and s.item_id = v_item_id;
    end if;

    perform public.adicionar_item_na_ficha(p_character_id, v_item_id, v_qtd);

    v_linhas := v_linhas || jsonb_build_array(jsonb_build_object(
      'itemId', v_item_id,
      'nome', v_item.nome,
      'quantidade', v_qtd,
      'unitario', round(coalesce(v_item.preco, 0) / v_lote, 2),
      'total', v_linha
    ));
  end loop;

  v_saldo := public.creditar_dinheiro_na_ficha(p_character_id, -v_total);

  -- A ficha gravada volta para a tela: a compra não exige uma releitura depois.
  select * into v_ficha from public.fichas f where f.character_id = p_character_id;

  return jsonb_build_object(
    'total', v_total,
    'saldo', coalesce(v_saldo, 0),
    'linhas', v_linhas,
    'ficha', to_jsonb(v_ficha)
  );
end;
$$