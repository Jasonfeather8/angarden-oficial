create or replace function public.vender_item_ao_mercado(p_character_id text, p_item_id text, p_quantidade numeric)
returns numeric
language plpgsql
security definer
set search_path to ''
as $$
declare
  v_rem public.characters;
  v_ficha public.fichas;
  v_inv jsonb;
  v_indice integer;
  v_qtd numeric := greatest(1, coalesce(p_quantidade, 1));
  v_restante numeric;
  v_nome text;
  v_unit numeric;
  v_total numeric;
  v_catalogo_id text;
begin
  if auth.uid() is null then
    raise exception 'Sessão inválida.';
  end if;

  select * into v_rem from public.characters c where c.id = p_character_id;
  if v_rem.id is null then
    raise exception 'Personagem não encontrado.';
  end if;
  if v_rem.created_by is distinct from auth.uid() then
    raise exception 'Você só pode vender itens dos seus personagens.';
  end if;
  if not coalesce((select t.permite_trocas from public.tenants t where t.id = v_rem.tenant_id), true) then
    raise exception 'As negociações estão desativadas no seu cliente.';
  end if;

  select * into v_ficha from public.fichas f where f.character_id = p_character_id for update;
  if v_ficha.character_id is null then
    raise exception 'Ficha não encontrada.';
  end if;
  if not v_ficha.pode_negociar then
    raise exception 'Este personagem está impedido de negociar.';
  end if;

  v_inv := coalesce(v_ficha.dados #> '{suporte,inventario}', '[]'::jsonb);
  select (t.ord - 1) into v_indice
    from jsonb_array_elements(v_inv) with ordinality as t(elemento, ord)
    where t.elemento ->> 'id' = p_item_id
    limit 1;
  if v_indice is null then
    raise exception 'Item não encontrado no inventário.';
  end if;

  v_restante := greatest(1, coalesce(public.safe_numeric(v_inv -> v_indice ->> 'quantidade'), 1)) - v_qtd;
  if v_restante < 0 then
    raise exception 'Quantidade indisponível no inventário.';
  end if;

  v_nome := coalesce(nullif(v_inv -> v_indice ->> 'nome', ''), v_inv -> v_indice ->> 'item', '');
  v_unit := public.valor_de_catalogo(v_nome, public.safe_numeric(v_inv -> v_indice ->> 'preco'));
  v_total := round(v_unit * 0.5 * v_qtd, 2);

  if v_restante = 0 then
    v_inv := v_inv - v_indice;
  else
    v_inv := jsonb_set(v_inv, array[v_indice::text, 'quantidade'], to_jsonb(v_restante), true);
  end if;

  update public.fichas
     set dados = jsonb_set(dados, '{suporte,inventario}', v_inv, true)
   where character_id = p_character_id;

  -- O item volta para a prateleira do cliente, quando existe no catálogo do Mercado.
  select m.id into v_catalogo_id
    from public.market_items m
   where lower(m.nome) = lower(trim(v_nome))
   order by m.preco desc
   limit 1;
  if v_catalogo_id is not null then
    perform public.devolver_item_ao_estoque(v_ficha.tenant_id, v_catalogo_id, v_qtd);
  end if;

  perform public.creditar_dinheiro_na_ficha(p_character_id, v_total);

  return v_total;
end;
$$