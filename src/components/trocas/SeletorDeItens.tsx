import React, { useId } from 'react';
import { Package } from 'lucide-react';
import type { ItemNegociavel } from '@/types/social';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/Skeleton';
import { formatarMoedas } from './formatters';

interface SeletorDeItensProps {
  titulo: string;
  descricao?: string;
  itens: ItemNegociavel[];
  selecionados: Record<string, number>;
  onAlternar: (itemId: string, quantidade: number | null) => void;
  carregando: boolean;
  erro: string | null;
  onRecarregar: () => void;
  vazio: string;
}

export const SeletorDeItens: React.FC<SeletorDeItensProps> = ({
  titulo, descricao, itens, selecionados, onAlternar, carregando, erro, onRecarregar, vazio,
}) => {
  const idPrefixo = useId();
  return (
  <section className="space-y-2">
    <header>
      <h3 className="font-cinzel text-xs font-bold uppercase tracking-wider text-[#d1a85a]">{titulo}</h3>
      {descricao && <p className="mt-1 font-serif text-xs text-[#a88d61]">{descricao}</p>}
    </header>
    {carregando ? <LoadingState label="Carregando inventário…" variant="text" /> : erro ? (
      <ErrorState description={erro} onRetry={onRecarregar} className="py-6" />
    ) : itens.length === 0 ? (
      <EmptyState title={vazio} variant="plano" />
    ) : (
      <div className="max-h-80 space-y-2 overflow-y-auto pr-1">
        {itens.map((item) => {
          const quantidadeSelecionada = selecionados[item.itemId] ?? 0;
          const marcado = quantidadeSelecionada > 0;
          return (
            <div key={item.itemId} className="flex items-center gap-3 rounded-xs border border-[#3a2c1d] bg-[#120d09]/80 p-2">
              {item.imagemUrl ? (
                <img src={item.imagemUrl} alt={item.nome} className="h-10 w-10 shrink-0 rounded-xs border border-[#5a4225] object-cover" />
              ) : (
                <span aria-hidden="true" className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xs border border-[#5a4225] bg-[#1b120b] text-[#8c6b41]"><Package size={18} /></span>
              )}
              <div className="min-w-0 flex-1">
                <p className="truncate font-cinzel text-xs font-bold text-[#e6ddc5]">{item.nome}</p>
                <p className="truncate font-serif text-[11px] text-[#a88d61]">{item.categoria} · Valor {formatarMoedas(item.preco)} · disponível x{item.quantidade}</p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <label className="flex cursor-pointer items-center gap-1 font-cinzel text-[10px] text-[#c5a059]">
                  <input
                    type="checkbox"
                    aria-label={`Selecionar ${item.nome}`}
                    checked={marcado}
                    onChange={(event) => onAlternar(item.itemId, event.target.checked ? 1 : null)}
                    className="accent-[#c5a059] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a]"
                  />
                  Selecionar
                </label>
                {marcado && (
                  <label className="sr-only" htmlFor={`${idPrefixo}-quantidade-${item.itemId}`}>Quantidade de {item.nome}</label>
                )}
                {marcado && (
                  <select
                    id={`${idPrefixo}-quantidade-${item.itemId}`}
                    aria-label={`Quantidade de ${item.nome}`}
                    value={quantidadeSelecionada}
                    onChange={(event) => onAlternar(item.itemId, Number(event.target.value))}
                    className="h-8 rounded-xs border border-[#5a4225] bg-[#090705] px-2 font-serif text-xs text-[#e6ddc5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a]"
                  >
                    {Array.from({ length: item.quantidade }, (_, index) => index + 1).map((quantidade) => <option key={quantidade} value={quantidade}>{quantidade}</option>)}
                  </select>
                )}
              </div>
            </div>
          );
        })}
      </div>
    )}
  </section>
  );
};

export default SeletorDeItens;
