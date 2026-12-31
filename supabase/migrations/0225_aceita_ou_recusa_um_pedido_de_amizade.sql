create or replace function public.responder_pedido_amizade(p_friendship_id uuid, p_aceitar boolean)
returns void
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v public.friendships;
begin
  if auth.uid() is null then
    raise exception 'Sessão inválida.';
  end if;

  select * into v from public.friendships f where f.id = p_friendship_id for update;
  if v.id is null then
    raise exception 'Pedido não encontrado.';
  end if;
  if v.destinatario_user_id <> auth.uid() then
    raise exception 'Somente quem recebeu o pedido pode respondê-lo.';
  end if;
  if v.status <> 'pendente' then
    raise exception 'Este pedido já foi respondido.';
  end if;

  update public.friendships
     set status = case when coalesce(p_aceitar, false) then 'aceita' else 'recusada' end,
         respondido_em = now(),
         updated_at = now()
   where id = p_friendship_id;
end;
$function$