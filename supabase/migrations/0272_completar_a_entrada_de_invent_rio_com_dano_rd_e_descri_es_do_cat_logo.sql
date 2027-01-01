create or replace function public.adicionar_item_na_ficha(p_character_id text, p_item_id text, p_quantidade numeric)
returns void
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_item public.market_items;
  v_inventario jsonb;
  v_novo jsonb;
  v_indice integer;
  v_qtd numeric := greatest(1, coalesce(p_quantidade, 1));
  v_descricao text;
begin
  select * into v_item from public.market_items m where m.id = p_item_id;
  if v_item.id is null then
    raise exception 'Mercadoria não encontrada no catálogo.';
  end if;

  -- A entrada do inventário espelha a compra no Mercado: campos extras de `dados`
  -- somados às colunas tipadas do catálogo, sem repetir chaves nulas.
  v_descricao := coalesce(
    nullif(v_item.dados ->> 'citacao', ''),
    nullif(v_item.descricao, ''),
    nullif(concat_ws(' - ', v_item.material, v_item.efeito), ''),
    nullif(v_item.material, ''),
    'Item adquirido no mercado'
  );

  v_novo := jsonb_strip_nulls(
    coalesce(v_item.dados, '{}'::jsonb) || jsonb_build_object(
      'id', 'inv-' || replace(gen_random_uuid()::text, '-', ''),
      'item', v_item.nome,
      'nome', v_item.nome,
      'quantidade', v_qtd,
      'peso', coalesce(v_item.peso, 0),
      'preco', coalesce(v_item.preco, 0),
      'categoria', v_item.categoria,
      'icone_tipo', v_item.icone_tipo,
      'is_epico', coalesce(v_item.is_epico, false),
      'is_raro', coalesce(v_item.is_epico, false),
      'imagem_url', v_item.imagem_url,
      'material', v_item.material,
      'dano', v_item.dano,
      'dano_arma', v_item.dano,
      'rd_base', coalesce(v_item.rd_base, 0),
      'efeito', v_item.efeito,
      'efeito_resumo', coalesce(nullif(v_item.dados ->> 'efeito_resumo', ''), v_item.efeito),
      'efeito_completo', coalesce(nullif(v_item.dados ->> 'efeito_completo', ''), v_item.efeito),
      'descricao', v_descricao,
      'descricao_completa', coalesce(nullif(v_item.descricao, ''), nullif(v_item.dados ->> 'informacoes', ''), v_item.efeito, v_descricao),
      'citacao', coalesce(nullif(v_item.dados ->> 'citacao', ''), nullif(v_item.dados ->> 'informacoes', '')),
      'informacoes', coalesce(nullif(v_item.dados ->> 'informacoes', ''), nullif(v_item.dados ->> 'citacao', ''), v_item.descricao),
      'requisitos', coalesce(nullif(v_item.dados ->> 'requisitos', ''), v_item.material)
    )
  );

  select coalesce(f.dados #> '{suporte,inventario}', '[]'::jsonb)
    into v_inventario
  from public.fichas f
  where f.character_id = p_character_id;

  if v_inventario is null then
    v_inventario := '[]'::jsonb;
  end if;

  select t.ord - 1
    into v_indice
  from jsonb_array_elements(v_inventario) with ordinality as t(elemento, ord)
  where lower(coalesce(t.elemento ->> 'item', t.elemento ->> 'nome', '')) = lower(v_item.nome)
  limit 1;

  if v_indice is null then
    v_inventario := v_inventario || jsonb_build_array(v_novo);
  else
    -- Item repetido: soma a quantidade e consolida os atributos técnicos do catálogo.
    v_inventario := jsonb_set(
      v_inventario,
      array[v_indice::text],
      (v_inventario -> v_indice)
      || v_novo
      || jsonb_strip_nulls(jsonb_build_object(
           'id', v_inventario -> v_indice ->> 'id',
           'quantidade', coalesce(public.safe_numeric(v_inventario -> v_indice ->> 'quantidade'), 0) + v_qtd,
           'peso', case
             when coalesce(public.safe_numeric(v_inventario -> v_indice ->> 'peso'), 0) <> 0
               then public.safe_numeric(v_inventario -> v_indice ->> 'peso')
             else coalesce(v_item.peso, 0)
           end,
           'is_raro', coalesce(v_item.is_epico, false) or (v_inventario -> v_indice ->> 'is_raro') = 'true',
           'is_epico', coalesce(v_item.is_epico, false) or (v_inventario -> v_indice ->> 'is_epico') = 'true'
         )),
      true
    );
  end if;

  update public.fichas
  set dados = jsonb_set(dados, '{suporte,inventario}', v_inventario, true)
  where character_id = p_character_id;
end;
$$