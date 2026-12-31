import React from 'react';
import { ShoppingBag, Package, Crown, Wand2, ArrowLeftRight } from 'lucide-react';
import type { SecaoMercado } from './catalogoMercado';

export type AbaMercado = SecaoMercado | 'trocas';

type TemaAba = 'dourado' | 'arcano' | 'epico';

interface AbasDeSecaoProps {
  secaoAtiva: AbaMercado;
  onTrocarSecao: (aba: AbaMercado) => void;
}

const estilo = (ativo: boolean, tema: TemaAba) => {
  if (ativo && tema === 'arcano') return 'bg-gradient-to-b from-[#2e1845] via-[#1a0c2a] to-[#0f0619] text-[#e9d5ff] border-[#a855f7] shadow-[0_0_15px_rgba(168,85,247,0.45)]';
  if (ativo && tema === 'epico') return 'bg-gradient-to-b from-[#3a2810] via-[#221606] to-[#120b02] text-[#fef08a] border-[#eab308] shadow-[0_0_15px_rgba(234,179,8,0.45)]';
  if (ativo) return 'bg-gradient-to-b from-[#2a1d12] via-[#1a120b] to-[#100b07] text-[#f2dfa8] border-[#c5a059] shadow-[0_0_12px_rgba(197,160,89,0.35)]';
  if (tema === 'arcano') return 'bg-[#120d09]/80 text-[#a855f7] border-[#4a2468] hover:text-[#f3e8ff] hover:border-[#9333ea]';
  if (tema === 'epico') return 'bg-[#120d09]/80 text-[#ca8a04] border-[#5a421a] hover:text-[#fde047] hover:border-[#a16207]';
  return 'bg-[#120d09]/80 text-[#8c6b41] border-[#3e2c1a] hover:text-[#e6ddc5] hover:border-[#6a4f2c]';
};

const Aba: React.FC<{ id: string; nome: string; curto?: string; ativo: boolean; onClick: () => void; icon: React.ReactNode; tema?: TemaAba }> = ({ id, nome, curto, ativo, onClick, icon, tema = 'dourado' as TemaAba }) => (
  <button type="button" id={id} onClick={onClick} aria-pressed={ativo} className={`relative px-1 sm:px-4 py-2 rounded-xs border transition-colors text-[9px] sm:text-xs font-cinzel tracking-wider uppercase font-bold flex items-center justify-center gap-1 sm:gap-2 cursor-pointer w-full text-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a] ${estilo(ativo, tema)}`}>
    {icon}<span className="truncate">{curto ? <><span className="sm:hidden">{curto}</span><span className="hidden sm:inline">{nome}</span></> : nome}</span>
    {ativo && <span aria-hidden="true" className={`absolute -bottom-1 left-1/2 -translate-x-1/2 w-6 sm:w-8 h-0.5 ${tema === 'arcano' ? 'bg-[#a855f7] shadow-[0_0_6px_#a855f7]' : tema === 'epico' ? 'bg-[#eab308] shadow-[0_0_6px_#eab308]' : 'bg-[#c5a059] shadow-[0_0_4px_#c5a059]'}`} />}
  </button>
);

export const AbasDeSecao: React.FC<AbasDeSecaoProps> = ({ secaoAtiva, onTrocarSecao }) => (
  <div className="grid grid-cols-5 gap-1 sm:gap-2.5 p-1 sm:p-1.5 bg-[#090705]/95 border border-[#3e2c1a] rounded-xs shadow-[inset_0_2px_6px_rgba(0,0,0,0.9)] w-full">
    <Aba id="tab-secao-arsenal" nome="Arsenal" ativo={secaoAtiva === 'arsenal'} onClick={() => onTrocarSecao('arsenal')} icon={<ShoppingBag size={13} className={secaoAtiva === 'arsenal' ? 'text-[#f2dfa8]' : 'text-[#8c6b41]'} />} />
    <Aba id="tab-secao-comum" nome="Mercado Comum" curto="Comum" ativo={secaoAtiva === 'comum'} onClick={() => onTrocarSecao('comum')} icon={<Package size={13} className={secaoAtiva === 'comum' ? 'text-[#f2dfa8]' : 'text-[#8c6b41]'} />} />
    <Aba id="tab-secao-arcano" nome="Mercado Arcano" curto="Arcano" tema="arcano" ativo={secaoAtiva === 'arcano'} onClick={() => onTrocarSecao('arcano')} icon={<Wand2 size={13} className={secaoAtiva === 'arcano' ? 'text-[#c084fc]' : 'text-[#7e22ce]'} />} />
    <Aba id="tab-secao-epico" nome="Arsenal Épico" curto="Épico" tema="epico" ativo={secaoAtiva === 'epico'} onClick={() => onTrocarSecao('epico')} icon={<Crown size={13} className={secaoAtiva === 'epico' ? 'text-[#facc15]' : 'text-[#a16207]'} />} />
    <Aba id="tab-secao-trocas" nome="Trocas & Vendas" curto="Trocas" ativo={secaoAtiva === 'trocas'} onClick={() => onTrocarSecao('trocas')} icon={<ArrowLeftRight size={13} />} />
  </div>
);

export default AbasDeSecao;
