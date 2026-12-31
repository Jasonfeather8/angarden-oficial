create or replace function public.buscar_jogadores(p_termo text)
returns table (
  user_id uuid,
  nome text,
  avatar_url text,
  cliente text,
  ja_amigo boolean,
  pedido_pendente boolean,
  pedido_id uuid
)
language plpgsql
stable
security definer
set search_path to ''
as $function$
declare
  v_termo text := public.f_unaccent(lower(trim(coalesce(p_termo, ''))));
begin
  if auth.uid() is null or length(v_termo) < 3 then
    return;
  end if;

  return query
  select
    p.id,
    coalesce(p.nome_completo, ''),
    p.avatar_url,
    coalesce(t.nome, ''),
    exists (
      select 1
      from public.friendships f
      where f.status = 'aceita'
        and (
          (f.solicitante_user_id = auth.uid() and f.destinatario_user_id = p.id)
          or (f.destinatario_user_id = auth.uid() and f.solicitante_user_id = p.id)
        )
    ),
    exists (
      select 1
      from public.friendships f
      where f.status = 'pendente'
        and (
          (f.solicitante_user_id = auth.uid() and f.destinatario_user_id = p.id)
          or (f.destinatario_user_id = auth.uid() and f.solicitante_user_id = p.id)
        )
    ),
    (
      select f.id
      from public.friendships f
      where f.status = 'pendente'
        and f.solicitante_user_id = auth.uid()
        and f.destinatario_user_id = p.id
      limit 1
    )
  from public.profiles p
  left join public.tenants t on t.id = p.tenant_id
  where p.status = 'ativo'
    and p.id <> auth.uid()
    and (
      p.busca like '%' || v_termo || '%'
      or public.f_unaccent(lower(coalesce(t.nome, ''))) like '%' || v_termo || '%'
    )
  order by p.nome_completo
  limit 20;
end;
$function$