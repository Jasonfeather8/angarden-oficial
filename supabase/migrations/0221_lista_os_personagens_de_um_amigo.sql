create or replace function public.listar_personagens_do_amigo(p_user_id uuid)
returns table (
  character_id text,
  nome text,
  imagem_url text,
  nivel numeric,
  cliente text
)
language plpgsql
stable
security definer
set search_path to ''
as $function$
begin
  if auth.uid() is null or not public.eh_amigo(auth.uid(), p_user_id) then
    raise exception 'Você só pode ver os personagens dos seus amigos.';
  end if;

  return query
  select
    c.id,
    coalesce(c.nome, ''),
    c.imagem_url,
    coalesce(public.safe_numeric(f.dados #>> '{identidade,nivel}'), 1),
    coalesce(t.nome, '')
  from public.characters c
  left join public.fichas f on f.character_id = c.id
  left join public.tenants t on t.id = c.tenant_id
  where c.created_by = p_user_id
  order by c.ordem, c.nome;
end;
$function$