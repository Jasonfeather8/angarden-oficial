create or replace function public.listar_propostas_do_cliente(p_limite integer default 50)
returns jsonb
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_tenant uuid := public.current_tenant_id();
  v_propostas jsonb;
  v_pendentes integer;
begin
  if not (public.is_mestre() or public.is_privileged()) then
    raise exception 'Somente o Mestre da mesa pode acompanhar as negociações.';
  end if;
  if v_tenant is null then
    raise exception 'Cliente não identificado.';
  end if;

  update public.trade_proposals tp
     set status = 'expirada', resolvido_em = now(), updated_at = now()
   where tp.status = 'pendente'
     and tp.expira_em < now()
     and (tp.remetente_tenant_id = v_tenant or tp.destinatario_tenant_id = v_tenant);

  select count(*)::integer into v_pendentes
    from public.trade_proposals tp
   where tp.status = 'pendente'
     and (tp.remetente_tenant_id = v_tenant or tp.destinatario_tenant_id = v_tenant);

  select coalesce(jsonb_agg(to_jsonb(linha) order by linha.pendente desc, linha.criada_em desc), '[]'::jsonb)
    into v_propostas
    from (
      select
        tp.id,
        tp.tipo,
        tp.status,
        tp.moedas,
        tp.valor_catalogo,
        tp.itens_oferecidos,
        tp.itens_pedidos,
        tp.mensagem,
        tp.expira_em,
        tp.created_at as criada_em,
        (tp.status = 'pendente') as pendente,
        coalesce(rc.nome, '') as remetente_personagem,
        coalesce(rp.nome_completo, '') as remetente_jogador,
        coalesce(dc.nome, '') as destinatario_personagem,
        coalesce(dp.nome_completo, '') as destinatario_jogador
      from public.trade_proposals tp
      left join public.characters rc on rc.id = tp.remetente_character_id
      left join public.characters dc on dc.id = tp.destinatario_character_id
      left join public.profiles rp on rp.id = tp.remetente_user_id
      left join public.profiles dp on dp.id = tp.destinatario_user_id
      where tp.remetente_tenant_id = v_tenant or tp.destinatario_tenant_id = v_tenant
      order by pendente desc, criada_em desc
      limit greatest(1, least(coalesce(p_limite, 50), 200))
    ) as linha;

  return jsonb_build_object('pendentes', v_pendentes, 'propostas', v_propostas);
end;
$function$;