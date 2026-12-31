import React from 'react';
import { Check, User, UserPlus, X } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/Skeleton';
import { ToolbarButton } from '@/components/ui/ToolbarButton';
import type { PedidoDeAmizade } from '@/types/social';
import type { EstadoAmigos } from './useAmigos';

interface ListaDePedidosProps {
  estado: EstadoAmigos;
}

function RetratoPedido({ pedido }: { pedido: PedidoDeAmizade }) {
  return pedido.avatarUrl ? (
    <img src={pedido.avatarUrl} alt={`Retrato de ${pedido.nome}`} className="h-10 w-10 shrink-0 rounded-xs border border-[#5a4225] object-cover" />
  ) : (
    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xs border border-[#5a4225] bg-[#1f150e] text-[#8c6b41]" aria-hidden="true">
      <User size={17} />
    </span>
  );
}

export const ListaDePedidos: React.FC<ListaDePedidosProps> = ({ estado }) => {
  const pedidos = [...estado.pedidosRecebidos, ...estado.pedidosEnviados];
  if (estado.pedidos.isLoading) return <LoadingState variant="cards" label="Carregando pedidos de amizade…" />;
  if (estado.pedidos.error) return <ErrorState description={estado.pedidos.error} onRetry={estado.pedidos.reload} />;

  return pedidos.length === 0 ? (
    <EmptyState title="Nenhum pedido de amizade por aqui" variant="plano" icon={<UserPlus className="h-7 w-7" />} />
  ) : (
    <div className="space-y-3">
      <h3 id="titulo-pedidos-amizade" className="font-cinzel text-xs font-bold uppercase tracking-[0.18em] text-[#d1a85a]">
        Pedidos de amizade ({estado.pedidosRecebidos.length} recebidos)
      </h3>
      <ul className="space-y-2">
        {pedidos.map((pedido) => {
          const respondendo = estado.acaoEmAndamento === `responder:${pedido.id}`;
          const cancelando = estado.acaoEmAndamento === `desfazer:${pedido.userId}`;
          return (
            <li key={pedido.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xs border border-[#3a2c1d] bg-[#120d09]/80 p-2.5">
              <div className="flex min-w-0 items-center gap-3">
                <RetratoPedido pedido={pedido} />
                <div className="min-w-0">
                  <p className="truncate font-cinzel text-sm font-bold text-[#f2dfa8]">{pedido.nome}</p>
                  <p className="mt-0.5 truncate font-serif text-xs text-[#8c6b41]">{pedido.cliente}</p>
                </div>
              </div>
              {pedido.direcao === 'recebido' ? (
                <div className="ml-auto flex flex-wrap gap-2">
                  <ToolbarButton icon={<Check size={14} />} variant="primary" disabled={estado.acaoEmAndamento !== null} onClick={() => void estado.responder(pedido.id, true)}>
                    Aceitar
                  </ToolbarButton>
                  <ToolbarButton icon={<X size={14} />} disabled={estado.acaoEmAndamento !== null} onClick={() => void estado.responder(pedido.id, false)}>
                    Recusar
                  </ToolbarButton>
                </div>
              ) : (
                <div className="ml-auto flex flex-wrap items-center gap-2">
                  <span className="rounded-xs border border-[#3a2c1d] bg-[#1b120b] px-2 py-1 font-cinzel text-[9px] uppercase text-[#a88d61]">Aguardando resposta</span>
                  <ToolbarButton icon={<X size={14} />} disabled={estado.acaoEmAndamento !== null} onClick={() => void estado.desfazer(pedido.userId)}>
                    {cancelando ? 'Cancelando…' : 'Cancelar pedido'}
                  </ToolbarButton>
                </div>
              )}
              {respondendo && <span className="sr-only" role="status">Atualizando pedido…</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
};

export default ListaDePedidos;
