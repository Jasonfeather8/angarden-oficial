import React, { useState } from 'react';
import { Coins, Package } from 'lucide-react';
import { GothicButton } from '@/components/GothicButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/Skeleton';
import { ToolbarButton } from '@/components/ui/ToolbarButton';
import type { useTrocas } from './useTrocas';
import { formatarMoedas } from './formatters';

type EstadoTrocas = ReturnType<typeof useTrocas>;

interface PainelDeVendaAoMercadoProps {
  trocas: EstadoTrocas;
}

export const PainelDeVendaAoMercado: React.FC<PainelDeVendaAoMercadoProps> = ({ trocas }) => {
  const [quantidades, setQuantidades] = useState<Record<string, number>>({});
  const [confirmandoId, setConfirmandoId] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const itens = trocas.meusItens.data ?? [];

  if (trocas.meusItens.isLoading) return <LoadingState label="Carregando inventário…" variant="cards" />;
  if (trocas.meusItens.error) return <ErrorState description={trocas.meusItens.error} onRetry={trocas.meusItens.reload} />;
  if (itens.length === 0) return <EmptyState title="Nenhum item disponível para venda" description="Os itens disponíveis no inventário aparecerão aqui." />;

  const vender = async (itemId: string) => {
    const item = itens.find((registro) => registro.itemId === itemId);
    if (!item) return;
    const quantidade = quantidades[itemId] ?? 1;
    setStatus(null);
    if (confirmandoId !== itemId) {
      setConfirmandoId(itemId);
      return;
    }
    const sucesso = await trocas.vender(itemId, quantidade);
    if (sucesso) {
      setStatus(`Venda concluída. Você recebeu ${formatarMoedas(item.preco * quantidade * 0.5)}.`);
      setConfirmandoId(null);
      setQuantidades((atuais) => ({ ...atuais, [itemId]: 1 }));
    }
  };

  return (
    <div className="space-y-3">
      <p className="font-serif text-xs text-[#a88d61]">A venda ao mercado é imediata e paga metade do valor de catálogo.</p>
      {status && <p role="status" className="rounded-xs border border-[#54744a] bg-[#121a0f] p-2 font-serif text-xs text-[#b8d3a7]">{status}</p>}
      <div className="space-y-2">
        {itens.map((item) => {
          const quantidade = quantidades[item.itemId] ?? 1;
          const confirmando = confirmandoId === item.itemId;
          return (
            <article key={item.itemId} className="flex flex-wrap items-center gap-3 rounded-xs border border-[#3a2c1d] bg-[#120d09]/80 p-3">
              {item.imagemUrl ? <img src={item.imagemUrl} alt={item.nome} className="h-11 w-11 rounded-xs border border-[#5a4225] object-cover" /> : <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-xs border border-[#5a4225] bg-[#1b120b] text-[#8c6b41]"><Package size={19} /></span>}
              <div className="min-w-0 flex-1">
                <h3 className="truncate font-cinzel text-xs font-bold text-[#e6ddc5]">{item.nome}</h3>
                <p className="font-serif text-[11px] text-[#a88d61]">{item.categoria} · {formatarMoedas(item.preco * 0.5)} por unidade</p>
              </div>
              <label className="flex items-center gap-2 font-cinzel text-[10px] text-[#c5a059]" htmlFor={`venda-qtd-${item.itemId}`}>
                Quantidade
                <select id={`venda-qtd-${item.itemId}`} aria-label={`Quantidade de ${item.nome} para vender`} value={quantidade} onChange={(event) => setQuantidades((atuais) => ({ ...atuais, [item.itemId]: Number(event.target.value) }))} className="h-8 rounded-xs border border-[#5a4225] bg-[#090705] px-2 font-serif text-xs text-[#e6ddc5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a]">
                  {Array.from({ length: item.quantidade }, (_, index) => index + 1).map((valor) => <option key={valor} value={valor}>{valor}</option>)}
                </select>
              </label>
              <div className="flex items-center gap-2">
                {confirmando ? <>
                  <GothicButton size="xs" width={142} height={32} icon={<Coins size={13} />} disabled={trocas.acaoEmAndamento !== null} onClick={() => void vender(item.itemId)}>Confirmar venda?</GothicButton>
                  <ToolbarButton onClick={() => setConfirmandoId(null)}>Cancelar</ToolbarButton>
                </> : <ToolbarButton icon={<Coins size={14} />} disabled={trocas.acaoEmAndamento !== null} onClick={() => void vender(item.itemId)}>Vender</ToolbarButton>}
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};

export default PainelDeVendaAoMercado;
