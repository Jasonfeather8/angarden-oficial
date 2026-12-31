import { useState } from 'react';
import { useAsyncData } from '@/hooks/useAsyncData';
import { useAuthorization } from '@/hooks/useAuthorization';
import { cacheKeys } from '@/services/cacheKeys';
import { listarAmigos } from '@/services/friendService';
import { usePendenciasStore } from '@/store/usePendenciasStore';
import { useFichaStore } from '@/store/useFichaStore';
import {
  cancelarPropostaDeTroca,
  criarPropostaDeTroca,
  listarItensNegociaveis,
  listarPropostas,
  responderPropostaDeTroca,
  venderItensAoMercado,
} from '@/services/trocaService';
import type { ItemParaVenda, PropostaDeTrocaInput } from '@/types/social';

interface UseTrocasProps {
  characterId: string | null;
  onDadosAlterados: () => Promise<void>;
}

export function useTrocas({ characterId, onDadosAlterados }: UseTrocasProps) {
  const { userId } = useAuthorization();
  const propostas = useAsyncData(
    () => characterId ? listarPropostas(characterId) : Promise.resolve([]),
    [characterId],
    { cacheKey: cacheKeys.propostasDeTroca(characterId), enabled: Boolean(characterId) },
  );
  const meusItens = useAsyncData(
    () => characterId ? listarItensNegociaveis(characterId) : Promise.resolve([]),
    [characterId],
    { cacheKey: cacheKeys.itensNegociaveis(characterId), enabled: Boolean(characterId) },
  );
  const amigos = useAsyncData(
    listarAmigos,
    [userId],
    { cacheKey: cacheKeys.amigos(userId), enabled: Boolean(userId) },
  );
  const [personagemDoAmigoId, setPersonagemDoAmigoId] = useState<string | null>(null);
  const itensDoAmigo = useAsyncData(
    () => personagemDoAmigoId ? listarItensNegociaveis(personagemDoAmigoId) : Promise.resolve([]),
    [personagemDoAmigoId],
    { cacheKey: cacheKeys.itensNegociaveis(personagemDoAmigoId), enabled: Boolean(personagemDoAmigoId) },
  );
  const [acaoEmAndamento, setAcaoEmAndamento] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);

  const executar = async (acao: string, operacao: () => Promise<string | void>, alteraDados = false) => {
    setErro(null);
    setMensagem(null);
    setAcaoEmAndamento(acao);
    try {
      const resultado = await operacao();
      propostas.reload();
      meusItens.reload();
      await usePendenciasStore.getState().carregar(userId, true);
      if (alteraDados) {
        itensDoAmigo.reload();
        await onDadosAlterados();
      }
      if (typeof resultado === 'string') setMensagem(resultado);
      return true;
    } catch (error) {
      setErro(error instanceof Error ? error.message : String(error));
      return false;
    } finally {
      setAcaoEmAndamento(null);
    }
  };

  const enviarProposta = (entrada: PropostaDeTrocaInput) => executar(
    'enviar-proposta', async () => {
      await criarPropostaDeTroca(entrada);
      return 'Proposta enviada.';
    },
  );
  const responder = (propostaId: string, aceitar: boolean) => {
    if (aceitar) {
      const store = useFichaStore.getState();
      if (store.characterId === characterId && store.hasUnsavedChanges) {
        setErro('Você tem alterações não salvas na Ficha Técnica deste personagem. Salve a ficha antes de aceitar a proposta.');
        return Promise.resolve(false);
      }
    }
    return executar(
      `responder-${propostaId}`, async () => {
        await responderPropostaDeTroca(propostaId, aceitar);
        return aceitar ? 'Proposta aceita.' : 'Proposta recusada.';
      }, aceitar,
    );
  };
  const cancelar = (propostaId: string) => executar(
    `cancelar-${propostaId}`, async () => {
      await cancelarPropostaDeTroca(propostaId);
      return 'Proposta cancelada.';
    },
  );
  const vender = async (itens: ItemParaVenda[]): Promise<{ total: number; saldo: number } | null> => {
    if (!characterId || itens.length === 0) return null;
    const store = useFichaStore.getState();
    if (store.characterId === characterId && store.hasUnsavedChanges) {
      setErro('Você tem alterações não salvas na Ficha Técnica deste personagem. Salve a ficha antes de vender ao mercado.');
      return null;
    }
    let venda: { total: number; saldo: number } | null = null;
    const sucesso = await executar(
      'vender-itens', async () => {
        const resposta = await venderItensAoMercado(characterId, itens);
        venda = resposta;
        return `Venda concluída. Você recebeu ${resposta.total.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} moedas.`;
      }, true,
    );
    return sucesso && venda ? venda : null;
  };

  return {
    propostas,
    meusItens,
    amigos,
    recebidasPendentes: (propostas.data ?? []).filter((proposta) => proposta.status === 'pendente' && proposta.direcao === 'recebida').length,
    amigosComPersonagens: (amigos.data ?? []).filter((amigo) => amigo.personagens.length > 0),
    personagensDoAmigo: (userIdDoAmigo: string) => amigos.data?.find((amigo) => amigo.userId === userIdDoAmigo)?.personagens ?? [],
    personagemDoAmigoId,
    definirPersonagemDoAmigo: (id: string) => setPersonagemDoAmigoId(id || null),
    itensDoAmigo,
    acaoEmAndamento,
    erro,
    mensagem,
    enviarProposta,
    responder,
    cancelar,
    vender,
  };
}
