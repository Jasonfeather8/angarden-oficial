import React from 'react';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/Skeleton';
import { ToolbarButton } from '@/components/ui/ToolbarButton';
import type { PropostaDeTroca } from '@/types/social';
import { CartaoDeProposta } from './CartaoDeProposta';
import type { useTrocas } from './useTrocas';

type EstadoTrocas = ReturnType<typeof useTrocas>;

interface PainelDeNegociacoesProps {
  trocas: EstadoTrocas;
  onNovaProposta: () => void;
}

export const PainelDeNegociacoes: React.FC<PainelDeNegociacoesProps> = ({ trocas, onNovaProposta }) => {
  if (trocas.propostas.isLoading) return <LoadingState label="Carregando negociações…" variant="cards" />;
  if (trocas.propostas.error) return <ErrorState description={trocas.propostas.error} onRetry={trocas.propostas.reload} />;
  const propostas = trocas.propostas.data ?? [];
  if (propostas.length === 0) return <EmptyState title="Nenhuma negociação por aqui" description="Acesse a aba Nova proposta para iniciar uma venda, troca ou doação." action={<ToolbarButton variant="primary" onClick={onNovaProposta}>Nova proposta</ToolbarButton>} />;

  const grupos: { titulo: string; propostas: PropostaDeTroca[] }[] = [
    { titulo: 'Recebidas', propostas: propostas.filter((item) => item.status === 'pendente' && item.direcao === 'recebida') },
    { titulo: 'Enviadas', propostas: propostas.filter((item) => item.status === 'pendente' && item.direcao === 'enviada') },
    { titulo: 'Histórico', propostas: propostas.filter((item) => item.status !== 'pendente') },
  ];
  return (
    <div className="space-y-5">
      {grupos.map((grupo) => grupo.propostas.length > 0 && (
        <section key={grupo.titulo} className="space-y-3">
          <h3 className="border-b border-[#3a2c1d] pb-2 font-cinzel text-xs font-bold uppercase tracking-[0.14em] text-[#d1a85a]">{grupo.titulo} <span className="text-[#8c6b41]">({grupo.propostas.length})</span></h3>
          <div className="grid gap-3 lg:grid-cols-2">
            {grupo.propostas.map((proposta) => <CartaoDeProposta key={proposta.id} proposta={proposta} acaoEmAndamento={trocas.acaoEmAndamento} onResponder={(id, aceitar) => { void trocas.responder(id, aceitar); }} onCancelar={(id) => { void trocas.cancelar(id); }} />)}
          </div>
        </section>
      ))}
    </div>
  );
};

export default PainelDeNegociacoes;
