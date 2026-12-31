create or replace function public.criar_proposta_troca(
  p_remetente_character_id text,
  p_destinatario_character_id text,
  p_tipo text,
  p_itens_oferecidos jsonb,
  p_itens_pedidos jsonb,
  p_moedas numeric,
  p_mensagem text
)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_rem public.characters;
  v_dest public.characters;
  v_ficha_rem public.fichas;
  v_ficha_dest public.fichas;
  v_inventario jsonb;
  v_item jsonb;
  v_existente jsonb;
  v_oferecidos jsonb := '[]'::jsonb;
  v_pedidos jsonb := '[]'::jsonb;
  v_valor numeric := 0;
  v_preco numeric;
  v_moedas numeric := greatest(0, coalesce(p_moedas, 0));
  v_item_id text;
  v_qtd numeric;
  v_saldo numeric;
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sessão inválida.';
  end if;
  if coalesce(p_tipo, '') not in ('venda', 'troca', 'doacao') then
    raise exception 'Tipo de proposta inválido.';
  end if;

  select * into v_rem from public.characters c where c.id = p_remetente_character_id;
  if v_rem.id is null then
    raise exception 'Personagem de origem não encontrado.';
  end if;
  if v_rem.created_by is distinct from auth.uid() then
    raise exception 'Você só pode negociar itens dos seus personagens.';
  end if;

  select * into v_dest from public.characters c where c.id = p_destinatario_character_id;
  if v_dest.id is null then
    raise exception 'Personagem de destino não encontrado.';
  end if;
  if v_dest.created_by is not distinct from v_rem.created_by then
    raise exception 'A negociação precisa ser entre personagens de donos diferentes.';
  end if;
  if not public.eh_amigo(auth.uid(), v_dest.created_by) then
    raise exception 'Você só pode negociar com amigos.';
  end if;

  select * into v_ficha_rem from public.fichas f where f.character_id = v_rem.id;
  select * into v_ficha_dest from public.fichas f where f.character_id = v_dest.id;
  if v_ficha_rem.character_id is null or v_ficha_dest.character_id is null then
    raise exception 'Ficha não encontrada.';
  end if;

  if not coalesce((select t.permite_trocas from public.tenants t where t.id = v_rem.tenant_id), true)
     or not coalesce((select t.permite_trocas from public.tenants t where t.id = v_dest.tenant_id), true) then
    raise exception 'As negociações estão desativadas para um dos clientes.';
  end if;
  if not v_ficha_rem.pode_negociar then
    raise exception 'Este personagem está impedido de negociar.';
  end if;
  if not v_ficha_dest.pode_negociar then
    raise exception 'O personagem do outro jogador está impedido de negociar.';
  end if;

  v_inventario := coalesce(v_ficha_rem.dados #> '{suporte,inventario}', '[]'::jsonb);
  for v_item in select value from jsonb_array_elements(
    case when jsonb_typeof(coalesce(p_itens_oferecidos, '[]'::jsonb)) = 'array' then coalesce(p_itens_oferecidos, '[]'::jsonb) else '[]'::jsonb end
  ) loop
    v_item_id := v_item ->> 'id';
    v_qtd := greatest(1, coalesce(public.safe_numeric(v_item ->> 'quantidade'), 1));
    select t.elemento into v_existente
      from jsonb_array_elements(v_inventario) as t(elemento)
      where t.elemento ->> 'id' = v_item_id
      limit 1;
    if v_existente is null then
      raise exception 'O item "%" não está no seu inventário.', coalesce(v_item ->> 'nome', v_item ->> 'item', '');
    end if;
    if greatest(1, coalesce(public.safe_numeric(v_existente ->> 'quantidade'), 1)) < v_qtd then
      raise exception 'Você não tem a quantidade pedida de "%".', coalesce(v_existente ->> 'nome', v_existente ->> 'item', '');
    end if;
    v_preco := public.valor_de_catalogo(
      coalesce(nullif(v_existente ->> 'nome', ''), v_existente ->> 'item', ''),
      public.safe_numeric(v_existente ->> 'preco')
    );
    v_valor := v_valor + v_preco * v_qtd;
    v_oferecidos := v_oferecidos || jsonb_build_array(v_existente || jsonb_build_object('quantidade', v_qtd));
  end loop;

  v_inventario := coalesce(v_ficha_dest.dados #> '{suporte,inventario}', '[]'::jsonb);
  for v_item in select value from jsonb_array_elements(
    case when jsonb_typeof(coalesce(p_itens_pedidos, '[]'::jsonb)) = 'array' then coalesce(p_itens_pedidos, '[]'::jsonb) else '[]'::jsonb end
  ) loop
    v_item_id := v_item ->> 'id';
    v_qtd := greatest(1, coalesce(public.safe_numeric(v_item ->> 'quantidade'), 1));
    select t.elemento into v_existente
      from jsonb_array_elements(v_inventario) as t(elemento)
      where t.elemento ->> 'id' = v_item_id
      limit 1;
    if v_existente is null then
      raise exception 'O item "%" não está no inventário do outro jogador.', coalesce(v_item ->> 'nome', v_item ->> 'item', '');
    end if;
    if greatest(1, coalesce(public.safe_numeric(v_existente ->> 'quantidade'), 1)) < v_qtd then
      raise exception 'O outro jogador não tem a quantidade pedida de "%".', coalesce(v_existente ->> 'nome', v_existente ->> 'item', '');
    end if;
    v_pedidos := v_pedidos || jsonb_build_array(v_existente || jsonb_build_object('quantidade', v_qtd));
  end loop;

  if p_tipo = 'venda' then
    if jsonb_array_length(v_oferecidos) = 0 then
      raise exception 'Escolha o item que você quer vender.';
    end if;
    if jsonb_array_length(v_pedidos) > 0 then
      raise exception 'Na venda não há itens em troca.';
    end if;
    if v_moedas <= 0 then
      raise exception 'Defina o valor da venda.';
    end if;
    if v_valor > 0 and v_moedas > round(v_valor * 1.5, 2) then
      raise exception 'O valor máximo é 150 por cento do valor de catálogo dos itens.';
    end if;
    v_saldo := coalesce(public.safe_numeric(v_ficha_dest.dados -> 'recursos' ->> 'dinheiro'), 0);
    if v_saldo < v_moedas then
      raise exception 'O outro jogador não tem tesouro suficiente.';
    end if;
  elsif p_tipo = 'troca' then
    if jsonb_array_length(v_oferecidos) = 0 or jsonb_array_length(v_pedidos) = 0 then
      raise exception 'A troca precisa de pelo menos um item de cada lado.';
    end if;
    v_moedas := 0;
  else
    if jsonb_array_length(v_oferecidos) = 0 then
      raise exception 'Escolha o item que você quer doar.';
    end if;
    if jsonb_array_length(v_pedidos) > 0 then
      raise exception 'A doação não pede nada em troca.';
    end if;
    v_moedas := 0;
  end if;

  if exists (
    select 1
    from public.trade_proposals tp
    where tp.status = 'pendente'
      and tp.remetente_character_id = v_rem.id
      and tp.destinatario_character_id = v_dest.id
      and tp.itens_oferecidos = v_oferecidos
  ) then
    raise exception 'Já existe uma proposta pendente com estes itens para este personagem.';
  end if;

  insert into public.trade_proposals (
    tipo,
    remetente_user_id,
    remetente_tenant_id,
    remetente_character_id,
    destinatario_user_id,
    destinatario_tenant_id,
    destinatario_character_id,
    itens_oferecidos,
    itens_pedidos,
    moedas,
    mensagem,
    valor_catalogo
  ) values (
    p_tipo,
    auth.uid(),
    v_rem.tenant_id,
    v_rem.id,
    v_dest.created_by,
    v_dest.tenant_id,
    v_dest.id,
    v_oferecidos,
    v_pedidos,
    v_moedas,
    nullif(trim(coalesce(p_mensagem, '')), ''),
    v_valor
  )
  returning id into v_id;

  return v_id;
end;
$function$