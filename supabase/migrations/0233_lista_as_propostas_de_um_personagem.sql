create or replace function public.listar_propostas(p_character_id text)
returns table (
  id uuid,
  tipo text,
  status text,
  direcao text,
  moedas numeric,
  mensagem text,
  itens_oferecidos jsonb,
  itens_pedidos jsonb,
  valor_catalogo numeric,
  expira_em timestamptz,
  created_at timestamptz,
  outro_personagem_id text,
  outro_personagem_nome text,
  outro_personagem_imagem text,
  outro_jogador text
)
language plpgsql
volatile
security definer
set search_path to ''
as $function$
declare
  v_dono uuid;
begin
  if auth.uid() is null then
    raise exception 'Sessão inválida.';
  end if;

  select c.created_by into v_dono from public.characters c where c.id = p_character_id;
  if v_dono is null or v_dono is distinct from auth.uid() then
    raise exception 'Personagem não encontrado.';
  end if;

  update public.trade_proposals tp
     set status = 'expirada', resolvido_em = now(), updated_at = now()
   where tp.status = 'pendente'
     and tp.expira_em < now()
     and (tp.remetente_character_id = p_character_id or tp.destinatario_character_id = p_character_id);

  return query
  select
    tp.id,
    tp.tipo,
    tp.status,
    case when tp.remetente_character_id = p_character_id then 'enviada' else 'recebida' end,
    tp.moedas,
    tp.mensagem,
    tp.itens_oferecidos,
    tp.itens_pedidos,
    tp.valor_catalogo,
    tp.expira_em,
    tp.created_at,
    o.id,
    coalesce(o.nome, ''),
    o.imagem_url,
    coalesce(pr.nome_completo, '')
  from public.trade_proposals tp
  join public.characters o
    on o.id = case
      when tp.remetente_character_id = p_character_id then tp.destinatario_character_id
      else tp.remetente_character_id
    end
  left join public.profiles pr
    on pr.id = case
      when tp.remetente_character_id = p_character_id then tp.destinatario_user_id
      else tp.remetente_user_id
    end
  where tp.remetente_character_id = p_character_id
     or tp.destinatario_character_id = p_character_id
  order by (tp.status = 'pendente') desc, tp.created_at desc
  limit 100;
end;
$function$