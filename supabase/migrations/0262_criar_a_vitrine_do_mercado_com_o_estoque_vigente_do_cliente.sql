create or replace view public.mercado_vitrine
with (security_invoker = true)
as
select
  m.id,
  m.nome,
  m.categoria,
  m.material,
  m.peso,
  m.dano,
  m.rd_base,
  m.preco,
  m.is_epico,
  m.efeito,
  m.descricao,
  m.icone_tipo,
  m.imagem_url,
  m.dados,
  m.ordem,
  m.created_at,
  m.busca,
  m.estoque_inicial,
  m.is_unico,
  m.reposicao_dias,
  public.estoque_do_item(m.id, public.current_tenant_id()) as estoque_disponivel
from public.market_items m