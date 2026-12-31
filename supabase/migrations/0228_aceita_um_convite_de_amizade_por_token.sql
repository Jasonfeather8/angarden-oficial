create or replace function public.aceitar_convite_amizade(p_token text)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v public.friend_invites;
begin
  if auth.uid() is null then
    raise exception 'Sessão inválida.';
  end if;

  select * into v from public.friend_invites i where i.token = trim(coalesce(p_token, ''));
  if v.id is null then
    raise exception 'Convite não encontrado.';
  end if;
  if v.usado_em is not null then
    raise exception 'Este convite já foi usado.';
  end if;
  if v.expira_em < now() then
    raise exception 'Este convite expirou.';
  end if;
  if v.criador_user_id = auth.uid() then
    raise exception 'Este convite é seu.';
  end if;
  if not exists (select 1 from public.profiles p where p.id = v.criador_user_id and p.status = 'ativo') then
    raise exception 'Jogador não encontrado.';
  end if;

  update public.friendships f
     set status = 'aceita',
         respondido_em = now(),
         updated_at = now()
   where (f.solicitante_user_id = v.criador_user_id and f.destinatario_user_id = auth.uid())
      or (f.solicitante_user_id = auth.uid() and f.destinatario_user_id = v.criador_user_id);

  if not found then
    insert into public.friendships (solicitante_user_id, destinatario_user_id, status, respondido_em)
    values (v.criador_user_id, auth.uid(), 'aceita', now());
  end if;

  update public.friend_invites
     set usado_em = now(),
         usado_por_user_id = auth.uid()
   where id = v.id;

  return v.criador_user_id;
end;
$function$