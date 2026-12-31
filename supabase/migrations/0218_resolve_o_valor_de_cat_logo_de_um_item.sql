create or replace function public.valor_de_catalogo(p_nome text, p_preco numeric)
returns numeric
language sql
stable
security definer
set search_path to ''
as $function$
  select coalesce(
    (
      select m.preco
      from public.market_items m
      where lower(m.nome) = lower(trim(coalesce(p_nome, '')))
      order by m.preco desc
      limit 1
    ),
    coalesce(p_preco, 0)
  )
$function$