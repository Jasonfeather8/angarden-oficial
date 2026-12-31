create or replace function public.contar_pendencias()
returns table (
  pedidos_recebidos integer,
  propostas_recebidas integer
)
language sql
stable
security definer
set search_path to ''
as $function$
  select
    (
      select count(*)::integer
      from public.friendships f
      where f.status = 'pendente'
        and f.destinatario_user_id = auth.uid()
    ),
    (
      select count(*)::integer
      from public.trade_proposals p
      where p.status = 'pendente'
        and p.destinatario_user_id = auth.uid()
        and p.expira_em > now()
    )
$function$