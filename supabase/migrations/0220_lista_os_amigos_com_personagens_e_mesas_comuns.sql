create or replace function public.listar_amigos()
returns table (
  user_id uuid,
  nome text,
  avatar_url text,
  whatsapp text,
  cliente text,
  personagens jsonb,
  mesas_comuns jsonb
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
  with meus_amigos as (
    select case
      when f.solicitante_user_id = auth.uid() then f.destinatario_user_id
      else f.solicitante_user_id
    end as amigo_id
    from public.friendships f
    where f.status = 'aceita'
      and (f.solicitante_user_id = auth.uid() or f.destinatario_user_id = auth.uid())
  )
  select
    p.id,
    coalesce(p.nome_completo, ''),
    p.avatar_url,
    p.whatsapp,
    coalesce(t.nome, ''),
    coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'id', c.id,
            'nome', c.nome,
            'imagemUrl', c.imagem_url,
            'nivel', coalesce(public.safe_numeric(fi.dados #>> '{identidade,nivel}'), 1)
          )
          order by c.ordem, c.nome
        )
        from public.characters c
        left join public.fichas fi on fi.character_id = c.id
        where c.created_by = p.id
      ),
      '[]'::jsonb
    ),
    coalesce(
      (
        select jsonb_agg(distinct jsonb_build_object('id', cp.id, 'nome', cp.nome))
        from public.campaign_members cm
        join public.campaigns cp on cp.id = cm.campaign_id
        where cm.user_id = p.id
          and exists (
            select 1
            from public.campaign_members eu
            where eu.campaign_id = cm.campaign_id
              and eu.user_id = auth.uid()
          )
      ),
      '[]'::jsonb
    )
  from meus_amigos a
  join public.profiles p on p.id = a.amigo_id
  left join public.tenants t on t.id = p.tenant_id
  order by p.nome_completo;
end;
$function$