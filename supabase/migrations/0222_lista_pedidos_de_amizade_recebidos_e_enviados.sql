create or replace function public.listar_pedidos_amizade()
returns table (
  id uuid,
  direcao text,
  user_id uuid,
  nome text,
  avatar_url text,
  cliente text,
  created_at timestamptz
)
language plpgsql
stable
security definer
set search_path to ''
as $function$
begin
  if auth.uid() is null then
    return;
  end if;

  return query
  select
    f.id,
    case when f.destinatario_user_id = auth.uid() then 'recebido' else 'enviado' end,
    p.id,
    coalesce(p.nome_completo, ''),
    p.avatar_url,
    coalesce(t.nome, ''),
    f.created_at
  from public.friendships f
  join public.profiles p
    on p.id = case when f.destinatario_user_id = auth.uid() then f.solicitante_user_id else f.destinatario_user_id end
  left join public.tenants t on t.id = p.tenant_id
  where f.status = 'pendente'
    and (f.solicitante_user_id = auth.uid() or f.destinatario_user_id = auth.uid())
  order by f.created_at desc
  limit 100;
end;
$function$