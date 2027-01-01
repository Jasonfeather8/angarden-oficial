import { create } from 'zustand';
import { maximoDeCompra } from '@/services/mercadoService';
import type { MercadoItem } from '@/types';

export interface LinhaDoCarrinho {
  item: MercadoItem;
  quantidade: number;
}

interface CarrinhoDoMercadoState {
  itens: LinhaDoCarrinho[];
  adicionar: (item: MercadoItem, quantidade: number) => void;
  definirQuantidade: (itemId: string, quantidade: number) => void;
  remover: (itemId: string) => void;
  limpar: () => void;
}

/**
 * Carrinho de compras do Mercado. Vive apenas em memória, enquanto a tela do
 * Mercado está montada, e pertence a um único personagem comprador: trocar o
 * comprador esvazia o carrinho.
 */
export const useCarrinhoDoMercado = create<CarrinhoDoMercadoState>((set) => ({
  itens: [],

  adicionar: (item, quantidade) =>
    set((state) => {
      const maximo = maximoDeCompra(item);
      if (maximo === 0) return state;
      const quantidadeLimitada = Math.max(1, Math.floor(quantidade || 1));
      const quantidadeFinal = maximo === null ? quantidadeLimitada : Math.min(maximo, quantidadeLimitada);
      const existente = state.itens.findIndex((linha) => linha.item.id === item.id);
      if (existente < 0) return { itens: [...state.itens, { item, quantidade: quantidadeFinal }] };
      // O item voltou ao carrinho: a quantidade escolhida agora substitui a anterior.
      const itens = [...state.itens];
      itens[existente] = { item, quantidade: quantidadeFinal };
      return { itens };
    }),

  definirQuantidade: (itemId, quantidade) =>
    set((state) => ({
      itens: state.itens.map((linha) => {
        if (linha.item.id !== itemId) return linha;
        const maximo = maximoDeCompra(linha.item);
        if (maximo === 0) return linha;
        const quantidadeLimitada = Math.max(1, Math.floor(quantidade || 1));
        return {
          ...linha,
          quantidade: maximo === null ? quantidadeLimitada : Math.min(maximo, quantidadeLimitada),
        };
      }),
    })),

  remover: (itemId) =>
    set((state) => ({ itens: state.itens.filter((linha) => linha.item.id !== itemId) })),

  limpar: () => set({ itens: [] }),
}));

export default useCarrinhoDoMercado;
