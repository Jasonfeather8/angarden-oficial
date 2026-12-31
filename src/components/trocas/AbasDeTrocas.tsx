import React from 'react';
import { Coins, Scroll, Send } from 'lucide-react';

export type AbaDeTrocas = 'negociacoes' | 'nova-proposta' | 'venda-mercado';

interface AbasDeTrocasProps {
  ativa: AbaDeTrocas;
  onTrocar: (aba: AbaDeTrocas) => void;
}

const opcoes: { id: AbaDeTrocas; label: string; icon: React.ReactNode }[] = [
  { id: 'negociacoes', label: 'Negociações', icon: <Scroll size={14} /> },
  { id: 'nova-proposta', label: 'Nova proposta', icon: <Send size={14} /> },
  { id: 'venda-mercado', label: 'Vender ao mercado', icon: <Coins size={14} /> },
];

export const AbasDeTrocas: React.FC<AbasDeTrocasProps> = ({ ativa, onTrocar }) => (
  <div className="grid grid-cols-1 gap-1 border-b border-[#3a2c1d] sm:grid-cols-3 sm:gap-2" role="tablist" aria-label="Área de trocas e vendas">
    {opcoes.map((opcao) => {
      const selecionada = ativa === opcao.id;
      return (
        <button key={opcao.id} type="button" role="tab" aria-selected={selecionada} onClick={() => onTrocar(opcao.id)} className={`relative flex min-h-10 items-center justify-center gap-2 rounded-t-xs border px-2 py-2 font-cinzel text-[9px] font-bold uppercase tracking-wider transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a] ${selecionada ? 'border-[#8c6b41] bg-gradient-to-b from-[#2a1d12] to-[#120d09] text-[#f2dfa8]' : 'border-transparent bg-[#120d09]/60 text-[#8c6b41] hover:text-[#e6ddc5]'}`}>
          {opcao.icon}<span>{opcao.label}</span>
          {selecionada && <span aria-hidden="true" className="absolute -bottom-px left-1/2 h-0.5 w-8 -translate-x-1/2 bg-[#c5a059] shadow-[0_0_5px_#c5a059]" />}
        </button>
      );
    })}
  </div>
);

export default AbasDeTrocas;
