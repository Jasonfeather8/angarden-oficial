create or replace function public.desfazer_amizade(p_user_id uuid)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
begin
  if auth.uid() is null then
    raise exception 'Sessão inválida.';
  end if;

  delete from public.friendships f
   where (f.solicitante_user_id = auth.uid() and f.destinatario_user_id = p_user_id)
      or (f.destinatario_user_id = auth.uid() and f.solicitante_user_id = p_user_id);

  update public.trade_proposals p
     set status = 'cancelada',
         resolvido_em = now(),
         updated_at = now()
   where p.status = 'pendente'
     and (
       (p.remetente_user_id = auth.uid() and p.destinatario_user_id = p_user_id)
       or (p.destinatario_user_id = auth.uid() and p.remetente_user_id = p_user_id)
     );
end;
$function$