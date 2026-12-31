create or replace function public.eh_amigo(p_user_a uuid, p_user_b uuid)
returns boolean
language sql
stable
security definer
set search_path to ''
as $function$
  select exists (
    select 1
    from public.friendships f
    where f.status = 'aceita'
      and (
        (f.solicitante_user_id = p_user_a and f.destinatario_user_id = p_user_b)
        or (f.solicitante_user_id = p_user_b and f.destinatario_user_id = p_user_a)
      )
  )
$function$