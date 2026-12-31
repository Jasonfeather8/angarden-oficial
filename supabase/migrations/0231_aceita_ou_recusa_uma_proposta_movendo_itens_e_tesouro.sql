create or replace function public.responder_proposta_troca(p_proposta_id uuid, p_aceitar boolean)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v public.trade_proposals;
  v_ficha_rem public.fichas;
  v_ficha_dest public.fichas;
  v_inv_rem jsonb;
  v_inv_dest jsonb;
  v_item jsonb;
  v_para_dest jsonb := '[]'::jsonb;
  v_para_rem jsonb := '[]'::jsonb;
  v_id text;
  v_nome text;
  v_qtd numeric;
  v_restante numeric;
  v_indice integer;
  v_saldo numeric;
begin
  if auth.uid() is null then
    raise exception 'Sessão inválida.';
  end if;

  select * into v from public.trade_proposals t where t.id = p_proposta_id for update;
  if v.id is null then
    raise exception 'Proposta não encontrada.';
  end if;
  if v.destinatario_user_id <> auth.uid() then
    raise exception 'Somente quem recebeu a proposta pode respondê-la.';
  end if;
  if v.status <> 'pendente' then
    raise exception 'Esta proposta já foi resolvida.';
  end if;
  if v.expira_em < now() then
    update public.trade_proposals
       set status = 'expirada', resolvido_em = now(), updated_at = now()
     where id = v.id;
    raise exception 'Esta proposta expirou.';
  end if;

  if not coalesce(p_aceitar, false) then
    update public.trade_proposals
       set status = 'recusada', resolvido_em = now(), updated_at = now()
     where id = v.id;
    return;
  end if;

  if not public.eh_amigo(v.remetente_user_id, v.destinatario_user_id) then
    raise exception 'A amizade foi desfeita. A proposta não pode mais ser aceita.';
  end if;
  if not coalesce((select t.permite_trocas from public.tenants t where t.id = v.remetente_tenant_id), true)
     or not coalesce((select t.permite_trocas from public.tenants t where t.id = v.destinatario_tenant_id), true) then
    raise exception 'As negociações estão desativadas para um dos clientes.';
  end if;

  select * into v_ficha_rem from public.fichas f where f.character_id = v.remetente_character_id for update;
  select * into v_ficha_dest from public.fichas f where f.character_id = v.destinatario_character_id for update;
  if v_ficha_rem.character_id is null or v_ficha_dest.character_id is null then
    raise exception 'Ficha não encontrada.';
  end if;
  if not v_ficha_rem.pode_negociar or not v_ficha_dest.pode_negociar then
    raise exception 'Um dos personagens está impedido de negociar.';
  end if;

  if v.moedas > 0 then
    v_saldo := coalesce(public.safe_numeric(v_ficha_dest.dados -> 'recursos' ->> 'dinheiro'), 0);
    if v_saldo < v.moedas then
      raise exception 'Você não tem tesouro suficiente para aceitar esta proposta.';
    end if;
  end if;

  v_inv_rem := coalesce(v_ficha_rem.dados #> '{suporte,inventario}', '[]'::jsonb);
  for v_item in select value from jsonb_array_elements(v.itens_oferecidos) loop
    v_id := v_item ->> 'id';
    v_qtd := greatest(1, coalesce(public.safe_numeric(v_item ->> 'quantidade'), 1));
    select (t.ord - 1) into v_indice
      from jsonb_array_elements(v_inv_rem) with ordinality as t(elemento, ord)
      where t.elemento ->> 'id' = v_id
      limit 1;
    if v_indice is null then
      raise exception 'O item "%" não está mais no inventário de quem propôs.', coalesce(v_item ->> 'nome', v_item ->> 'item', '');
    end if;
    v_restante := greatest(1, coalesce(public.safe_numeric(v_inv_rem -> v_indice ->> 'quantidade'), 1)) - v_qtd;
    if v_restante < 0 then
      raise exception 'Quem propôs não tem mais a quantidade de "%".', coalesce(v_item ->> 'nome', v_item ->> 'item', '');
    end if;
    if v_restante = 0 then
      v_inv_rem := v_inv_rem - v_indice;
    else
      v_inv_rem := jsonb_set(v_inv_rem, array[v_indice::text, 'quantidade'], to_jsonb(v_restante), true);
    end if;
    v_para_dest := v_para_dest || jsonb_build_array(
      jsonb_set(v_item, '{id}', to_jsonb('inv-' || replace(gen_random_uuid()::text, '-', '')), true)
    );
  end loop;

  v_inv_dest := coalesce(v_ficha_dest.dados #> '{suporte,inventario}', '[]'::jsonb);
  for v_item in select value from jsonb_array_elements(v.itens_pedidos) loop
    v_id := v_item ->> 'id';
    v_qtd := greatest(1, coalesce(public.safe_numeric(v_item ->> 'quantidade'), 1));
    select (t.ord - 1) into v_indice
      from jsonb_array_elements(v_inv_dest) with ordinality as t(elemento, ord)
      where t.elemento ->> 'id' = v_id
      limit 1;
    if v_indice is null then
      raise exception 'O item "%" não está mais no seu inventário.', coalesce(v_item ->> 'nome', v_item ->> 'item', '');
    end if;
    v_restante := greatest(1, coalesce(public.safe_numeric(v_inv_dest -> v_indice ->> 'quantidade'), 1)) - v_qtd;
    if v_restante < 0 then
      raise exception 'Você não tem mais a quantidade de "%".', coalesce(v_item ->> 'nome', v_item ->> 'item', '');
    end if;
    if v_restante = 0 then
      v_inv_dest := v_inv_dest - v_indice;
    else
      v_inv_dest := jsonb_set(v_inv_dest, array[v_indice::text, 'quantidade'], to_jsonb(v_restante), true);
    end if;
    v_para_rem := v_para_rem || jsonb_build_array(
      jsonb_set(v_item, '{id}', to_jsonb('inv-' || replace(gen_random_uuid()::text, '-', '')), true)
    );
  end loop;

  for v_item in select value from jsonb_array_elements(v_para_dest) loop
    v_nome := coalesce(nullif(v_item ->> 'nome', ''), nullif(v_item ->> 'item', ''), '');
    select (t.ord - 1) into v_indice
      from jsonb_array_elements(v_inv_dest) with ordinality as t(elemento, ord)
      where lower(coalesce(nullif(t.elemento ->> 'nome', ''), t.elemento ->> 'item', '')) = lower(v_nome)
      limit 1;
    if v_indice is null then
      v_inv_dest := v_inv_dest || jsonb_build_array(v_item);
    else
      v_inv_dest := jsonb_set(
        v_inv_dest,
        array[v_indice::text, 'quantidade'],
        to_jsonb(
          greatest(1, coalesce(public.safe_numeric(v_inv_dest -> v_indice ->> 'quantidade'), 1))
          + greatest(1, coalesce(public.safe_numeric(v_item ->> 'quantidade'), 1))
        ),
        true
      );
    end if;
  end loop;

  for v_item in select value from jsonb_array_elements(v_para_rem) loop
    v_nome := coalesce(nullif(v_item ->> 'nome', ''), nullif(v_item ->> 'item', ''), '');
    select (t.ord - 1) into v_indice
      from jsonb_array_elements(v_inv_rem) with ordinality as t(elemento, ord)
      where lower(coalesce(nullif(t.elemento ->> 'nome', ''), t.elemento ->> 'item', '')) = lower(v_nome)
      limit 1;
    if v_indice is null then
      v_inv_rem := v_inv_rem || jsonb_build_array(v_item);
    else
      v_inv_rem := jsonb_set(
        v_inv_rem,
        array[v_indice::text, 'quantidade'],
        to_jsonb(
          greatest(1, coalesce(public.safe_numeric(v_inv_rem -> v_indice ->> 'quantidade'), 1))
          + greatest(1, coalesce(public.safe_numeric(v_item ->> 'quantidade'), 1))
        ),
        true
      );
    end if;
  end loop;

  update public.fichas
     set dados = jsonb_set(dados, '{suporte,inventario}', v_inv_rem, true)
   where character_id = v.remetente_character_id;

  update public.fichas
     set dados = jsonb_set(dados, '{suporte,inventario}', v_inv_dest, true)
   where character_id = v.destinatario_character_id;

  if v.moedas > 0 then
    perform public.creditar_dinheiro_na_ficha(v.remetente_character_id, v.moedas);
    perform public.creditar_dinheiro_na_ficha(v.destinatario_character_id, -v.moedas);
  end if;

  update public.trade_proposals
     set status = 'aceita', resolvido_em = now(), updated_at = now()
   where id = v.id;
end;
$function$