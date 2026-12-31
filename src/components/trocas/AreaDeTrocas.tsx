import React, { useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { PainelSecao } from '@/components/ui/PainelSecao';
import { ToolbarButton } from '@/components/ui/ToolbarButton';
import { AbasDeTrocas, type AbaDeTrocas } from './AbasDeTrocas';
import { PainelDeNegociacoes } from './PainelDeNegociacoes';
import { PainelDeNovaProposta } from './PainelDeNovaProposta';
import { PainelDeVendaAoMercado } from './PainelDeVendaAoMercado';
import { useTrocas } from './useTrocas';

interface AreaDeTrocasProps {
  characterId: string | null;
  nomePersonagem?: string;
  onSelecionarPersonagem: () => void;
  onDadosAlterados: () => Promise<void>;
}

export const AreaDeTrocas: React.FC<AreaDeTrocasProps> = ({ characterId, nomePersonagem, onSelecionarPersonagem, onDadosAlterados }) => {
  const [abaAtiva, setAbaAtiva] = useState<AbaDeTrocas>('negociacoes');
  const trocas = useTrocas({ characterId, onDadosAlterados });

  if (!characterId) return (
    <EmptyState
      title="Escolha um personagem"
      description="Selecione o personagem cuja bolsa e inventário serão usados nas negociações."
      action={<ToolbarButton variant="primary" onClick={onSelecionarPersonagem}>Selecionar personagem</ToolbarButton>}
    />
  );

  return (
    <PainelSecao title="Trocas & Vendas" icon={<ArrowLeftRight size={18} />} hint={nomePersonagem ? `Negociações de ${nomePersonagem}` : undefined} contentClassName="space-y-4 p-3 sm:p-4">
      <AbasDeTrocas ativa={abaAtiva} onTrocar={setAbaAtiva} />
      {trocas.erro && <p role="alert" className="rounded-xs border border-[#7f3d2d] bg-[#1c0f0b] p-2 font-serif text-xs text-[#f0b09b]">{trocas.erro}</p>}
      {trocas.mensagem && <p role="status" className="rounded-xs border border-[#54744a] bg-[#121a0f] p-2 font-serif text-xs text-[#b8d3a7]">{trocas.mensagem}</p>}
      {abaAtiva === 'negociacoes' && <PainelDeNegociacoes trocas={trocas} onNovaProposta={() => setAbaAtiva('nova-proposta')} />}
      {abaAtiva === 'nova-proposta' && <PainelDeNovaProposta characterId={characterId} nomePersonagem={nomePersonagem} trocas={trocas} />}
      {abaAtiva === 'venda-mercado' && <PainelDeVendaAoMercado trocas={trocas} />}
    </PainelSecao>
  );
};

export default AreaDeTrocas;
