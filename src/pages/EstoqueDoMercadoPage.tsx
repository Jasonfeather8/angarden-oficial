import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { keepPreviousData, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  AlertCircle,
  Boxes,
  Gem,
  PackageSearch,
  RefreshCw,
  RotateCcw,
  Search,
  Store,
} from 'lucide-react';
import { PageShell } from '../components/PageShell';
import { PainelSecao } from '../components/ui/PainelSecao';
import { PlacaMetrica } from '../components/ui/PlacaMetrica';
import { ToolbarButton } from '../components/ui/ToolbarButton';
import { EmptyState } from '../components/ui/EmptyState';
import { ErrorState } from '../components/ui/ErrorState';
import { LoadingState } from '../components/ui/Skeleton';
import { useAuthorization } from '../hooks/useAuthorization';
import { useAsyncData } from '../hooks/useAsyncData';
import { tenantService } from '../services/tenantService';
import { definirEstoqueDoMercado, type EstoqueDoMercadoItem } from '../services/mercadoService';
import {
  TAMANHO_PAGINA_ESTOQUE,
  carregarPaginaEstoque,
  chavePaginaEstoque,
} from '../services/mercadoQuery';
import { TABS_POR_SECAO } from '../components/mercado/catalogoMercado';
import { ROUTES } from '../routes/paths';
import type { CategoriaMercado, Tenant } from '../types';

/** Rótulo curto de cada categoria do Mercado, colhido das abas do catálogo. */
const ROTULOS_CATEGORIA: Record<string, string> = Object.values(TABS_POR_SECAO)
  .flat()
  .reduce<Record<string, string>>((rotulos, aba) => {
    rotulos[aba.id] = aba.label;
    return rotulos;
  }, {});

const CATEGORIAS_FILTRO: { id: CategoriaMercado; label: string }[] = Object.entries(ROTULOS_CATEGORIA)
  .map(([id, label]) => ({ id: id as CategoriaMercado, label }))
  .sort((a, b) => a.label.localeCompare(b.label));

const estiloDoCampo =
  'w-full bg-[#120d09] border border-[#3d2a1c] focus:border-[#c5a059] rounded-xs px-2.5 py-2 text-xs text-[#e6ddc5] placeholder:text-stone-600 outline-none transition-colors';

interface LinhaDeEstoqueProps {
  item: EstoqueDoMercadoItem;
  emAjuste: boolean;
  onDefinir: (itemId: string, quantidade: number) => void;
  onRepor: (itemId: string) => void;
}

/** Uma mercadoria na prateleira do cliente, com o ajuste manual da quantidade. */
const LinhaDeEstoque: React.FC<LinhaDeEstoqueProps> = ({ item, emAjuste, onDefinir, onRepor }) => {
  const [valor, setValor] = useState(String(item.quantidade));

  useEffect(() => {
    setValor(String(item.quantidade));
  }, [item.quantidade, item.itemId]);

  const esgotado = item.quantidade <= 0;
  const quantidadeDigitada = Number(valor);
  const valorValido = Number.isInteger(quantidadeDigitada) && quantidadeDigitada >= 0;

  return (
    <li className="grid grid-cols-1 gap-3 border border-[#3a2c1d] bg-[#0c0806]/80 p-3 sm:grid-cols-12 sm:items-center">
      <div className="min-w-0 sm:col-span-5">
        <p className="truncate font-cinzel text-sm font-bold text-[#f0e2c0]">{item.nome}</p>
        <p className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 font-serif text-[11px] text-[#8c6b41]">
          <span>{ROTULOS_CATEGORIA[item.categoria] ?? item.categoria}</span>
          {item.isEpico && <span className="text-[#d4af37]">Arsenal Épico</span>}
          <span>Reposição a cada {item.reposicaoDias} dia{item.reposicaoDias === 1 ? '' : 's'}</span>
        </p>
        {item.isUnico && (
          <p className="mt-1 inline-flex items-center gap-1.5 rounded-xs border border-[#7c5a1f] bg-[#241a08] px-2 py-0.5 font-cinzel text-[9px] uppercase tracking-wider text-[#f0c96b]">
            <Gem className="h-3 w-3" aria-hidden="true" />
            Peça única
            {item.compradoPorNome ? ` — com ${item.compradoPorNome}` : ''}
          </p>
        )}
      </div>

      <div className="flex items-center gap-2 sm:col-span-3 sm:justify-center">
        <span
          className={
            esgotado
              ? 'rounded-xs border border-[#7f3d2d] bg-[#1c0f0b] px-2 py-1 font-cinzel text-[10px] uppercase tracking-wider text-[#f0b09b]'
              : 'rounded-xs border border-[#5a4225] bg-[#1b120b] px-2 py-1 font-mono text-sm font-bold text-[#f2dfa8]'
          }
        >
          {esgotado ? 'Esgotado' : `${item.quantidade} un.`}
        </span>
        <span className="font-serif text-[11px] text-[#8c6b41]">
          de {item.estoqueInicial} {item.isUnico ? 'no cliente' : 'por ciclo'}
        </span>
      </div>

      <div className="flex items-end gap-2 sm:col-span-4 sm:justify-end">
        <label className="w-24">
          <span className="mb-1 block font-cinzel text-[9px] uppercase tracking-wider text-[#a88d61]">
            Quantidade
          </span>
          <input
            type="number"
            min={0}
            max={item.estoqueInicial}
            step={1}
            value={valor}
            onChange={(evento) => setValor(evento.target.value)}
            className={`${estiloDoCampo} font-mono`}
          />
        </label>
        <ToolbarButton
          variant="primary"
          disabled={emAjuste || !valorValido || quantidadeDigitada === item.quantidade}
          onClick={() => onDefinir(item.itemId, quantidadeDigitada)}
        >
          {emAjuste ? 'Salvando…' : 'Definir'}
        </ToolbarButton>
        <ToolbarButton
          icon={<RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />}
          disabled={emAjuste}
          onClick={() => onRepor(item.itemId)}
        >
          Repor
        </ToolbarButton>
      </div>
    </li>
  );
};

/**
 * Estoque do Mercado por cliente: o Mestre ajusta a prateleira do próprio cliente e
 * o Administrador escolhe qualquer cliente. A quantidade vigente já chega com a
 * reposição de 3 dias aplicada, e todo ajuste passa pela RPC que valida o papel.
 */
export const EstoqueDoMercadoPage: React.FC = () => {
  const { isAdmin, tenantId: tenantDoUsuario } = useAuthorization();
  const queryClient = useQueryClient();
  const navigate = useNavigate();

  const [tenantEscolhido, setTenantEscolhido] = useState<string | null>(null);
  const [categoria, setCategoria] = useState<CategoriaMercado | ''>('');
  const [busca, setBusca] = useState('');
  const [buscaDebounced, setBuscaDebounced] = useState('');
  const [page, setPage] = useState(1);
  const [itemEmAjuste, setItemEmAjuste] = useState<string | null>(null);
  const [erroAjuste, setErroAjuste] = useState<string | null>(null);

  const { data: tenants, isLoading: carregandoTenants } = useAsyncData<Tenant[]>(
    async () => (isAdmin ? tenantService.listTenants() : []),
    [isAdmin],
    { cacheKey: isAdmin ? 'admin-clientes' : 'mercado-estoque-sem-clientes' }
  );

  // O Administrador escolhe o cliente; sem escolha, cai no próprio cliente ou no primeiro.
  useEffect(() => {
    if (!isAdmin || tenantEscolhido || !tenants || tenants.length === 0) return;
    const proprio = tenantDoUsuario && tenants.some((tenant) => tenant.id === tenantDoUsuario);
    setTenantEscolhido(proprio ? tenantDoUsuario : tenants[0].id);
  }, [isAdmin, tenantEscolhido, tenants, tenantDoUsuario]);

  const tenantEfetivo = isAdmin ? tenantEscolhido : tenantDoUsuario;

  useEffect(() => {
    const temporizador = setTimeout(() => setBuscaDebounced(busca), 300);
    return () => clearTimeout(temporizador);
  }, [busca]);

  useEffect(() => {
    setPage(1);
  }, [categoria, buscaDebounced, tenantEfetivo]);

  const parametros = useMemo(
    () => ({
      tenantId: tenantEfetivo,
      categoria: categoria || null,
      busca: buscaDebounced,
      page,
    }),
    [tenantEfetivo, categoria, buscaDebounced, page]
  );

  const { data, isLoading, isFetching, isError, error, refetch, isPlaceholderData } = useQuery({
    queryKey: chavePaginaEstoque(parametros),
    queryFn: () => carregarPaginaEstoque(parametros),
    placeholderData: keepPreviousData,
    enabled: Boolean(tenantEfetivo),
    staleTime: 30 * 1000,
  });

  const itens = data?.itens ?? [];
  const total = data?.total ?? 0;
  const totalPaginas = Math.max(1, Math.ceil(total / TAMANHO_PAGINA_ESTOQUE));
  const unidadesNaPagina = itens.reduce((soma, item) => soma + item.quantidade, 0);
  const esgotadosNaPagina = itens.filter((item) => item.quantidade <= 0).length;
  const unicosNaPagina = itens.filter((item) => item.isUnico).length;

  const ajustarEstoque = useCallback(
    async (itemId: string, quantidade: number | null) => {
      setItemEmAjuste(itemId);
      setErroAjuste(null);
      try {
        await definirEstoqueDoMercado({ itemId, quantidade, tenantId: tenantEfetivo });
        // O catálogo do jogador lê o mesmo estoque: a vitrine precisa ser relida.
        await queryClient.invalidateQueries({ queryKey: ['mercado'] });
      } catch (falha) {
        setErroAjuste(
          falha instanceof Error ? falha.message : 'Não foi possível ajustar o estoque desta mercadoria.'
        );
      } finally {
        setItemEmAjuste(null);
      }
    },
    [queryClient, tenantEfetivo]
  );

  const definirQuantidade = useCallback(
    (itemId: string, quantidade: number) => {
      void ajustarEstoque(itemId, quantidade);
    },
    [ajustarEstoque]
  );

  const reporQuantidade = useCallback(
    (itemId: string) => {
      void ajustarEstoque(itemId, null);
    },
    [ajustarEstoque]
  );

  const semCliente = isAdmin && !tenantEfetivo && !carregandoTenants;

  return (
    <PageShell
      id="page-mercado-estoque"
      variant="padrao"
      title={
        <h2 className="flex min-w-0 items-center gap-2 sm:gap-2.5">
          <Boxes className="h-5 w-5 shrink-0 text-[#c5a059] sm:h-6 sm:w-6" aria-hidden="true" />
          <span className="truncate">Estoque do Mercado</span>
        </h2>
      }
      subtitle="A prateleira de cada cliente, com reposição automática a cada 3 dias"
      headerRight={
        <ToolbarButton
          icon={<Store className="h-3.5 w-3.5" aria-hidden="true" />}
          onClick={() => navigate(ROUTES.mercado)}
        >
          Ir ao Mercado
        </ToolbarButton>
      }
    >
      <div className="space-y-4 pb-6 pt-1 sm:pt-2">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <PlacaMetrica
            icon={<PackageSearch className="h-4 w-4" aria-hidden="true" />}
            valor={total}
            rotulo="Mercadorias"
            hint="No filtro atual"
          />
          <PlacaMetrica
            icon={<Boxes className="h-4 w-4" aria-hidden="true" />}
            valor={unidadesNaPagina}
            rotulo="Unidades nesta página"
            hint={`Página ${page} de ${totalPaginas}`}
          />
          <PlacaMetrica
            icon={<AlertCircle className="h-4 w-4" aria-hidden="true" />}
            valor={esgotadosNaPagina}
            rotulo="Esgotadas nesta página"
            hint="Precisam de reposição"
          />
          <PlacaMetrica
            icon={<Gem className="h-4 w-4" aria-hidden="true" />}
            valor={unicosNaPagina}
            rotulo="Peças únicas"
            hint="Sem reposição automática"
          />
        </div>

        <PainelSecao
          id="painel-estoque-mercado"
          icon={<Boxes className="h-4 w-4" aria-hidden="true" />}
          title="Prateleira do cliente"
          hint={isAdmin ? 'O Administrador ajusta qualquer cliente' : 'Você ajusta o estoque do seu cliente'}
          extra={
            <ToolbarButton
              icon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
              disabled={isFetching}
              onClick={() => { void refetch(); }}
            >
              Atualizar
            </ToolbarButton>
          }
        >
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              {isAdmin && (
                <label>
                  <span className="mb-1 block font-cinzel text-[10px] uppercase tracking-wider text-[#a88d61]">
                    Cliente
                  </span>
                  <select
                    value={tenantEfetivo ?? ''}
                    onChange={(evento) => setTenantEscolhido(evento.target.value)}
                    className={estiloDoCampo}
                    disabled={carregandoTenants}
                  >
                    <option value="" disabled>
                      {carregandoTenants ? 'Carregando clientes…' : 'Escolha o cliente'}
                    </option>
                    {(tenants ?? []).map((tenant) => (
                      <option key={tenant.id} value={tenant.id}>
                        {tenant.nome}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label>
                <span className="mb-1 block font-cinzel text-[10px] uppercase tracking-wider text-[#a88d61]">
                  Categoria
                </span>
                <select
                  value={categoria}
                  onChange={(evento) => setCategoria(evento.target.value as CategoriaMercado | '')}
                  className={estiloDoCampo}
                >
                  <option value="">Todas as categorias</option>
                  {CATEGORIAS_FILTRO.map((opcao) => (
                    <option key={opcao.id} value={opcao.id}>
                      {opcao.label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span className="mb-1 block font-cinzel text-[10px] uppercase tracking-wider text-[#a88d61]">
                  Buscar mercadoria
                </span>
                <span className="relative block">
                  <Search
                    className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8c6b41]"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    value={busca}
                    onChange={(evento) => setBusca(evento.target.value)}
                    placeholder="Nome da mercadoria (3 letras ou mais)"
                    className={`${estiloDoCampo} pl-8`}
                  />
                </span>
              </label>
            </div>

            {erroAjuste && (
              <p
                role="alert"
                className="flex items-start gap-2 rounded-xs border border-[#7f3d2d] bg-[#1c0f0b]/90 px-3 py-2 font-serif text-xs text-[#f0b09b]"
              >
                <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                {erroAjuste}
              </p>
            )}

            {semCliente ? (
              <EmptyState
                variant="plano"
                icon={<Store className="h-8 w-8" aria-hidden="true" />}
                title="Nenhum cliente cadastrado"
                description="Aprove uma solicitação de conta para que exista um cliente cujo estoque possa ser gerido."
              />
            ) : isLoading ? (
              <LoadingState variant="table" label="Consultando o estoque do cliente…" />
            ) : isError ? (
              <ErrorState
                title="Falha ao carregar o estoque"
                description={error instanceof Error ? error.message : 'Não foi possível carregar o estoque do Mercado.'}
                onRetry={() => { void refetch(); }}
              />
            ) : total === 0 ? (
              <EmptyState
                variant="plano"
                title="Nenhuma mercadoria encontrada"
                description="Ajuste a busca ou escolha outra categoria. O estoque nasce do catálogo do Mercado."
              />
            ) : (
              <>
                <ul className="space-y-2">
                  {itens.map((item) => (
                    <LinhaDeEstoque
                      key={item.itemId}
                      item={item}
                      emAjuste={itemEmAjuste === item.itemId}
                      onDefinir={definirQuantidade}
                      onRepor={reporQuantidade}
                    />
                  ))}
                </ul>

                <div className="flex flex-col items-center justify-between gap-3 px-1 sm:flex-row">
                  <span className="font-serif text-xs text-[#a88d61]">
                    Exibindo {(page - 1) * TAMANHO_PAGINA_ESTOQUE + 1}–
                    {Math.min(page * TAMANHO_PAGINA_ESTOQUE, total)} de {total} mercadorias
                  </span>
                  <div className="flex items-center gap-2">
                    <ToolbarButton
                      disabled={page <= 1 || isPlaceholderData}
                      onClick={() => setPage((atual) => Math.max(1, atual - 1))}
                    >
                      Anterior
                    </ToolbarButton>
                    <span className="whitespace-nowrap font-cinzel text-[10px] text-[#dcd1ba]">
                      Página {page} de {totalPaginas}
                    </span>
                    <ToolbarButton
                      disabled={page >= totalPaginas || isPlaceholderData}
                      onClick={() => setPage((atual) => Math.min(totalPaginas, atual + 1))}
                    >
                      Próxima
                    </ToolbarButton>
                  </div>
                </div>
              </>
            )}
          </div>
        </PainelSecao>
      </div>
    </PageShell>
  );
};

export default EstoqueDoMercadoPage;
