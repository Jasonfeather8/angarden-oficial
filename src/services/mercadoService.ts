import { MercadoItem, CategoriaMercado, FichaCompleta } from '@/types';
import { supabase } from '@/integrations/supabase/client';
import { useSessionStore } from '@/store/useSessionStore';
import { fichaService, montarFichaPersistida, type FichaPersistidaRow } from './fichaService';
import { normalizarBusca, TAMANHO_MINIMO_BUSCA } from '@/utils/normalizarBusca';
import { invalidateAsyncDataCache } from '../hooks/useAsyncData';
import { cacheKeyPrefixes } from './cacheKeys';
import { withTimeout } from '../utils/withTimeout';

export const LOTE_PROJETEIS = 12;
export const MAX_UNIDADES_PROJETEIS = 48;
/** Estoque com que toda mercadoria nasce; peças únicas valem 1. */
export const ESTOQUE_INICIAL_PADRAO = 50;
/** Dias para o estoque comum voltar ao inicial. */
export const REPOSICAO_DIAS_PADRAO = 3;

export function loteDeCompra(item: MercadoItem): number {
  return item.categoria === 'mercado_progeteis' ? LOTE_PROJETEIS : 1;
}

/** O item acabou no estoque deste cliente — projéteis contam por dúzias cheias. */
export function estaEsgotado(item: MercadoItem): boolean {
  const maximo = maximoDeCompra(item);
  return maximo !== null && maximo <= 0;
}

/**
 * Teto de compra de uma mercadoria para o cliente: projéteis saem em dúzias cheias
 * e nada passa do estoque. `null` quando a consulta não trouxe o estoque.
 */
export function maximoDeCompra(item: MercadoItem): number | null {
  if (item.estoque_disponivel === undefined) return null;
  const lote = loteDeCompra(item);
  if (lote > 1) return Math.max(0, Math.min(MAX_UNIDADES_PROJETEIS, Math.floor(item.estoque_disponivel / lote) * lote));
  return Math.max(0, item.estoque_disponivel);
}

// O preço de projéteis é o da dúzia, por isso a divisão pelo lote.
export function custoDaCompra(item: MercadoItem, quantidade: number): number {
  return item.preco * (quantidade / loteDeCompra(item));
}

/** Quantidade com que um item entra no carrinho: uma dúzia para projéteis, uma unidade para o resto. */
export function quantidadeInicialDeCompra(item: MercadoItem): number {
  return loteDeCompra(item) > 1 ? LOTE_PROJETEIS : 1;
}

const COLUNAS_TIPADAS = ['nome', 'categoria', 'material', 'peso', 'dano', 'rd_base', 'preco', 'is_epico', 'efeito', 'descricao', 'icone_tipo', 'imagem_url'] as const;
const CAMPOS_EXTRA = ['tipo', 'subcategoria', 'ponta', 'resist', 'pecas', 'rd_por_peca', 'tensao', 'prec', 'alcance', 'duracao', 'consequencia', 'ativacao', 'gasto', 'carga', 'lr', 'poder', 'recarga', 'rm', 'dependencia', 'uso', 'efeito_resumo', 'efeito_completo', 'citacao', 'requisitos', 'is_raro', 'informacoes', 'toxidade', 'doses', 'dificuldade', 'colaterais', 'local', 'classe', 'funcao', 'qualidade', 'propriedade', 'bonus', 'saciedade', 'teor', 'vida', 'velocidade', 'nh'] as const satisfies readonly (keyof MercadoItem)[];

type MarketRow = {
  id: string;
  nome: string;
  categoria: string;
  material: string | null;
  peso: number | string | null;
  dano: string | null;
  rd_base: number | string | null;
  preco: number | string | null;
  is_epico: boolean;
  efeito: string | null;
  descricao: string | null;
  icone_tipo: string | null;
  imagem_url: string | null;
  dados: Record<string, unknown> | null;
  estoque_inicial?: number | string | null;
  is_unico?: boolean | null;
  reposicao_dias?: number | string | null;
  estoque_disponivel?: number | string | null;
};

type NovidadeRow = MarketRow & { created_at: string };

export interface NovidadeMercado {
  item: MercadoItem;
  criadoEm: string;
}

function toRow(item: MercadoItem) {
  const dados = Object.fromEntries(
    CAMPOS_EXTRA.flatMap((campo) => item[campo] !== undefined ? [[campo, item[campo]]] : [])
  );
  const colunasTipadas: Record<typeof COLUNAS_TIPADAS[number], unknown> = {
    nome: item.nome,
    categoria: item.categoria,
    material: item.material ?? null,
    peso: Number(item.peso) || 0,
    dano: item.dano ?? null,
    rd_base: Number(item.rd_base) || 0,
    preco: Number(item.preco) || 0,
    is_epico: Boolean(item.is_epico),
    efeito: item.efeito ?? null,
    descricao: item.descricao ?? null,
    icone_tipo: item.icone_tipo ?? 'sword',
    imagem_url: item.imagem_url ?? null,
  };

  return {
    ...colunasTipadas,
    dados,
    // Peça única vale sempre 1 no banco; o gatilho de normalização confirma isso.
    estoque_inicial: Math.max(0, Math.trunc(Number(item.estoque_inicial ?? ESTOQUE_INICIAL_PADRAO))),
    is_unico: Boolean(item.is_unico),
    reposicao_dias: Math.max(1, Math.trunc(Number(item.reposicao_dias ?? REPOSICAO_DIAS_PADRAO))),
  };
}

function fromRow(row: MarketRow): MercadoItem {
  return {
    ...(row.dados ?? {}),
    id: row.id,
    nome: row.nome,
    categoria: row.categoria as CategoriaMercado,
    material: row.material ?? undefined,
    peso: Number(row.peso) || 0,
    dano: row.dano ?? undefined,
    rd_base: Number(row.rd_base) || 0,
    preco: Number(row.preco) || 0,
    is_epico: Boolean(row.is_epico),
    efeito: row.efeito ?? undefined,
    descricao: row.descricao ?? undefined,
    icone_tipo: row.icone_tipo ?? 'sword',
    imagem_url: row.imagem_url ?? undefined,
    estoque_inicial: row.estoque_inicial === undefined || row.estoque_inicial === null
      ? ESTOQUE_INICIAL_PADRAO
      : Number(row.estoque_inicial),
    is_unico: Boolean(row.is_unico),
    reposicao_dias: row.reposicao_dias === undefined || row.reposicao_dias === null
      ? REPOSICAO_DIAS_PADRAO
      : Number(row.reposicao_dias),
    // A vitrine devolve o disponível; as consultas diretas ao catálogo não têm estoque.
    estoque_disponivel: row.estoque_disponivel === undefined || row.estoque_disponivel === null
      ? undefined
      : Number(row.estoque_disponivel),
  } as MercadoItem;
}

export interface MercadoFiltros {
  categoria: CategoriaMercado;
  categorias?: CategoriaMercado[];
  subcategoria?: string;
  busca?: string;
  page: number;
  pageSize: number;
}

export interface MercadoPagina {
  itens: MercadoItem[];
  total: number;
}

export interface MercadoLookupRef {
  id?: string;
  nome?: string;
}

const COLUNAS_LISTAGEM = 'id, nome, categoria, material, peso, dano, rd_base, preco, is_epico, efeito, descricao, icone_tipo, imagem_url, dados, estoque_inicial, is_unico, reposicao_dias';
/** A vitrine acrescenta o estoque vigente do cliente ao catálogo. */
const COLUNAS_VITRINE = `${COLUNAS_LISTAGEM}, estoque_disponivel`;
const lookupItens = new Map<string, MercadoItem>();
const CATALOGO_TTL_MS = 60_000;
const catalogoPorCategoria = new Map<CategoriaMercado, { itens: MercadoItem[]; carregadoEm: number }>();

export async function contarItens(): Promise<number> {
  const { count, error } = await withTimeout(Promise.resolve(
    supabase.from('market_items').select('id', { count: 'exact', head: true })
  ));
  if (error) throw new Error('Não foi possível contar as mercadorias do mercado: ' + error.message);
  return count ?? 0;
}

/** Leitura pontual da mercadoria de um link compartilhado. */
export async function buscarItemPorId(id: string): Promise<MercadoItem | null> {
  const { data, error } = await withTimeout(
    Promise.resolve(supabase.from('mercado_vitrine').select(COLUNAS_VITRINE).eq('id', id).maybeSingle())
  );
  if (error) throw new Error('Não foi possível abrir a mercadoria compartilhada: ' + error.message);
  return data ? fromRow(data as unknown as MarketRow) : null;
}

export async function listarNovidades(limite = 6): Promise<NovidadeMercado[]> {
  const { data, error } = await supabase
    .from('mercado_vitrine')
    .select(`${COLUNAS_VITRINE}, created_at`)
    .order('created_at', { ascending: false })
    .order('id', { ascending: true })
    .limit(limite);
  if (error) throw new Error('Não foi possível carregar as novidades do mercado: ' + error.message);
  return ((data ?? []) as unknown as NovidadeRow[]).map((row) => ({
    item: fromRow(row),
    criadoEm: row.created_at,
  }));
}

function limparCaches(): void {
  lookupItens.clear();
  catalogoPorCategoria.clear();
  invalidateAsyncDataCache(cacheKeyPrefixes.catalogoDoReino);
  invalidateAsyncDataCache(cacheKeyPrefixes.mercadoNovidades);
}

function valorPostgrest(value: string): string {
  return `"${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
}

/**
 * A subcategoria é gravada em `dados` item a item, então o filtro compara o rótulo exato.
 * Não use heurísticas por ícone ou nome: elas trazem itens de outras subcategorias.
 */
function clausulasSubcategoria(valor: string): string[] {
  return [
    `dados->>subcategoria.eq.${valorPostgrest(valor)}`,
    `dados->>tipo.eq.${valorPostgrest(valor)}`,
  ];
}

function aplicarCategoria<T extends { eq: (column: string, value: string) => T; or: (filters: string) => T }>(query: T, categoria: CategoriaMercado): T {
  return categoria === 'arsenal_epico'
    ? query.or('is_epico.eq.true,categoria.eq.arsenal_epico,categoria.like.epico_*')
    : query.eq('categoria', categoria);
}

export async function listarItens(filtros: MercadoFiltros): Promise<MercadoPagina> {
  let query = supabase
    .from('mercado_vitrine')
    .select(COLUNAS_VITRINE, { count: 'exact' })
    .order('ordem', { ascending: true })
    .order('created_at', { ascending: false })
    .order('id', { ascending: true });
  if (filtros.categorias && filtros.categorias.length > 1) {
    query = query.in('categoria', filtros.categorias);
  } else {
    query = aplicarCategoria(query, filtros.categorias?.[0] ?? filtros.categoria);
  }

  if (filtros.subcategoria && filtros.subcategoria !== 'todas') {
    query = query.or(clausulasSubcategoria(filtros.subcategoria).join(','));
  }
  const termoBusca = normalizarBusca(filtros.busca ?? '');
  if (termoBusca.length >= TAMANHO_MINIMO_BUSCA) {
    query = query.ilike('busca', `%${termoBusca}%`);
  }
  const inicio = (filtros.page - 1) * filtros.pageSize;
  const { data, count, error } = await query.range(inicio, inicio + filtros.pageSize - 1);
  if (error) throw new Error('Não foi possível carregar o catálogo do mercado: ' + error.message);
  return { itens: ((data ?? []) as MarketRow[]).map(fromRow), total: count ?? 0 };
}

export async function buscarItens(filtros: { busca: string; page: number; pageSize: number }): Promise<MercadoPagina> {
  let query = supabase.from('mercado_vitrine').select(COLUNAS_VITRINE, { count: 'exact' })
    .order('ordem', { ascending: true }).order('created_at', { ascending: false }).order('id', { ascending: true });
  const termoBusca = normalizarBusca(filtros.busca);
  if (termoBusca.length >= TAMANHO_MINIMO_BUSCA) query = query.ilike('busca', `%${termoBusca}%`);
  const inicio = (filtros.page - 1) * filtros.pageSize;
  const { data, count, error } = await query.range(inicio, inicio + filtros.pageSize - 1);
  if (error) throw new Error('Não foi possível buscar itens do mercado: ' + error.message);
  return { itens: ((data ?? []) as MarketRow[]).map(fromRow), total: count ?? 0 };
}

export async function carregarLookupDeItens(refs: MercadoLookupRef[]): Promise<void> {
  const ids = new Set<string>();
  const nomes = new Set<string>();
  for (const ref of refs) {
    const id = ref.id?.trim();
    const nome = ref.nome?.trim().toLowerCase();
    if (id && !lookupItens.has(id)) ids.add(id);
    if (nome && !lookupItens.has(nome)) nomes.add(nome);
  }
  const consultas: { filtro: string; nome?: string }[] = [
    ...[...ids].map((id) => ({ filtro: `id.eq.${valorPostgrest(id)}` })),
    ...[...nomes].map((nome) => ({ filtro: `nome.ilike.${valorPostgrest(`%${nome}%`)}`, nome })),
  ];
  for (let inicio = 0; inicio < consultas.length; inicio += 200) {
    const lote = consultas.slice(inicio, inicio + 200);
    const { data, error } = await supabase
      .from('market_items')
      .select(COLUNAS_LISTAGEM)
      .or(lote.map((consulta) => consulta.filtro).join(','))
      .order('ordem', { ascending: true })
      .order('created_at', { ascending: false })
      .order('id', { ascending: true });
    if (error) throw new Error('Não foi possível carregar os itens referenciados pela ficha: ' + error.message);
    for (const row of (data ?? []) as MarketRow[]) {
      const item = fromRow(row);
      lookupItens.delete(item.id);
      lookupItens.delete(item.nome.trim().toLowerCase());
      lookupItens.set(item.id, item);
      lookupItens.set(item.nome.trim().toLowerCase(), item);
      for (const consulta of lote) {
        const nomeConsultado = consulta.nome?.trim().toLowerCase();
        if (nomeConsultado && !lookupItens.has(nomeConsultado) && item.nome.toLowerCase().includes(nomeConsultado)) {
          lookupItens.set(nomeConsultado, item);
        }
      }
    }
    while (lookupItens.size > 1000) {
      const chaveMaisAntiga = lookupItens.keys().next().value;
      if (chaveMaisAntiga === undefined) break;
      lookupItens.delete(chaveMaisAntiga);
    }
  }
}

export function consultarLookupDeItens(id?: string, nome?: string): MercadoItem | undefined {
  if (id) {
    const porId = lookupItens.get(id.trim());
    if (porId) return porId;
  }
  return nome ? lookupItens.get(nome.trim().toLowerCase()) : undefined;
}

async function listarPaginaDeCategoria(categoria: CategoriaMercado, inicio: number, fim: number) {
  let query = supabase
    .from('market_items')
    .select(COLUNAS_LISTAGEM, { count: 'exact' })
    .order('ordem', { ascending: true })
    .order('created_at', { ascending: false })
    .order('id', { ascending: true });
  query = aplicarCategoria(query, categoria);
  const { data, count, error } = await query.range(inicio, fim);
  if (error) throw new Error('Não foi possível carregar o catálogo do mercado: ' + error.message);
  return { itens: ((data ?? []) as MarketRow[]).map(fromRow), total: count ?? 0 };
}

async function getItensPorCategoria(categoria: CategoriaMercado): Promise<MercadoItem[]> {
  const cache = catalogoPorCategoria.get(categoria);
  if (cache && Date.now() - cache.carregadoEm < CATALOGO_TTL_MS) return cache.itens;

  const itens: MercadoItem[] = [];
  let total = 0;
  do {
    const pagina = await listarPaginaDeCategoria(categoria, itens.length, itens.length + 999);
    itens.push(...pagina.itens);
    total = pagina.total;
  } while (itens.length < total);
  catalogoPorCategoria.set(categoria, { itens, carregadoEm: Date.now() });
  return itens;
}

async function upsertMercadoria(item: MercadoItem, operation: 'criar' | 'atualizar'): Promise<MercadoItem> {
  const sessionUserId = useSessionStore.getState().session?.user.id ?? null;
  const { error } = await supabase
    .from('market_items')
    .upsert({ id: item.id, ...toRow(item), created_by: sessionUserId }, { onConflict: 'id' });

  if (error) throw new Error(`Não foi possível ${operation} mercadoria: ` + error.message);
  // O item mudou: o lookup da ficha não pode continuar servindo a cópia antiga.
  limparCaches();
  return item;
}

/** O PostgREST devolve a mensagem do banco em um objeto simples, não em um Error. */
function mensagemDoErro(error: unknown): string {
  if (error instanceof Error) return error.message;
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const mensagem = (error as { message: unknown }).message;
    if (typeof mensagem === 'string' && mensagem.trim()) return mensagem;
  }
  return 'Falha inesperada na comunicação com o servidor.';
}

/**
 * A compra acontece inteira no banco: a RPC confere saldo, estoque e permissões,
 * baixa o estoque do cliente, debita as Moedas e entrega os itens no inventário
 * na mesma transação. Aqui só resta refazer os valores derivados da ficha gravada.
 */
async function comprarNoServidor(
  fichaId: string,
  linhas: LinhaDeCompraEmLote[]
): Promise<{ total: number; fichaAtualizada: FichaCompleta }> {
  // Cada viagem à rede tem limite próprio: uma resposta que nunca chega não pode
  // deixar o modal de compra preso em "Processando..." para sempre.
  const { data, error } = await withTimeout(Promise.resolve(supabase.rpc('comprar_do_mercado', {
    p_character_id: fichaId,
    p_itens: linhas.map((linha) => ({ itemId: linha.item.id, quantidade: linha.quantidade })),
  })));
  if (error) throw new Error(mensagemDoErro(error));

  const pacote = (data ?? {}) as { total?: unknown; ficha?: unknown };
  const fichaGravada = pacote.ficha
    ? montarFichaPersistida(pacote.ficha as FichaPersistidaRow)
    : null;
  if (!fichaGravada) {
    throw new Error('A compra foi registrada, mas a ficha do personagem não voltou do servidor.');
  }

  // Peso, carga e defesas saem do motor da ficha, sobre o documento que o banco gravou.
  const fichaAtualizada = fichaService.calcularEngine(fichaGravada);
  const salvo = await withTimeout(fichaService.saveFicha(fichaId, fichaAtualizada));
  if (!salvo) {
    throw new Error('A compra foi registrada, mas não foi possível recalcular a ficha do personagem.');
  }

  return { total: Number(pacote.total) || 0, fichaAtualizada };
}

export interface LinhaDeCompraEmLote {
  item: MercadoItem;
  quantidade: number;
}

export interface ResultadoCompraEmLote {
  /** Total pago pelas linhas do carrinho, já com o preço por dúzia dos projéteis. */
  total: number;
  saldoRestante: number;
  novoPeso: number;
  fichaAtualizada: FichaCompleta;
}

export const mercadoService = {
  listarItens,
  buscarItens,
  buscarItemPorId,
  listarNovidades,
  contarItens,
  getItensPorCategoria,
  limparCaches,

  /**
   * Compra de um item: quem valida e grava é a RPC `comprar_do_mercado`, que baixa
   * o estoque do cliente, debita as Moedas e entrega o item no inventário de uma vez.
   */
  efetuarCompra: async ({
    fichaId,
    item,
    quantidade,
  }: {
    fichaId: string;
    item: MercadoItem;
    quantidade: number;
  }): Promise<{ sucesso: boolean; mensagem: string; saldoRestante: number; novoPeso: number; fichaAtualizada: FichaCompleta }> => {
    const { fichaAtualizada } = await comprarNoServidor(fichaId, [{ item, quantidade }]);

    return {
      sucesso: true,
      mensagem: `Compra de ${quantidade}x ${item.nome} realizada com sucesso!`,
      saldoRestante: fichaAtualizada.recursos.dinheiro,
      novoPeso: fichaAtualizada.recursos.carga_total_peso,
      fichaAtualizada,
    };
  },

  /**
   * Compra do carrinho: a RPC recebe todas as linhas de uma só vez e valida cada
   * uma antes de gravar. Ou o carrinho inteiro é comprado, ou nada é — nenhuma
   * linha fica pela metade e o estoque nunca fica abaixo do que foi vendido.
   */
  efetuarCompraEmLote: async ({
    fichaId,
    linhas,
  }: {
    fichaId: string;
    linhas: LinhaDeCompraEmLote[];
  }): Promise<ResultadoCompraEmLote> => {
    if (linhas.length === 0) {
      throw new Error('O carrinho está vazio.');
    }

    const { total, fichaAtualizada } = await comprarNoServidor(fichaId, linhas);

    return {
      total,
      saldoRestante: fichaAtualizada.recursos.dinheiro,
      novoPeso: fichaAtualizada.recursos.carga_total_peso,
      fichaAtualizada,
    };
  },

  criarMercadoria: async (item: MercadoItem): Promise<MercadoItem> => upsertMercadoria(item, 'criar'),

  atualizarMercadoria: async (item: MercadoItem): Promise<MercadoItem> => upsertMercadoria(item, 'atualizar'),

  excluirMercadoria: async (id: string): Promise<boolean> => {
    const { error } = await supabase.from('market_items').delete().eq('id', id);
    if (error) throw new Error('Não foi possível excluir mercadoria: ' + error.message);
    // O item deixou de existir: o lookup da ficha não pode continuar servindo-o.
    limparCaches();
    return true;
  },
  listarEstoqueDoMercado,
  definirEstoqueDoMercado,
};

export interface EstoqueDoMercadoItem {
  itemId: string;
  nome: string;
  categoria: CategoriaMercado;
  isEpico: boolean;
  /** Peça única: existe uma só no cliente e não volta sozinha para a prateleira. */
  isUnico: boolean;
  estoqueInicial: number;
  reposicaoDias: number;
  /** Unidades na prateleira do cliente neste momento. */
  quantidade: number;
  ultimaReposicao: string | null;
  compradoPor: string | null;
  compradoPorNome: string | null;
  compradoEm: string | null;
}

export interface EstoqueDoMercadoPagina {
  itens: EstoqueDoMercadoItem[];
  total: number;
}

export interface FiltrosEstoqueDoMercado {
  /** Cliente cujo estoque será gerido; ausente usa o cliente do próprio usuário. */
  tenantId?: string | null;
  categoria?: CategoriaMercado | null;
  busca?: string;
  page: number;
  pageSize: number;
}

type EstoqueRow = {
  item_id: string;
  nome: string;
  categoria: string;
  is_epico: boolean;
  is_unico: boolean;
  estoque_inicial: number | string;
  reposicao_dias: number | string;
  quantidade: number | string;
  ultima_reposicao: string | null;
  comprado_por: string | null;
  comprado_por_nome: string | null;
  comprado_em: string | null;
  total: number | string;
};

function fromEstoqueRow(row: EstoqueRow): EstoqueDoMercadoItem {
  return {
    itemId: row.item_id,
    nome: row.nome,
    categoria: row.categoria as CategoriaMercado,
    isEpico: Boolean(row.is_epico),
    isUnico: Boolean(row.is_unico),
    estoqueInicial: Number(row.estoque_inicial) || 0,
    reposicaoDias: Number(row.reposicao_dias) || REPOSICAO_DIAS_PADRAO,
    quantidade: Number(row.quantidade) || 0,
    ultimaReposicao: row.ultima_reposicao,
    compradoPor: row.comprado_por,
    compradoPorNome: row.comprado_por_nome,
    compradoEm: row.comprado_em,
  };
}

/**
 * Estoque vigente de cada mercadoria para um cliente. A RPC devolve o disponível
 * já com a reposição de 3 dias aplicada, e resolve a permissão no banco: o Mestre
 * consulta o próprio cliente e o Administrador, qualquer um.
 */
export async function listarEstoqueDoMercado(filtros: FiltrosEstoqueDoMercado): Promise<EstoqueDoMercadoPagina> {
  const { data, error } = await withTimeout(Promise.resolve(supabase.rpc('listar_estoque_do_mercado', {
    p_tenant_id: filtros.tenantId ?? null,
    p_categoria: filtros.categoria ?? null,
    p_busca: filtros.busca?.trim() || null,
    p_pagina: filtros.page,
    p_tamanho: filtros.pageSize,
  })));
  if (error) throw new Error('Não foi possível carregar o estoque do Mercado: ' + mensagemDoErro(error));

  const linhas = (data ?? []) as unknown as EstoqueRow[];
  return {
    itens: linhas.map(fromEstoqueRow),
    total: linhas.length > 0 ? Number(linhas[0].total) || 0 : 0,
  };
}

/**
 * Ajusta a prateleira de uma mercadoria: um número zera ou limita o estoque e
 * `null` reabastece até o estoque inicial do catálogo. A RPC recusa quem não é o
 * Mestre do cliente nem o Administrador da plataforma.
 */
export async function definirEstoqueDoMercado({
  itemId,
  quantidade,
  tenantId,
}: {
  itemId: string;
  quantidade: number | null;
  tenantId?: string | null;
}): Promise<{ quantidade: number; estoqueInicial: number; isUnico: boolean }> {
  const { data, error } = await withTimeout(Promise.resolve(supabase.rpc('definir_estoque_do_mercado', {
    p_item_id: itemId,
    p_quantidade: quantidade,
    p_tenant_id: tenantId ?? null,
  })));
  if (error) throw new Error(mensagemDoErro(error));

  const pacote = (data ?? {}) as { quantidade?: unknown; estoqueInicial?: unknown; isUnico?: unknown };
  return {
    quantidade: Number(pacote.quantidade) || 0,
    estoqueInicial: Number(pacote.estoqueInicial) || 0,
    isUnico: Boolean(pacote.isUnico),
  };
}
