import { useState } from 'react';
import { invalidateAsyncDataCache, useAsyncData } from '@/hooks/useAsyncData';
import { cacheKeys } from '@/services/cacheKeys';
import { tenantService } from '@/services/tenantService';
import { definirTrocasDoCliente, listarPropostasDaMesa } from '@/services/trocaService';
import type { NegociacoesDaMesa } from '@/types/social';

interface UseNegociacoesDaMesaOptions {
  isMaster: boolean;
  tenantId: string | null;
  onStatus: (mensagem: string) => void;
}

export function useNegociacoesDaMesa({ isMaster, tenantId, onStatus }: UseNegociacoesDaMesaOptions) {
  const [salvandoTrocas, setSalvandoTrocas] = useState(false);
  const clienteQuery = useAsyncData(
    () => (tenantId ? tenantService.getTenant(tenantId) : Promise.resolve(null)),
    [tenantId],
    { cacheKey: cacheKeys.cliente(tenantId), enabled: isMaster && Boolean(tenantId) }
  );
  const propostasQuery = useAsyncData<NegociacoesDaMesa>(
    () => (isMaster && tenantId ? listarPropostasDaMesa() : Promise.resolve({ pendentes: 0, propostas: [] })),
    [tenantId],
    { cacheKey: cacheKeys.propostasDaMesa(tenantId), enabled: isMaster && Boolean(tenantId) }
  );

  const alternarTrocas = async (habilitado: boolean) => {
    onStatus('');
    setSalvandoTrocas(true);
    try {
      await definirTrocasDoCliente(habilitado);
      if (tenantId) invalidateAsyncDataCache(cacheKeys.cliente(tenantId));
      clienteQuery.reload();
      onStatus(habilitado
        ? 'Negociações liberadas para o cliente.'
        : 'Negociações bloqueadas para o cliente.');
    } catch {
      onStatus('Não foi possível alterar as negociações do cliente.');
    } finally {
      setSalvandoTrocas(false);
    }
  };

  const refresh = () => {
    clienteQuery.reload();
    propostasQuery.reload();
  };

  return {
    permiteTrocas: clienteQuery.data?.permite_trocas ?? true,
    salvandoTrocas,
    alternarTrocas,
    /** Enquanto o cliente não chegou, o interruptor fica travado para não mostrar valor suposto. */
    carregandoCliente: clienteQuery.isLoading,
    isLoading: clienteQuery.isLoading || propostasQuery.isLoading,
    loadError: clienteQuery.error || propostasQuery.error
      ? 'Não foi possível carregar as negociações da mesa.'
      : '',
    pendentes: propostasQuery.data?.pendentes ?? 0,
    propostas: propostasQuery.data?.propostas ?? [],
    refresh,
  };
}

export default useNegociacoesDaMesa;
