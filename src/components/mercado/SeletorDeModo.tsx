import React from 'react';
import { ArrowLeftRight, ShoppingBag } from 'lucide-react';

export type ModoDoMercado = 'catalogo' | 'trocas';

interface SeletorDeModoProps {
  modo: ModoDoMercado;
  onTrocar: (modo: ModoDoMercado) => void;
  propostasPendentes: number;
}

const botaoBase = 'relative flex min-w-0 items-center justify-center gap-1.5 rounded-xs border px-2 py-2 font-cinzel text-[9px] font-bold uppercase tracking-wider transition-colors sm:gap-2 sm:text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a]';
const ativo = 'bg-gradient-to-b from-[#2a1d12] via-[#1a120b] to-[#100b07] text-[#f2dfa8] border-[#c5a059]';
const inativo = 'bg-[#120d09]/80 text-[#8c6b41] border-[#3e2c1a] hover:text-[#e6ddc5] hover:border-[#6a4f2c]';

export const SeletorDeModo: React.FC<SeletorDeModoProps> = ({ modo, onTrocar, propostasPendentes }) => (
  <div className="grid grid-cols-2 gap-1 sm:gap-2 p-1 sm:p-1.5 bg-[#090705]/95 border border-[#3e2c1a] rounded-xs shadow-[inset_0_2px_6px_rgba(0,0,0,0.9)] w-full">
    <button type="button" aria-pressed={modo === 'catalogo'} onClick={() => onTrocar('catalogo')} className={`${botaoBase} ${modo === 'catalogo' ? ativo : inativo}`}>
      <ShoppingBag size={14} /><span>Catálogo</span>
      {modo === 'catalogo' && <span aria-hidden="true" className="absolute -bottom-1 left-1/2 h-0.5 w-8 -translate-x-1/2 bg-[#c5a059] shadow-[0_0_4px_#c5a059]" />}
    </button>
    <button type="button" aria-pressed={modo === 'trocas'} onClick={() => onTrocar('trocas')} className={`${botaoBase} ${modo === 'trocas' ? ativo : inativo}`}>
      <ArrowLeftRight size={14} /><span>Trocas &amp; Vendas</span>
      {propostasPendentes > 0 && <span className="rounded-xs border border-[#8c6b41]/60 bg-[#2a1d10]/80 px-1.5 py-0.5 font-cinzel text-[9px] text-[#d4af37]">{propostasPendentes}</span>}
      {modo === 'trocas' && <span aria-hidden="true" className="absolute -bottom-1 left-1/2 h-0.5 w-8 -translate-x-1/2 bg-[#c5a059] shadow-[0_0_4px_#c5a059]" />}
    </button>
  </div>
);

export default SeletorDeModo;
