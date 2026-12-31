create or replace function public.criar_convite_amizade()
returns text
language plpgsql
security definer
set search_path to ''
as $function$
declare
  v_token text;
begin
  if auth.uid() is null then
    raise exception 'Sessão inválida.';
  end if;

  v_token := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');

  insert into public.friend_invites (token, criador_user_id)
  values (v_token, auth.uid());

  return v_token;
end;
$function$