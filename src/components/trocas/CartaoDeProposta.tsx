import React from 'react';
import { Check, User, X } from 'lucide-react';
import { ToolbarButton } from '@/components/ui/ToolbarButton';
import type { PropostaDeTroca } from '@/types/social';
import { formatarExpiracao, formatarMoedas, rotuloDoStatus, rotuloDoTipo } from './formatters';

interface CartaoDePropostaProps {
  proposta: PropostaDeTroca;
  acaoEmAndamento: string | null;
  onResponder: (propostaId: string, aceitar: boolean) => void;
  onCancelar: (propostaId: string) => void;
}

const listaItens = (titulo: string, itens: PropostaDeTroca['itensOferecidos']) => (
  <div>
    <p className="font-cinzel text-[9px] font-bold uppercase tracking-wider text-[#8c6b41]">{titulo}</p>
    <ul className="mt-1 space-y-0.5 font-serif text-xs text-[#e6ddc5]">
      {itens.length === 0 ? <li>Nenhum item</li> : itens.map((item, indice) => <li key={`${item.id}-${indice}`}>{item.nome} · x{item.quantidade}</li>)}
    </ul>
  </div>
);

export const CartaoDeProposta: React.FC<CartaoDePropostaProps> = ({ proposta, acaoEmAndamento, onResponder, onCancelar }) => {
  const statusClasse = proposta.status === 'pendente' ? 'border-[#8c6b41] text-[#f2dfa8]' : proposta.status === 'aceita' ? 'border-[#54744a] text-[#b8d3a7]' : 'border-[#5a4225] text-[#a88d61]';
  return (
    <article className="rounded-xs border border-[#3a2c1d] bg-[#120d09]/80 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <span className="rounded-xs border border-[#5a4225] bg-[#1b120b] px-2 py-1 font-cinzel text-[9px] font-bold uppercase tracking-wider text-[#d1a85a]">{rotuloDoTipo(proposta.tipo)}</span>
        <span className={`rounded-xs border px-2 py-1 font-cinzel text-[9px] font-bold uppercase tracking-wider ${statusClasse}`}>{rotuloDoStatus(proposta.status)}</span>
      </div>
      <div className="mt-3 flex items-center gap-2.5">
        {proposta.outroPersonagemImagem ? <img src={proposta.outroPersonagemImagem} alt={proposta.outroPersonagemNome} className="h-10 w-10 rounded-xs border border-[#5a4225] object-cover" /> : <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-xs border border-[#5a4225] bg-[#1b120b] text-[#8c6b41]"><User size={18} /></span>}
        <div className="min-w-0">
          <p className="truncate font-cinzel text-xs font-bold text-[#e6ddc5]">{proposta.outroPersonagemNome}</p>
          <p className="truncate font-serif text-xs text-[#a88d61]">{proposta.outroJogador}</p>
        </div>
      </div>
      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        {listaItens(proposta.direcao === 'recebida' ? 'Oferece' : 'Você oferece', proposta.itensOferecidos)}
        {listaItens(proposta.direcao === 'recebida' ? 'Pede' : 'Você pede', proposta.itensPedidos)}
      </div>
      {proposta.moedas > 0 && <p className="mt-2 font-serif text-xs text-[#d1a85a]">{formatarMoedas(proposta.moedas)}</p>}
      <p className="mt-2 font-serif text-[10px] text-[#8c6b41]">{formatarExpiracao(proposta.expiraEm)}</p>
      {proposta.mensagem && <p className="mt-2 border-t border-[#3a2c1d] pt-2 font-serif text-xs text-[#c6a66d]">{proposta.mensagem}</p>}
      {proposta.status === 'pendente' && (
        <div className="mt-3 flex flex-wrap gap-2">
          {proposta.direcao === 'recebida' ? <>
            <ToolbarButton variant="primary" icon={<Check size={14} />} disabled={acaoEmAndamento !== null} onClick={() => onResponder(proposta.id, true)}>Aceitar</ToolbarButton>
            <ToolbarButton icon={<X size={14} />} disabled={acaoEmAndamento !== null} onClick={() => onResponder(proposta.id, false)}>Recusar</ToolbarButton>
          </> : <ToolbarButton icon={<X size={14} />} disabled={acaoEmAndamento !== null} onClick={() => onCancelar(proposta.id)}>Cancelar</ToolbarButton>}
        </div>
      )}
    </article>
  );
};

export default CartaoDeProposta;
