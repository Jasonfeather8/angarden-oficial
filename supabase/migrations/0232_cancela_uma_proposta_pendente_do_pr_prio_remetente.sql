create or replace function public.cancelar_proposta_troca(p_proposta_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v public.trade_proposals;
begin
  if auth.uid() is null then
    raise exception 'Sessão inválida.';
  end if;

  select * into v from public.trade_proposals t where t.id = p_proposta_id for update;
  if v.id is null then
    raise exception 'Proposta não encontrada.';
  end if;
  if v.remetente_user_id <> auth.uid() then
    raise exception 'Somente quem enviou a proposta pode cancelá-la.';
  end if;
  if v.status <> 'pendente' then
    raise exception 'Esta proposta já foi resolvida.';
  end if;

  update public.trade_proposals
     set status = 'cancelada', resolvido_em = now(), updated_at = now()
   where id = v.id;
end;
$function$