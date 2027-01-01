import type { CategoriaMercado } from '../types';
import { mercadoService } from './mercadoService';
import { withTimeout } from '../utils/withTimeout';

export const TAMANHO_PAGINA_MERCADO = 10;
export const CATEGORIA_INICIAL_DO_MERCADO: CategoriaMercado = 'mercado_armas';
export const SUBCATEGORIA_INICIAL_DO_MERCADO = 'todas';

export interface PaginaMercadoParams {
  categoria: CategoriaMercado;
  categorias?: CategoriaMercado[];
  subcategoria: string;
  busca: string;
  page: number;
}

export function chavePaginaMercado({ categoria, categorias, subcategoria, busca, page }: PaginaMercadoParams) {
  const categoriasEstaveis = categorias ? [...categorias].sort() : undefined;
  return ['mercado', {
    escopo: categoriasEstaveis ? 'secao' : 'categoria',
    categoria,
    categorias: categoriasEstaveis,
    subcategoria,
    busca,
    page,
    pageSize: TAMANHO_PAGINA_MERCADO,
  }] as const;
}

export function carregarPaginaMercado({ categoria, categorias, subcategoria, busca, page }: PaginaMercadoParams) {
  return withTimeout(mercadoService.listarItens({
    categoria,
    categorias,
    subcategoria,
    busca,
    page,
    pageSize: TAMANHO_PAGINA_MERCADO,
  }));
}

export function paginaInicialDoMercado(): PaginaMercadoParams {
  return {
    categoria: CATEGORIA_INICIAL_DO_MERCADO,
    subcategoria: SUBCATEGORIA_INICIAL_DO_MERCADO,
    busca: '',
    page: 1,
  };
}

export const TAMANHO_PAGINA_ESTOQUE = 20;

export interface PaginaEstoqueParams {
  /** Cliente cujo estoque será gerido; ausente usa o cliente do próprio usuário. */
  tenantId: string | null;
  categoria: CategoriaMercado | null;
  busca: string;
  page: number;
}

/** A chave nasce sob o prefixo `mercado`, então qualquer escrita no catálogo a descarta. */
export function chavePaginaEstoque({ tenantId, categoria, busca, page }: PaginaEstoqueParams) {
  return ['mercado', 'estoque', {
    tenantId,
    categoria,
    busca,
    page,
    pageSize: TAMANHO_PAGINA_ESTOQUE,
  }] as const;
}

export function carregarPaginaEstoque({ tenantId, categoria, busca, page }: PaginaEstoqueParams) {
  return withTimeout(mercadoService.listarEstoqueDoMercado({
    tenantId,
    categoria,
    busca,
    page,
    pageSize: TAMANHO_PAGINA_ESTOQUE,
  }));
}
