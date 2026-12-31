create or replace function public.ver_convite_amizade(p_token text)
returns table (
  criador_user_id uuid,
  nome text,
  avatar_url text,
  cliente text,
  expirado boolean,
  usado boolean
)
language sql
stable
security definer
set search_path to ''
as $function$
  select
    i.criador_user_id,
    coalesce(p.nome_completo, ''),
    p.avatar_url,
    coalesce(t.nome, ''),
    i.expira_em < now(),
    i.usado_em is not null
  from public.friend_invites i
  join public.profiles p on p.id = i.criador_user_id
  left join public.tenants t on t.id = p.tenant_id
  where i.token = trim(coalesce(p_token, ''))
    and auth.uid() is not null
  limit 1
$function$