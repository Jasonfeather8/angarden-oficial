import { useMemo, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useAuthorization } from '@/hooks/useAuthorization';
import { useAsyncData } from '@/hooks/useAsyncData';
import { usePendenciasStore } from '@/store/usePendenciasStore';
import { cacheKeys } from '@/services/cacheKeys';
import {
  criarConviteDeAmizade,
  desfazerAmizade,
  enviarPedidoDeAmizade,
  listarAmigos,
  listarPedidosDeAmizade,
  responderPedidoDeAmizade,
} from '@/services/friendService';
import { conviteAmizadePath } from '@/routes/paths';

export function useAmigos() {
  const { userId } = useAuthorization();
  const queryClient = useQueryClient();
  const amigos = useAsyncData(listarAmigos, [], { cacheKey: cacheKeys.amigos(userId) });
  const pedidos = useAsyncData(listarPedidosDeAmizade, [], { cacheKey: cacheKeys.pedidosDeAmizade(userId) });
  const [acaoEmAndamento, setAcaoEmAndamento] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [mensagem, setMensagem] = useState<string | null>(null);
  const [mensagemConvite, setMensagemConvite] = useState<string | null>(null);
  const [linkDoConvite, setLinkDoConvite] = useState<string | null>(null);

  const pedidosRecebidos = useMemo(
    () => (pedidos.data ?? []).filter((pedido) => pedido.direcao === 'recebido'),
    [pedidos.data],
  );
  const pedidosEnviados = useMemo(
    () => (pedidos.data ?? []).filter((pedido) => pedido.direcao === 'enviado'),
    [pedidos.data],
  );

  const executarAcao = async (acao: string, operacao: () => Promise<void>, sucesso: string) => {
    setAcaoEmAndamento(acao);
    setErro(null);
    setMensagem(null);
    try {
      await operacao();
      await Promise.all([amigos.reload(), pedidos.reload()]);
      // Os resultados da busca vivem no React Query: sem isso a linha recém-pedida
      // continuaria oferecendo "Adicionar".
      await queryClient.invalidateQueries({ queryKey: ['amigos', 'busca'] });
      await usePendenciasStore.getState().carregar(userId, true);
      setMensagem(sucesso);
    } catch (cause) {
      setErro(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setAcaoEmAndamento(null);
    }
  };

  const enviarPedido = (destinatarioId: string) =>
    executarAcao(`enviar:${destinatarioId}`, () => enviarPedidoDeAmizade(destinatarioId).then(() => undefined), 'Pedido de amizade enviado.');

  const responder = (pedidoId: string, aceitar: boolean) =>
    executarAcao(`responder:${pedidoId}`, () => responderPedidoDeAmizade(pedidoId, aceitar), aceitar ? 'Pedido de amizade aceito.' : 'Pedido de amizade recusado.');

  const desfazer = (destinatarioId: string) =>
    executarAcao(`desfazer:${destinatarioId}`, () => desfazerAmizade(destinatarioId), 'Pedido ou amizade removido.');

  const copiarLink = async (url = linkDoConvite) => {
    if (!url) return;
    setErro(null);
    try {
      await navigator.clipboard.writeText(url);
      setMensagemConvite('Link copiado para a área de transferência.');
    } catch {
      setMensagemConvite('Não foi possível copiar automaticamente. Copie o link exibido.');
    }
  };

  const gerarConvite = async () => {
    setAcaoEmAndamento('convite');
    setErro(null);
    setMensagem(null);
    setMensagemConvite(null);
    try {
      const token = await criarConviteDeAmizade();
      const url = `${window.location.origin}${conviteAmizadePath(token)}`;
      setLinkDoConvite(url);
      await copiarLink(url);
    } catch (cause) {
      setErro(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setAcaoEmAndamento(null);
    }
  };

  return {
    amigos,
    pedidos,
    pedidosRecebidos,
    pedidosEnviados,
    acaoEmAndamento,
    erro,
    mensagem,
    mensagemConvite,
    linkDoConvite,
    enviarPedido,
    responder,
    desfazer,
    gerarConvite,
    copiarLink,
  };
}

export type EstadoAmigos = ReturnType<typeof useAmigos>;

export default useAmigos;
