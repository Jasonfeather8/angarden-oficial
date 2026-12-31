import { useEffect } from 'react';
import { useAuthorization } from '@/hooks/useAuthorization';
import { usePendenciasStore } from '@/store/usePendenciasStore';

export function usePendenciasSociais() {
  const { userId } = useAuthorization();
  const pedidosRecebidos = usePendenciasStore((state) => state.pedidosRecebidos);
  const propostasRecebidas = usePendenciasStore((state) => state.propostasRecebidas);

  useEffect(() => {
    void usePendenciasStore.getState().carregar(userId);
  }, [userId]);

  return {
    pedidosRecebidos,
    propostasRecebidas,
    recarregar: () => usePendenciasStore.getState().carregar(userId, true),
  };
}

export default usePendenciasSociais;
