import { useEffect, useState } from 'react';
import { useAuthorization } from '../../hooks/useAuthorization';
import { useFichaStore } from '../../store/useFichaStore';
import { fichaService } from '../../services/fichaService';
import { mercadoService } from '../../services/mercadoService';
import { withTimeout } from '../../utils/withTimeout';
import type { LinhaDoCarrinho } from '../../store/useCarrinhoDoMercado';
import type { FichaCompleta, MercadoItem } from '../../types';
import type { PersonagemResumo } from '../ModalSelecionarComprador';

/**
 * Domínio do comprador: comitiva disponível, ficha carregada, bolsa, carga,
 * permissões de compra e o fluxo de confirmação da compra.
 *
 * `onEstoqueAlterado` avisa o catálogo de que a prateleira mudou: a compra baixa
 * o estoque no banco e a lista precisa ser relida para não mostrar o valor antigo.
 */
export function useCompradorDoMercado({ onEstoqueAlterado }: { onEstoqueAlterado?: () => void } = {}) {
  const { can } = useAuthorization();
  const storeCharacterId = useFichaStore((state) => state.characterId);
  const setStoreCharacterId = useFichaStore((state) => state.setCharacterId);

  const [personagemId, setPersonagemId] = useState<string>(() => storeCharacterId);
  const [listaPersonagens, setListaPersonagens] = useState<PersonagemResumo[]>([]);
  const [ficha, setFicha] = useState<FichaCompleta | null>(null);
  const [fichaCarregadaId, setFichaCarregadaId] = useState<string | null>(null);
  const [loadingFicha, setLoadingFicha] = useState<boolean>(true);
  const [erroFicha, setErroFicha] = useState<string | null>(null);

  const fichaDoComprador = fichaCarregadaId !== null && fichaCarregadaId === personagemId ? ficha : null;

  // Carregar lista de personagens disponíveis
  const carregarListaPersonagens = async () => {
    try {
      const lista = await withTimeout(fichaService.getListaPersonagens());
      setListaPersonagens(lista);
      if (lista.length > 0 && !lista.some((p) => p.id === personagemId)) {
        setPersonagemId(lista[0].id);
      }
    } catch (e) {
      console.error('Erro ao carregar lista de personagens', e);
      setErroFicha('Não foi possível carregar a lista de personagens compradores.');
    }
  };

  /** Reflete na tela e na lista da comitiva a ficha que acabou de chegar do servidor. */
  const aplicarFichaNaTela = (id: string, fichaAtualizada: FichaCompleta) => {
    setFicha(fichaAtualizada);
    setFichaCarregadaId(id);
    setListaPersonagens((lista) =>
      lista.map((p) => (p.id === id ? { ...p, dinheiro: fichaAtualizada.recursos?.dinheiro ?? 0 } : p))
    );
  };

  // Carregar dados da ficha do personagem selecionado para consultar saldo, peso e inventário
  const carregarFicha = async (idParaCarregar: string): Promise<FichaCompleta | null> => {
    if (!idParaCarregar) {
      setFicha(null);
      setFichaCarregadaId(null);
      setErroFicha(null);
      setLoadingFicha(false);
      return null;
    }
    try {
      setLoadingFicha(true);
      // Troca de personagem: a ficha anterior não pode continuar aparecendo como se fosse do novo comprador.
      // Recarregar o mesmo personagem (ex.: depois de uma negociação) mantém os valores atuais na tela.
      if (fichaCarregadaId !== idParaCarregar) setFichaCarregadaId(null);
      setErroFicha(null);
      const data = await withTimeout(fichaService.getFicha(idParaCarregar));
      aplicarFichaNaTela(idParaCarregar, data);
      return data;
    } catch (e) {
      console.error('Erro ao carregar ficha para o mercado', e);
      setFicha(null);
      setFichaCarregadaId(null);
      setErroFicha(
        e instanceof Error ? e.message : 'Não foi possível carregar a bolsa do personagem.'
      );
      return null;
    } finally {
      setLoadingFicha(false);
    }
  };

  useEffect(() => {
    carregarListaPersonagens();
  }, []);

  useEffect(() => {
    carregarFicha(personagemId);
  }, [personagemId]);

  // Permissões de acesso e compra no mercado para a ficha selecionada.
  const temPermissaoEpica = can.accessEpicMarket(fichaDoComprador);
  const temPermissaoArcano = can.accessArcanoMarket(fichaDoComprador);
  const temPermissaoCompra = can.buyInMarket(fichaDoComprador);

  const saldoAtual = fichaDoComprador?.recursos?.dinheiro ?? 0;
  const cargaAtual = fichaDoComprador?.recursos?.carga_total_peso ?? 0;

  // Seleção do comprador na comitiva (sincroniza com o store global da ficha)
  const selecionarComprador = (novoId: string) => {
    setPersonagemId(novoId);
    setStoreCharacterId(novoId);
  };

  /**
   * A compra é leitura-modificação-escrita da ficha: com alterações pendentes na
   * tela da ficha, a gravação descartaria o que ainda não foi salvo.
   */
  const garantirFichaSemAlteracoesPendentes = () => {
    const store = useFichaStore.getState();
    if (store.characterId === personagemId && store.hasUnsavedChanges) {
      throw new Error(
        'Há alterações não salvas na ficha deste personagem. Abra a ficha, use o botão Salvar e volte para concluir a compra.'
      );
    }
  };

  // Confirmação de compra no modal
  const confirmarCompra = async (item: MercadoItem, quantidade: number) => {
    garantirFichaSemAlteracoesPendentes();

    const resultado = await mercadoService.efetuarCompra({
      fichaId: personagemId,
      item,
      quantidade,
    });

    // O serviço devolve a ficha que acabou de gravar: tela e store se atualizam
    // com ela, sem nenhuma releitura do documento inteiro no servidor.
    aplicarFichaNaTela(personagemId, resultado.fichaAtualizada);
    useFichaStore.getState().adotarFichaGravada(personagemId, resultado.fichaAtualizada);
    onEstoqueAlterado?.();
  };

  // Compra do carrinho: todas as linhas em uma única gravação da ficha.
  const comprarCarrinho = async (linhas: LinhaDoCarrinho[]) => {
    garantirFichaSemAlteracoesPendentes();

    const resultado = await mercadoService.efetuarCompraEmLote({
      fichaId: personagemId,
      linhas,
    });

    aplicarFichaNaTela(personagemId, resultado.fichaAtualizada);
    useFichaStore.getState().adotarFichaGravada(personagemId, resultado.fichaAtualizada);
    onEstoqueAlterado?.();
    return resultado;
  };

  return {
    personagemId,
    listaPersonagens,
    loadingFicha,
    erroFicha,
    fichaDoComprador,
    saldoAtual,
    cargaAtual,
    temPermissaoEpica,
    temPermissaoArcano,
    temPermissaoCompra,
    selecionarComprador,
    confirmarCompra,
    comprarCarrinho,
    carregarListaPersonagens,
    carregarFicha,
  };
}
