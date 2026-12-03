import { useCallback, useEffect, useMemo, useState } from 'react';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  SUBCATEGORIA_INICIAL_DO_MERCADO,
  TAMANHO_PAGINA_MERCADO,
  carregarPaginaMercado as carregarPaginaDoCatalogo,
  chavePaginaMercado,
} from '../../services/mercadoQuery';
import type { CategoriaMercado } from '../../types';
import { normalizarBusca, TAMANHO_MINIMO_BUSCA } from '../../utils/normalizarBusca';
import {
  CATEGORIA_INICIAL_POR_SECAO,
  ID_TODOS,
  ROTULO_CURTO_POR_SECAO,
  SUBCATEGORIAS_POR_CATEGORIA,
  TAB_TODOS_POR_SECAO,
  TABS_POR_SECAO,
  categoriasDaSecao,
  derivarThemeMode,
  type CategoriaOuTodos,
  type SecaoMercado,
} from './catalogoMercado';

/**
 * Domínio do catálogo: seção, categoria, subcategoria e busca ativas, paginação
 * e a consulta paginada do catálogo global (com pré-carregamento da próxima página).
 */
export function useCatalogoDoMercado() {
  // Seção Geral do Mercado ('arsenal' | 'comum' | 'epico' | 'arcano')
  const [secaoMercado, setSecaoMercado] = useState<SecaoMercado>('arsenal');

  // Categoria ativa no seletor
  const [activeCategory, setActiveCategory] = useState<CategoriaOuTodos>(ID_TODOS);

  // Subcategoria ativa na categoria selecionada
  const [subcategoriaAtiva, setSubcategoriaAtiva] = useState<string>(SUBCATEGORIA_INICIAL_DO_MERCADO);

  const [busca, setBusca] = useState<string>('');
  const [buscaDebounced, setBuscaDebounced] = useState<string>('');
  const [page, setPage] = useState(1);
  const pageSize = TAMANHO_PAGINA_MERCADO;
  const queryClient = useQueryClient();
  const buscaAtiva = normalizarBusca(buscaDebounced).length >= TAMANHO_MINIMO_BUSCA;
  const escopoDeSecao = buscaAtiva || activeCategory === ID_TODOS;
  const categoriasConsulta = useMemo(
    () => escopoDeSecao ? categoriasDaSecao(secaoMercado) : undefined,
    [escopoDeSecao, secaoMercado]
  );
  const categoriaConsulta: CategoriaMercado = activeCategory === ID_TODOS
    ? CATEGORIA_INICIAL_POR_SECAO[secaoMercado]
    : activeCategory;
  const subcategoriaConsulta = escopoDeSecao ? 'todas' : subcategoriaAtiva;

  const chaveConsultaMercado = useCallback((pagina: number) => chavePaginaMercado({
    categoria: categoriaConsulta,
    categorias: categoriasConsulta,
    subcategoria: subcategoriaConsulta,
    busca: buscaDebounced,
    page: pagina,
  }), [categoriaConsulta, categoriasConsulta, subcategoriaConsulta, buscaDebounced]);

  const carregarPaginaMercado = useCallback((pagina: number) => carregarPaginaDoCatalogo({
    categoria: categoriaConsulta,
    categorias: categoriasConsulta,
    subcategoria: subcategoriaConsulta,
    busca: buscaDebounced,
    page: pagina,
  }), [categoriaConsulta, categoriasConsulta, subcategoriaConsulta, buscaDebounced]);

  const selecionarCategoria = useCallback((catId: string) => {
    setActiveCategory(catId as CategoriaOuTodos);
    setSubcategoriaAtiva('todas');
    setBusca('');
  }, []);

  const trocarSecao = useCallback((secao: SecaoMercado) => {
    setSecaoMercado(secao);
    setActiveCategory(ID_TODOS);
    setSubcategoriaAtiva('todas');
    setBusca('');
  }, []);

  const selecionarSubcategoria = useCallback((subcategoriaId: string) => {
    setSubcategoriaAtiva(subcategoriaId);
  }, []);

  useEffect(() => {
    const temporizador = setTimeout(() => setBuscaDebounced(busca), 300);
    return () => clearTimeout(temporizador);
  }, [busca]);

  useEffect(() => {
    setPage(1);
  }, [activeCategory, subcategoriaAtiva, busca]);

  const {
    data: paginaMercado,
    isLoading: carregandoItens,
    isFetching: buscandoItens,
    isError: erroItens,
    error: erroConsulta,
    refetch: recarregarItens,
    isPlaceholderData,
  } = useQuery({
    queryKey: chaveConsultaMercado(page),
    queryFn: () => carregarPaginaMercado(page),
    placeholderData: keepPreviousData,
    staleTime: 5 * 60 * 1000,
  });

  const itens = paginaMercado?.itens ?? [];
  const totalItens = paginaMercado?.total ?? 0;
  const totalPaginas = Math.ceil(totalItens / pageSize);

  useEffect(() => {
    if (isPlaceholderData || carregandoItens || buscandoItens || !paginaMercado || page >= totalPaginas) return;
    const proximaPagina = page + 1;
    void queryClient.prefetchQuery({
      queryKey: chaveConsultaMercado(proximaPagina),
      queryFn: () => carregarPaginaMercado(proximaPagina),
      staleTime: 5 * 60 * 1000,
    });
  }, [isPlaceholderData, carregandoItens, buscandoItens, paginaMercado, page, totalPaginas, queryClient, chaveConsultaMercado, carregarPaginaMercado]);

  useEffect(() => {
    if (!isPlaceholderData && !carregandoItens && totalPaginas > 0 && page > totalPaginas) {
      setPage(totalPaginas);
    }
  }, [isPlaceholderData, carregandoItens, totalPaginas, page]);

  // As tabs exibidas dependem da seção selecionada no mercado
  const tabsConfig = useMemo(() => [TAB_TODOS_POR_SECAO[secaoMercado], ...TABS_POR_SECAO[secaoMercado]], [secaoMercado]);

  const categoriaAtivaInfo = tabsConfig.find((t) => t.id === activeCategory);
  const subcategoriasAtuais = buscaAtiva || activeCategory === ID_TODOS
    ? []
    : SUBCATEGORIAS_POR_CATEGORIA[activeCategory] || [];
  const mostrarSubcategorias = !buscaAtiva && activeCategory !== ID_TODOS;
  // No escopo de seção (aba Todos ou busca ativa) o rótulo é o nome da seção.
  const rotuloEscopo = escopoDeSecao
    ? ROTULO_CURTO_POR_SECAO[secaoMercado]
    : categoriaAtivaInfo?.label;

  // Modo de estilo e estética ('default' | 'epico' | 'arcano')
  const themeMode = useMemo(
    () => derivarThemeMode(secaoMercado, activeCategory),
    [secaoMercado, activeCategory]
  );

  const paginaAnterior = useCallback(() => setPage((current) => Math.max(1, current - 1)), []);
  const proximaPagina = useCallback(
    () => setPage((current) => Math.min(totalPaginas, current + 1)),
    [totalPaginas]
  );

  // Descarta o cache do catálogo após qualquer escrita do Administrador
  const invalidarCatalogo = useCallback(
    () => queryClient.invalidateQueries({ queryKey: ['mercado'] }),
    [queryClient]
  );

  return {
    secaoMercado,
    activeCategory,
    subcategoriaAtiva,
    busca,
    page,
    pageSize,
    itens,
    totalItens,
    totalPaginas,
    carregandoItens,
    buscandoItens,
    erroItens,
    erroConsulta,
    isPlaceholderData,
    recarregarItens,
    tabsConfig,
    categoriaAtivaInfo,
    subcategoriasAtuais,
    buscaAtiva,
    mostrarSubcategorias,
    rotuloEscopo,
    themeMode,
    selecionarCategoria,
    selecionarSubcategoria,
    trocarSecao,
    setBusca,
    paginaAnterior,
    proximaPagina,
    invalidarCatalogo,
  };
}
