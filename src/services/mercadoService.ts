import { MercadoItem, CategoriaMercado, FichaCompleta, ItemInventarioFicha } from '@/types';
import { supabase } from '@/integrations/supabase/client';
import { useSessionStore } from '@/store/useSessionStore';
import { fichaService } from './fichaService';
import { normalizarBusca, TAMANHO_MINIMO_BUSCA } from '@/utils/normalizarBusca';
import { invalidateAsyncDataCache } from '../hooks/useAsyncData';
import { cacheKeyPrefixes } from './cacheKeys';
import { withTimeout } from '../utils/withTimeout';

export const LOTE_PROJETEIS = 12;
export const MAX_UNIDADES_PROJETEIS = 48;

export function loteDeCompra(item: MercadoItem): number {
  return item.categoria === 'mercado_progeteis' ? LOTE_PROJETEIS : 1;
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

  return { ...colunasTipadas, dados };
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

const COLUNAS_LISTAGEM = 'id, nome, categoria, material, peso, dano, rd_base, preco, is_epico, efeito, descricao, icone_tipo, imagem_url, dados';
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
    Promise.resolve(supabase.from('market_items').select(COLUNAS_LISTAGEM).eq('id', id).maybeSingle())
  );
  if (error) throw new Error('Não foi possível abrir a mercadoria compartilhada: ' + error.message);
  return data ? fromRow(data as unknown as MarketRow) : null;
}

export async function listarNovidades(limite = 6): Promise<NovidadeMercado[]> {
  const { data, error } = await supabase
    .from('market_items')
    .select(`${COLUNAS_LISTAGEM}, created_at`)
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
    .from('market_items')
    .select(COLUNAS_LISTAGEM, { count: 'exact' })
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
  let query = supabase.from('market_items').select(COLUNAS_LISTAGEM, { count: 'exact' })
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

/**
 * Junta a mercadoria comprada ao inventário da ficha: quando o item já existe,
 * soma a quantidade e consolida os atributos técnicos; senão, cria a linha.
 */
function aplicarItemAoInventario(
  inventario: ItemInventarioFicha[],
  item: MercadoItem,
  quantidade: number
): void {
  const itemExistenteIndex = inventario.findIndex(
    (inv) => inv.item.toLowerCase() === item.nome.toLowerCase()
  );

  const desc = item.citacao || item.descricao || (item.efeito ? `${item.material || ''} - ${item.efeito}` : (item.material || 'Item adquirido no mercado'));

  const itemProps = {
    item: item.nome,
    nome: item.nome,
    peso: Number((item.peso || 0).toFixed(2)),
    descricao: desc,
    descricao_completa: item.descricao || item.informacoes || item.efeito || desc,
    citacao: item.citacao || item.informacoes,
    informacoes: item.informacoes || item.citacao || item.descricao,
    categoria: item.categoria,
    subcategoria: item.subcategoria,
    tipo: item.tipo,
    material: item.material,
    preco: item.preco !== undefined ? item.preco : 0,
    dano: item.dano,
    dano_arma: item.dano,
    resist: item.resist !== undefined ? item.resist : (item as { resistencia?: number }).resistencia,
    tensao: item.tensao,
    prec: item.prec,
    rd_base: item.rd_base,
    rd_por_peca: item.rd_por_peca,
    efeito: item.efeito,
    efeito_resumo: item.efeito_resumo || item.efeito,
    efeito_completo: item.efeito_completo || item.efeito,
    requisitos: item.requisitos || item.material,
    is_raro: Boolean(item.is_epico),
    is_epico: Boolean(item.is_epico),
    imagem_url: item.imagem_url,
    icone_tipo: item.icone_tipo,
  };

  if (itemExistenteIndex >= 0) {
    // Atualiza quantidade e consolida todos os atributos técnicos do item
    const it = inventario[itemExistenteIndex];
    const novaQtd = (it.quantidade || 1) + quantidade;
    Object.assign(it, itemProps, {
      id: it.id,
      quantidade: novaQtd,
      peso: Number(((it.peso || item.peso || 0)).toFixed(2)),
      is_raro: Boolean(item.is_epico || it.is_raro),
      is_epico: Boolean(item.is_epico || it.is_epico),
    });
  } else {
    inventario.push({
      id: `inv-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      quantidade: quantidade,
      ...itemProps,
    });
  }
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

  efetuarCompra: async ({
    fichaId,
    item,
    quantidade,
  }: {
    fichaId: string;
    item: MercadoItem;
    quantidade: number;
  }): Promise<{ sucesso: boolean; mensagem: string; saldoRestante: number; novoPeso: number; fichaAtualizada: FichaCompleta }> => {
    // Cada viagem à rede tem limite próprio: uma resposta que nunca chega não pode
    // deixar o modal de compra preso em "Processando..." para sempre.
    // A compra é leitura-modificação-escrita e não pode partir de uma cópia em cache.
    const ficha = await withTimeout(fichaService.getFicha(fichaId, { ignorarCache: true }));
    if (!ficha) {
      throw new Error('Ficha do personagem não encontrada.');
    }

    const custoTotal = custoDaCompra(item, quantidade);
    const saldoAtual = ficha.recursos?.dinheiro || 0;

    if (saldoAtual < custoTotal) {
      throw new Error(`Saldo insuficiente. Você possui ${saldoAtual} Moedas e a compra custa ${custoTotal}.`);
    }

    // Deduz o custo do dinheiro
    const novoDinheiro = saldoAtual - custoTotal;
    ficha.recursos.dinheiro = novoDinheiro;

    // Adiciona o item comprado ao inventário
    const inventarioAtual = ficha.suporte.inventario || [];
    aplicarItemAoInventario(inventarioAtual, item, quantidade);
    ficha.suporte.inventario = inventarioAtual;

    // Recalcula ficha completa (carga_total_peso, statusCarga, defesas, penalidades)
    const fichaAtualizada = fichaService.calcularEngine(ficha);
    const salvo = await withTimeout(fichaService.saveFicha(fichaId, fichaAtualizada));
    if (!salvo) {
      throw new Error('Não foi possível gravar a compra na ficha do personagem. Tente novamente.');
    }

    return {
      sucesso: true,
      mensagem: `Compra de ${quantidade}x ${item.nome} realizada com sucesso!`,
      saldoRestante: fichaAtualizada.recursos.dinheiro,
      novoPeso: fichaAtualizada.recursos.carga_total_peso,
      fichaAtualizada,
    };
  },

  /**
   * Compra do carrinho: uma única leitura da ficha, validação de todas as linhas
   * antes de gravar e uma única gravação. Ou o carrinho inteiro é comprado, ou
   * nada é — nenhuma linha fica pela metade.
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

    const ficha = await withTimeout(fichaService.getFicha(fichaId, { ignorarCache: true }));
    if (!ficha) {
      throw new Error('Ficha do personagem não encontrada.');
    }

    const total = Number(
      linhas.reduce((soma, linha) => soma + custoDaCompra(linha.item, linha.quantidade), 0).toFixed(2)
    );
    const saldoAtual = ficha.recursos?.dinheiro || 0;

    if (saldoAtual < total) {
      throw new Error(
        `Saldo insuficiente. Você possui ${saldoAtual} Moedas e o carrinho custa ${total}.`
      );
    }

    ficha.recursos.dinheiro = Number((saldoAtual - total).toFixed(2));

    const inventarioAtual = ficha.suporte.inventario || [];
    for (const linha of linhas) {
      aplicarItemAoInventario(inventarioAtual, linha.item, linha.quantidade);
    }
    ficha.suporte.inventario = inventarioAtual;

    // Recalcula ficha completa (carga_total_peso, statusCarga, defesas, penalidades)
    const fichaAtualizada = fichaService.calcularEngine(ficha);
    const salvo = await withTimeout(fichaService.saveFicha(fichaId, fichaAtualizada));
    if (!salvo) {
      throw new Error('Não foi possível gravar a compra na ficha do personagem. Tente novamente.');
    }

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
};
