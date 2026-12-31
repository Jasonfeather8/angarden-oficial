import { create } from 'zustand';
import { contarPendenciasSociais } from '@/services/friendService';

interface PendenciasState {
  pedidosRecebidos: number;
  propostasRecebidas: number;
  carregadoEm: number;
  carregar: (userId?: string | null, forcar?: boolean) => Promise<void>;
  limpar: () => void;
}

const requisicoes = new Map<string, Promise<void>>();
let usuarioAtivo: string | null = null;
let usuarioCarregado: string | null = null;

export const usePendenciasStore = create<PendenciasState>((set, get) => ({
  pedidosRecebidos: 0,
  propostasRecebidas: 0,
  carregadoEm: 0,

  limpar: () => {
    usuarioAtivo = null;
    usuarioCarregado = null;
    set({ pedidosRecebidos: 0, propostasRecebidas: 0, carregadoEm: 0 });
  },

  carregar: async (userId, forcar = false) => {
    if (!userId) {
      get().limpar();
      return;
    }

    usuarioAtivo = userId;
    const carregadoEm = get().carregadoEm;
    if (!forcar && usuarioCarregado === userId && carregadoEm > 0 && Date.now() - carregadoEm < 30_000) return;

    const existente = requisicoes.get(userId);
    if (existente) return existente;

    const requisicao = (async () => {
      try {
        const pendencias = await contarPendenciasSociais();
        if (usuarioAtivo === userId) {
          usuarioCarregado = userId;
          set({
            pedidosRecebidos: pendencias.pedidosRecebidos,
            propostasRecebidas: pendencias.propostasRecebidas,
            carregadoEm: Date.now(),
          });
        }
      } catch {
        // A contagem é decorativa; uma falha não deve interromper a interface.
      } finally {
        requisicoes.delete(userId);
      }
    })();
    requisicoes.set(userId, requisicao);
    return requisicao;
  },
}));

export default usePendenciasStore;
