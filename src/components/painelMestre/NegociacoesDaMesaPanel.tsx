import React from 'react';
import { Handshake } from 'lucide-react';
import { clsx } from 'clsx';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { Skeleton } from '@/components/ui/Skeleton';
import { formatarExpiracao, formatarMoedas, rotuloDoStatus, rotuloDoTipo } from '@/components/trocas/formatters';
import type { PropostaDaMesa } from '@/types/social';
import { InterruptorPermissao } from './InterruptorPermissao';
import { TituloDeSecao } from './TituloDeSecao';

interface NegociacoesDaMesaPanelProps {
  permiteTrocas: boolean;
  salvandoTrocas: boolean;
  /** O cliente ainda está sendo lido: o interruptor não deve responder ainda. */
  carregandoCliente: boolean;
  onAlternarTrocas: (habilitado: boolean) => void;
  isLoading: boolean;
  loadError: string;
  pendentes: number;
  propostas: PropostaDaMesa[];
  onRetry: () => void;
}

function nomeDoPersonagem(personagem: string, jogador: string): string {
  return `${personagem}${jogador ? ` (${jogador})` : ''}`;
}

function itensComoTexto(itens: PropostaDaMesa['itensOferecidos']): string {
  return itens.length ? itens.map((item) => `${item.nome} · x${item.quantidade}`).join(', ') : 'nada';
}

/** Legenda de pendentes do cabeçalho da seção. */
function resumoPendentes(isLoading: boolean, pendentes: number): string {
  if (isLoading) return 'Consultando as propostas…';
  if (pendentes === 0) return 'Nenhuma pendente';
  return pendentes === 1 ? '1 pendente' : `${pendentes} pendentes`;
}

export const NegociacoesDaMesaPanel: React.FC<NegociacoesDaMesaPanelProps> = ({
  permiteTrocas,
  salvandoTrocas,
  carregandoCliente,
  onAlternarTrocas,
  isLoading,
  loadError,
  pendentes,
  propostas,
  onRetry,
}) => (
  <section aria-label="Negociações da mesa" className="space-y-3">
    <TituloDeSecao extra={<span className="font-serif text-xs text-[#8f795e]">{resumoPendentes(isLoading, pendentes)}</span>}>
      Negociações da mesa
    </TituloDeSecao>

    <InterruptorPermissao
      rotulo="Negociações entre aventureiros"
      hint="Quando bloqueadas, nenhum aventureiro deste cliente pode criar ou aceitar propostas."
      icon={<Handshake className="h-4 w-4" />}
      ativo={permiteTrocas}
      disabled={salvandoTrocas || carregandoCliente}
      onToggle={onAlternarTrocas}
    />

    {isLoading ? (
      <div role="status" aria-live="polite" className="space-y-2">
        <Skeleton className="h-[92px] w-full" />
        <Skeleton className="h-[92px] w-full" />
      </div>
    ) : loadError && propostas.length === 0 ? (
      <ErrorState
        title="Não foi possível carregar as negociações"
        description={loadError}
        onRetry={onRetry}
      />
    ) : propostas.length === 0 ? (
      <EmptyState
        variant="plano"
        icon={<Handshake className="h-8 w-8" aria-hidden="true" />}
        title="Nenhuma negociação registrada"
        description="As propostas de troca, venda e doação entre os aventureiros desta mesa aparecem aqui."
      />
    ) : (
      <ul className="space-y-2">
        {propostas.map((proposta) => {
          const statusClasse = clsx(
            'rounded-xs border px-2 py-1 font-cinzel text-[9px] font-bold uppercase tracking-wider',
            proposta.status === 'pendente' && 'border-[#8c6b41] text-[#f2dfa8]',
            proposta.status === 'aceita' && 'border-[#54744a] text-[#b8d3a7]',
            proposta.status !== 'pendente' && proposta.status !== 'aceita' && 'border-[#5a4225] text-[#a88d61]'
          );
          const recebe = proposta.itensPedidos.length
            ? itensComoTexto(proposta.itensPedidos)
            : proposta.moedas > 0 ? formatarMoedas(proposta.moedas) : 'nada';
          return (
            <li key={proposta.id} className="rounded-xs border border-[#332619] bg-[#120d09]/80 p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-xs border border-[#5a4225] bg-[#1b120b] px-2 py-1 font-cinzel text-[9px] font-bold uppercase tracking-wider text-[#d1a85a]">{rotuloDoTipo(proposta.tipo)}</span>
                  <span className={statusClasse}>{rotuloDoStatus(proposta.status)}</span>
                </div>
                <span className="font-serif text-[10px] text-[#8c6b41]">{formatarExpiracao(proposta.expiraEm)}</span>
              </div>
              <p className="mt-3 font-cinzel text-xs text-[#e6ddc5]">
                {nomeDoPersonagem(proposta.remetentePersonagem, proposta.remetenteJogador)} → {nomeDoPersonagem(proposta.destinatarioPersonagem, proposta.destinatarioJogador)}
              </p>
              <dl className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className="font-cinzel text-[9px] font-bold uppercase tracking-wider text-[#8c6b41]">Entrega</dt>
                  <dd className="mt-1 font-serif text-xs text-[#e6ddc5]">{itensComoTexto(proposta.itensOferecidos)}</dd>
                </div>
                <div>
                  <dt className="font-cinzel text-[9px] font-bold uppercase tracking-wider text-[#8c6b41]">Recebe</dt>
                  <dd className="mt-1 font-serif text-xs text-[#e6ddc5]">{recebe}</dd>
                </div>
              </dl>
            </li>
          );
        })}
      </ul>
    )}
  </section>
);

export default NegociacoesDaMesaPanel;
