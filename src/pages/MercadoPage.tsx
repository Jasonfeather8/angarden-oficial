import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ShoppingBag, Package, Crown, Wand2, ArrowLeftRight } from 'lucide-react';
import { PageShell } from '../components/PageShell';
import { InfiniteCategoryScroll } from '../components/InfiniteCategoryScroll';
import { ModalCriarMercadoria } from '../components/ModalCriarMercadoria';
import { ModalSelecionarComprador } from '../components/ModalSelecionarComprador';
import { ErrorState } from '../components/ui/ErrorState';
import { useAuthorization } from '../hooks/useAuthorization';
import { agendarEmOciosidade } from '../utils/idleCallback';
import { AbasDeSecao } from '../components/mercado/AbasDeSecao';
import { SeletorDeModo, type ModoDoMercado } from '../components/mercado/SeletorDeModo';
import { AreaDeTrocas } from '../components/trocas/AreaDeTrocas';
import { usePendenciasSociais } from '@/hooks/usePendenciasSociais';
import { useFichaStore } from '@/store/useFichaStore';
import { BarraDeSubcategorias } from '../components/mercado/BarraDeSubcategorias';
import { BarraDeBuscaDoCatalogo } from '../components/mercado/BarraDeBuscaDoCatalogo';
import { CabecalhoDoMercado } from '../components/mercado/CabecalhoDoMercado';
import { ListaDeItensDoMercado } from '../components/mercado/ListaDeItensDoMercado';
import { ModalDetalhesCompraLazy, preloadModalDetalhesCompra } from '../components/mercado/modalDetalhesCompraLazy';
import { ModalInfoDoItemLazy, preloadModalInfoDoItem } from '../components/mercado/modalInfoDoItemLazy';
import { useCatalogoDoMercado } from '../components/mercado/useCatalogoDoMercado';
import { useCompradorDoMercado } from '../components/mercado/useCompradorDoMercado';
import { useModaisDoMercado } from '../components/mercado/useModaisDoMercado';
import { PainelDoCarrinho } from '../components/mercado/PainelDoCarrinho';
import { useCarrinhoDoMercado } from '../store/useCarrinhoDoMercado';
import { mercadoService, quantidadeInicialDeCompra } from '../services/mercadoService';
import { MERCADO_ITEM_PARAM } from '../routes/paths';
import { CABECALHO_POR_SECAO, secaoDoItem, type SecaoMercado } from '../components/mercado/catalogoMercado';

export const MercadoPage: React.FC = () => {
  // O catálogo global é gerido exclusivamente pelo Administrador.
  const { can, tenantId } = useAuthorization();
  const canManageCatalog = can.manageCatalog;

  const catalogo = useCatalogoDoMercado();
  // A compra baixa o estoque no banco: a lista do catálogo precisa ser relida.
  const comprador = useCompradorDoMercado({ onEstoqueAlterado: catalogo.invalidarCatalogo });
  const modais = useModaisDoMercado({ onCatalogoAlterado: catalogo.invalidarCatalogo });
  const itensDoCarrinho = useCarrinhoDoMercado((state) => state.itens);
  const adicionarAoCarrinho = useCarrinhoDoMercado((state) => state.adicionar);
  const [carrinhoAberto, setCarrinhoAberto] = useState(false);
  const idsNoCarrinho = useMemo(
    () => new Set(itensDoCarrinho.map((linha) => linha.item.id)),
    [itensDoCarrinho]
  );
  const [secaoAtiva, setSecaoAtiva] = useState<SecaoMercado>(catalogo.secaoMercado);
  const [searchParams, setSearchParams] = useSearchParams();
  const itemDoLink = searchParams.get(MERCADO_ITEM_PARAM);
  const [erroDoLink, setErroDoLink] = useState<string | null>(null);
  const modo: ModoDoMercado = searchParams.get('area') === 'trocas' ? 'trocas' : 'catalogo';
  const amigoDoLink = searchParams.get('amigo');
  const propostasPendentes = usePendenciasSociais().propostasRecebidas;
  const cabecalho = CABECALHO_POR_SECAO[catalogo.secaoMercado];
  const trocarSecao = (secao: SecaoMercado) => {
    setSecaoAtiva(secao);
    catalogo.trocarSecao(secao);
  };
  const removerItemDoLink = () => {
    const proximos = new URLSearchParams(searchParams);
    proximos.delete(MERCADO_ITEM_PARAM);
    setSearchParams(proximos, { replace: true });
  };
  const trocarModo = (novo: ModoDoMercado) => {
    const proximos = new URLSearchParams(searchParams);
    if (novo === 'trocas') proximos.set('area', 'trocas');
    else {
      proximos.delete('area');
      proximos.delete('amigo');
    }
    setSearchParams(proximos, { replace: true });
  };
  const removerAmigoDoLink = () => {
    const proximos = new URLSearchParams(searchParams);
    proximos.delete('amigo');
    setSearchParams(proximos, { replace: true });
  };
  const atualizarDadosDoComprador = async () => {
    if (!comprador.personagemId) return;
    const fichaAtualizada = await comprador.carregarFicha(comprador.personagemId);
    if (!fichaAtualizada) return;
    useFichaStore.getState().adotarFichaGravada(comprador.personagemId, fichaAtualizada);
  };

  // As duas telas sobrepostas do catálogo entram sob demanda, na ociosidade ou
  // quando o mouse passa por uma linha.
  const preloadModaisDoCatalogo = useCallback(() => {
    preloadModalDetalhesCompra();
    preloadModalInfoDoItem();
  }, []);

  useEffect(() => agendarEmOciosidade(preloadModaisDoCatalogo), [preloadModaisDoCatalogo]);

  // O carrinho pertence a um único comprador: trocar o personagem o esvazia.
  useEffect(() => {
    useCarrinhoDoMercado.getState().limpar();
  }, [comprador.personagemId]);

  // O carrinho vive apenas enquanto a tela do Mercado está montada.
  useEffect(() => () => useCarrinhoDoMercado.getState().limpar(), []);

  useEffect(() => {
    if (!itemDoLink) return;
    let ativo = true;
    const abrirMercadoriaDoLink = async () => {
      try {
        const item = await mercadoService.buscarItemPorId(itemDoLink);
        if (!ativo) return;
        if (!item) {
          setErroDoLink('A mercadoria deste link não está mais no Mercado.');
          return;
        }
        setErroDoLink(null);
        const secao = secaoDoItem(item);
        if (secao && secao !== catalogo.secaoMercado) trocarSecao(secao);
        modais.abrirDetalhes(item);
      } catch (erro) {
        if (!ativo) return;
        setErroDoLink(
          erro instanceof Error ? erro.message : 'Não foi possível abrir a mercadoria compartilhada.'
        );
      } finally {
        if (ativo) removerItemDoLink();
      }
    };
    void abrirMercadoriaDoLink();
    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [itemDoLink]);

  return (
    <>
      <PageShell id="page-mercado" variant="padrao" className="select-none"
        title={
          <h2 className="flex items-center gap-2 sm:gap-2.5 min-w-0">
            {modo === 'trocas' ? (
              <ArrowLeftRight className="w-5 h-5 sm:w-6 sm:h-6 text-[#c5a059] shrink-0" />
            ) : catalogo.secaoMercado === 'epico' ? (
              <Crown className="w-5 h-5 sm:w-6 sm:h-6 text-[#fbbf24] shrink-0 drop-shadow-[0_0_8px_rgba(245,158,11,0.6)]" />
            ) : catalogo.secaoMercado === 'arcano' ? (
              <Wand2 className="w-5 h-5 sm:w-6 sm:h-6 text-[#c084fc] shrink-0 drop-shadow-[0_0_8px_rgba(168,85,247,0.6)]" />
            ) : catalogo.secaoMercado === 'comum' ? (
              <Package className="w-5 h-5 sm:w-6 sm:h-6 text-[#c5a059] shrink-0" />
            ) : (
              <ShoppingBag className="w-5 h-5 sm:w-6 sm:h-6 text-[#c5a059] shrink-0" />
            )}
            <span className="truncate">{modo === 'trocas' ? 'Trocas & Vendas' : cabecalho.titulo}</span>
          </h2>
        }
        subtitle={modo === 'trocas' ? 'Negocie itens com seus amigos ou venda ao mercado' : cabecalho.subtitulo}
        headerRight={
          <CabecalhoDoMercado
            tenantId={tenantId}
            fichaDoComprador={comprador.fichaDoComprador}
            loadingFicha={comprador.loadingFicha}
            saldoAtual={comprador.saldoAtual}
            canManageCatalog={canManageCatalog && modo !== 'trocas'}
            canManageMarketStock={can.manageMarketStock && modo !== 'trocas'}
            mostrarCarrinho={modo !== 'trocas'}
            quantidadeNoCarrinho={itensDoCarrinho.length}
            onAbrirSelecaoComprador={modais.abrirSelecaoComprador}
            onCriarMercadoria={modais.abrirCriacao}
            onAbrirCarrinho={() => setCarrinhoAberto(true)}
          />
        }
      >
        <div className="space-y-4 pt-1 sm:pt-2 pb-6 px-0.5 sm:px-3">
          
          {comprador.erroFicha && (
            <ErrorState
              title="Falha ao carregar a bolsa do comprador"
              description={comprador.erroFicha}
              className="py-6"
              onRetry={() => {
                void comprador.carregarListaPersonagens();
                void comprador.carregarFicha(comprador.personagemId);
              }}
            />
          )}

          {erroDoLink && (
            <ErrorState
              title={erroDoLink === 'A mercadoria deste link não está mais no Mercado.' ? 'Mercadoria não encontrada' : 'Não foi possível abrir a mercadoria'}
              description={erroDoLink}
              className="py-6"
              onRetry={() => setErroDoLink(null)}
              retryLabel="Fechar aviso"
            />
          )}

          <SeletorDeModo modo={modo} onTrocar={trocarModo} propostasPendentes={propostasPendentes} />

          {modo === 'trocas' ? (
            <AreaDeTrocas
              characterId={comprador.personagemId || null}
              nomePersonagem={comprador.fichaDoComprador?.identidade?.nome_personagem}
              saldo={comprador.saldoAtual}
              carga={comprador.cargaAtual}
              onSelecionarPersonagem={modais.abrirSelecaoComprador}
              onDadosAlterados={atualizarDadosDoComprador}
              amigoDoLink={amigoDoLink}
              onAmigoDoLinkConsumido={removerAmigoDoLink}
            />
          ) : (
            <>
              <AbasDeSecao secaoAtiva={secaoAtiva} onTrocarSecao={trocarSecao} />
              <div className="w-full">
                <InfiniteCategoryScroll
                  tabs={catalogo.tabsConfig}
                  activeId={catalogo.activeCategory}
                  themeMode={catalogo.themeMode}
                  onSelect={catalogo.selecionarCategoria}
                />
              </div>
              {catalogo.mostrarSubcategorias && (
                <BarraDeSubcategorias
                  subcategorias={catalogo.subcategoriasAtuais}
                  subcategoriaAtiva={catalogo.subcategoriaAtiva}
                  rotuloCategoria={catalogo.rotuloEscopo}
                  onSelecionar={catalogo.selecionarSubcategoria}
                />
              )}
              <BarraDeBuscaDoCatalogo
                rotuloCategoria={catalogo.rotuloEscopo}
                subcategorias={catalogo.subcategoriasAtuais}
                subcategoriaAtiva={catalogo.subcategoriaAtiva}
                totalItens={catalogo.totalItens}
                buscandoItens={catalogo.buscandoItens}
                busca={catalogo.busca}
                onBuscaChange={catalogo.setBusca}
              />
              <ListaDeItensDoMercado
                itens={catalogo.itens}
                carregandoItens={catalogo.carregandoItens}
                erroItens={catalogo.erroItens}
                erroConsulta={catalogo.erroConsulta}
                totalItens={catalogo.totalItens}
                rotuloCategoria={catalogo.rotuloEscopo}
                temPermissaoEpica={comprador.temPermissaoEpica}
                temPermissaoArcano={comprador.temPermissaoArcano}
                idsNoCarrinho={idsNoCarrinho}
                onAbrirDetalhes={modais.abrirDetalhes}
                onAbrirInfo={modais.abrirInfo}
                onAdicionarAoCarrinho={(item) => adicionarAoCarrinho(item, quantidadeInicialDeCompra(item))}
                onPreloadDetalhes={preloadModaisDoCatalogo}
                onRecarregar={catalogo.recarregarItens}
                page={catalogo.page}
                totalPaginas={catalogo.totalPaginas}
                pageSize={catalogo.pageSize}
                isPlaceholderData={catalogo.isPlaceholderData}
                onPaginaAnterior={catalogo.paginaAnterior}
                onProximaPagina={catalogo.proximaPagina}
              />
            </>
          )}

        </div>
      </PageShell>

      {/* ========================================================================= */}
      {/* TELA 3.1 - MODAL DE DETALHES E COMPRA DE ITEM */}
      {/* ========================================================================= */}
      {(modais.isModalOpen || modais.selectedItem) && (
        <Suspense fallback={null}>
          <ModalDetalhesCompraLazy
            isOpen={modais.isModalOpen}
            onClose={modais.fecharDetalhes}
            item={modais.selectedItem}
            saldoAtual={comprador.saldoAtual}
            cargaAtual={comprador.cargaAtual}
            nomePersonagemComprador={comprador.fichaDoComprador?.identidade?.nome_personagem}
            temPermissaoEpica={comprador.temPermissaoEpica}
            temPermissaoArcano={comprador.temPermissaoArcano}
            temPermissaoCompra={comprador.temPermissaoCompra}
            onConfirmarCompra={comprador.confirmarCompra}
            onAdicionarAoCarrinho={adicionarAoCarrinho}
            noCarrinho={modais.selectedItem ? idsNoCarrinho.has(modais.selectedItem.id) : false}
            canManageCatalog={canManageCatalog}
            onEditar={modais.abrirEdicao}
            onExcluir={modais.excluirMercadoria}
          />
        </Suspense>
      )}

      {/* ========================================================================= */}
      {/* TELA 3.1.1 - VITRINE DO ITEM (LEITURA E EXPORTAÇÃO DO CARD) */}
      {/* ========================================================================= */}
      {(modais.isModalInfoOpen || modais.itemDeInfo) && (
        <Suspense fallback={null}>
          <ModalInfoDoItemLazy
            isOpen={modais.isModalInfoOpen}
            onClose={modais.fecharInfo}
            item={modais.itemDeInfo}
          />
        </Suspense>
      )}

      {/* ========================================================================= */}
      {/* TELA 3.2 - MODAL DE CRIAR / EDITAR MERCADORIA (ADMINISTRADOR) */}
      {/* ========================================================================= */}
      <ModalCriarMercadoria
        isOpen={modais.isModalCriarOpen}
        onClose={modais.fecharCriacao}
        onVoltar={modais.voltarParaDetalhes}
        onItemCriado={modais.salvarMercadoria}
        itemParaEdicao={modais.itemParaEdicao}
      />

      {/* ========================================================================= */}
      {/* TELA 3.3 - MODAL DE SELEÇÃO DE COMPRADOR DA COMITIVA */}
      {/* ========================================================================= */}
      <ModalSelecionarComprador
        isOpen={modais.isModalCompradorOpen}
        onClose={modais.fecharSelecaoComprador}
        personagens={comprador.listaPersonagens}
        personagemSelecionadoId={comprador.personagemId}
        onSelecionar={comprador.selecionarComprador}
      />

      {/* ========================================================================= */}
      {/* TELA 3.4 - PAINEL DESLIZANTE DO CARRINHO DE COMPRAS */}
      {/* ========================================================================= */}
      <PainelDoCarrinho
        aberto={carrinhoAberto}
        onFechar={() => setCarrinhoAberto(false)}
        saldoAtual={comprador.saldoAtual}
        nomeComprador={comprador.fichaDoComprador?.identidade?.nome_personagem}
        temPermissaoCompra={comprador.temPermissaoCompra}
        onFinalizar={comprador.comprarCarrinho}
      />

    </>
  );
};

export default MercadoPage;
