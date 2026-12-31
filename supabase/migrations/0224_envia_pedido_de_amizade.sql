create or replace function public.enviar_pedido_amizade(p_user_id uuid)
returns uuid
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_existente public.friendships;
  v_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sessão inválida.';
  end if;
  if p_user_id is null or p_user_id = auth.uid() then
    raise exception 'Não é possível enviar um pedido para você mesmo.';
  end if;
  if not exists (
    select 1 from public.profiles p where p.id = p_user_id and p.status = 'ativo'
  ) then
    raise exception 'Jogador não encontrado.';
  end if;

  select * into v_existente
  from public.friendships f
  where (f.solicitante_user_id = auth.uid() and f.destinatario_user_id = p_user_id)
     or (f.solicitante_user_id = p_user_id and f.destinatario_user_id = auth.uid())
  limit 1;

  if v_existente.id is not null then
    if v_existente.status = 'aceita' then
      raise exception 'Vocês já são amigos.';
    end if;
    if v_existente.status = 'pendente' then
      raise exception 'Já existe um pedido de amizade pendente entre vocês.';
    end if;

    update public.friendships
       set solicitante_user_id = auth.uid(),
           destinatario_user_id = p_user_id,
           status = 'pendente',
           respondido_em = null,
           updated_at = now()
     where id = v_existente.id
     returning id into v_id;

    return v_id;
  end if;

  insert into public.friendships (solicitante_user_id, destinatario_user_id)
  values (auth.uid(), p_user_id)
  returning id into v_id;

  return v_id;
end;
$function$