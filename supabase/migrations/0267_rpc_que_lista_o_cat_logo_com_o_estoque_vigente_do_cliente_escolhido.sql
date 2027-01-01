create or replace function public.listar_estoque_do_mercado(
  p_tenant_id uuid default null,
  p_categoria text default null,
  p_busca text default null,
  p_pagina integer default 1,
  p_tamanho integer default 20
)
returns table (
  item_id text,
  nome text,
  categoria text,
  is_epico boolean,
  is_unico boolean,
  estoque_inicial integer,
  reposicao_dias integer,
  quantidade integer,
  ultima_reposicao timestamp with time zone,
  comprado_por text,
  comprado_por_nome text,
  comprado_em timestamp with time zone,
  total bigint
)
language plpgsql
stable
security definer
set search_path to ''
as $$
declare
  v_tenant uuid := coalesce(p_tenant_id, public.current_tenant_id());
  v_pagina integer := greatest(1, coalesce(p_pagina, 1));
  v_tamanho integer := least(greatest(coalesce(p_tamanho, 20), 1), 100);
  v_termo text := replace(replace(public.f_unaccent(lower(trim(coalesce(p_busca, '')))), '%', ''), '_', '');
begin
  if auth.uid() is null then
    raise exception 'Sessão inválida.';
  end if;
  if v_tenant is null then
    raise exception 'Escolha o cliente cujo estoque será consultado.';
  end if;
  if not (public.is_admin() or (public.is_mestre() and v_tenant = public.current_tenant_id())) then
    raise exception 'Somente o Mestre da mesa ou o Administrador consultam o estoque do Mercado.';
  end if;

  return query
  select
    m.id,
    m.nome,
    m.categoria,
    m.is_epico,
    m.is_unico,
    m.estoque_inicial,
    m.reposicao_dias,
    public.estoque_do_item(m.id, v_tenant) as quantidade,
    s.ultima_reposicao,
    s.comprado_por,
    c.nome,
    s.comprado_em,
    count(*) over() as total
  from public.market_items m
  left join public.market_stock s on s.item_id = m.id and s.tenant_id = v_tenant
  left join public.characters c on c.id = s.comprado_por
  where (p_categoria is null or p_categoria = '' or m.categoria = p_categoria)
    and (v_termo = '' or length(v_termo) < 3 or m.busca like '%' || v_termo || '%')
  order by m.categoria, m.ordem, m.nome
  limit v_tamanho offset (v_pagina - 1) * v_tamanho;
end;
$$