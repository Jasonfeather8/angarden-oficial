import React, { useEffect, useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { Check, Search, User, UserPlus, X } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/Skeleton';
import { ToolbarButton } from '@/components/ui/ToolbarButton';
import { carregarBuscaDeJogadores, chaveBuscaDeJogadores, TERMO_MINIMO_BUSCA_JOGADOR } from '@/services/amigoQuery';
import { normalizarBusca } from '@/utils/normalizarBusca';
import type { EstadoAmigos } from './useAmigos';

interface BuscaDeJogadoresProps {
  estado: EstadoAmigos;
}

export const BuscaDeJogadores: React.FC<BuscaDeJogadoresProps> = ({ estado }) => {
  const [busca, setBusca] = useState('');
  const [termo, setTermo] = useState('');

  useEffect(() => {
    const temporizador = window.setTimeout(() => setTermo(normalizarBusca(busca)), 300);
    return () => window.clearTimeout(temporizador);
  }, [busca]);

  const habilitada = termo.length >= TERMO_MINIMO_BUSCA_JOGADOR;
  const consulta = useQuery({
    queryKey: chaveBuscaDeJogadores(termo),
    queryFn: () => carregarBuscaDeJogadores(termo),
    enabled: habilitada,
    placeholderData: keepPreviousData,
  });

  return (
    <section aria-labelledby="titulo-buscar-amigos" className="space-y-3">
      <h3 id="titulo-buscar-amigos" className="font-cinzel text-xs font-bold uppercase tracking-[0.18em] text-[#d1a85a]">
        Buscar jogadores
      </h3>
      <div className="relative">
        <div className="flex h-10 items-center rounded-xs border border-[#5a4225] bg-[#0e0a07] px-3 shadow-[inset_0_1px_4px_rgba(0,0,0,0.9)] transition-colors focus-within:border-[#c5a059]">
          <Search size={15} className="mr-2.5 shrink-0 text-[#8c6b41]" aria-hidden="true" />
          <label className="sr-only" htmlFor="buscar-jogadores-amigos">Buscar jogadores pelo nome ou pelo cliente</label>
          <input
            id="buscar-jogadores-amigos"
            type="search"
            value={busca}
            maxLength={80}
            onChange={(event) => setBusca(event.target.value)}
            placeholder="Nome do jogador ou cliente…"
            className="w-full bg-transparent font-cinzel text-xs tracking-wide text-[#f2dfa8] placeholder-[#8c6b41] outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#d1a85a]"
          />
          {busca && (
            <button
              type="button"
              onClick={() => setBusca('')}
              aria-label="Limpar busca"
              className="rounded-xs p-1 text-[#8c6b41] transition-colors hover:text-[#f2dfa8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a]"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {!habilitada ? (
        <p className="font-serif text-sm text-[#8f795e]">Digite ao menos 3 letras do nome do jogador ou do cliente</p>
      ) : consulta.isError ? (
        <ErrorState description={consulta.error instanceof Error ? consulta.error.message : String(consulta.error)} onRetry={() => void consulta.refetch()} />
      ) : consulta.isFetching ? (
        <LoadingState variant="text" label="Buscando jogadores…" />
      ) : (consulta.data?.length ?? 0) === 0 ? (
        <EmptyState title="Nenhum jogador encontrado" variant="plano" icon={<User className="h-7 w-7" />} />
      ) : (
        <ul className="space-y-2" aria-label="Resultados da busca de jogadores">
          {consulta.data?.map((jogador) => (
            <li key={jogador.userId} className="flex flex-wrap items-center justify-between gap-3 rounded-xs border border-[#3a2c1d] bg-[#120d09]/80 p-2.5">
              <div className="flex min-w-0 items-center gap-3">
                {jogador.avatarUrl ? (
                  <img src={jogador.avatarUrl} alt={`Retrato de ${jogador.nome}`} className="h-10 w-10 shrink-0 rounded-xs border border-[#5a4225] object-cover" />
                ) : (
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xs border border-[#5a4225] bg-[#1f150e] text-[#8c6b41]" aria-hidden="true">
                    <User size={17} />
                  </span>
                )}
                <span className="min-w-0">
                  <span className="block truncate font-cinzel text-sm font-bold text-[#f2dfa8]">{jogador.nome}</span>
                  <span className="mt-0.5 block truncate font-serif text-xs text-[#8c6b41]">{jogador.cliente}</span>
                </span>
              </div>
              <div className="ml-auto">
                {jogador.jaAmigo ? (
                  <span className="inline-flex items-center gap-1 rounded-xs border border-[#5a4225] bg-[#3a2818] px-2 py-1 font-cinzel text-[9px] uppercase text-[#d1a85a]"><Check size={12} aria-hidden="true" /> Amigo</span>
                ) : jogador.pedidoPendente ? (
                  <span className="rounded-xs border border-[#3a2c1d] bg-[#1b120b] px-2 py-1 font-cinzel text-[9px] uppercase text-[#a88d61]">Pedido enviado</span>
                ) : (
                  <ToolbarButton
                    icon={<UserPlus size={14} />}
                    variant="primary"
                    disabled={estado.acaoEmAndamento !== null}
                    onClick={() => void estado.enviarPedido(jogador.userId)}
                  >
                    Adicionar
                  </ToolbarButton>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
};

export default BuscaDeJogadores;
