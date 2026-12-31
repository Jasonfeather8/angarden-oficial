import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeftRight, Coins, Gift, Mail, Package, Store, Users, Weight } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/Skeleton';
import { PainelSecao } from '@/components/ui/PainelSecao';
import { PlacaMetrica } from '@/components/ui/PlacaMetrica';
import { ToolbarButton } from '@/components/ui/ToolbarButton';
import { ROUTES } from '@/routes/paths';
import type { TipoProposta } from '@/types/social';
import { CartaoDeProposta } from './CartaoDeProposta';
import { ModalDeNegociacao } from './ModalDeNegociacao';
import { ModalDeVendaAoMercado } from './ModalDeVendaAoMercado';
import { useTrocas } from './useTrocas';

interface AreaDeTrocasProps {
  characterId: string | null;
  nomePersonagem?: string;
  saldo: number;
  carga: number;
  onSelecionarPersonagem: () => void;
  onDadosAlterados: () => Promise<void>;
  amigoDoLink: string | null;
  onAmigoDoLinkConsumido: () => void;
}

type FiltroPropostas = 'todas' | 'recebidas' | 'enviadas' | 'historico';

export const AreaDeTrocas: React.FC<AreaDeTrocasProps> = ({ characterId, nomePersonagem, saldo, carga, onSelecionarPersonagem, onDadosAlterados, amigoDoLink, onAmigoDoLinkConsumido }) => {
  const navigate = useNavigate();
  const trocas = useTrocas({ characterId, onDadosAlterados });
  const [propostaAberta, setPropostaAberta] = useState<{ tipo: TipoProposta; amigoInicial?: string } | null>(null);
  const [vendaMercadoAberta, setVendaMercadoAberta] = useState(false);
  const [filtro, setFiltro] = useState<FiltroPropostas>('todas');
  const linkConsumido = useRef<string | null>(null);

  useEffect(() => {
    if (!amigoDoLink || !trocas.amigos.data || linkConsumido.current === amigoDoLink) return;
    linkConsumido.current = amigoDoLink;
    if (trocas.amigosComPersonagens.some((amigo) => amigo.userId === amigoDoLink)) {
      setPropostaAberta({ tipo: 'venda', amigoInicial: amigoDoLink });
    }
    onAmigoDoLinkConsumido();
  }, [amigoDoLink, trocas.amigos.data]);

  if (!characterId) return <EmptyState title="Escolha um personagem" description="Selecione o personagem cuja bolsa e inventário serão usados nas negociações." action={<ToolbarButton variant="primary" onClick={onSelecionarPersonagem}>Selecionar personagem</ToolbarButton>} />;

  const propostas = trocas.propostas.data ?? [];
  const propostasFiltradas = propostas.filter((proposta) => {
    if (filtro === 'recebidas') return proposta.direcao === 'recebida';
    if (filtro === 'enviadas') return proposta.direcao === 'enviada';
    if (filtro === 'historico') return proposta.status !== 'pendente';
    return true;
  }).sort((a, b) => {
    if (a.status === 'pendente' && b.status !== 'pendente') return -1;
    if (a.status !== 'pendente' && b.status === 'pendente') return 1;
    if (a.status === 'pendente' && b.status === 'pendente') {
      if (a.direcao !== b.direcao) return a.direcao === 'recebida' ? -1 : 1;
      return new Date(b.criadaEm).getTime() - new Date(a.criadaEm).getTime();
    }
    return new Date(b.criadaEm).getTime() - new Date(a.criadaEm).getTime();
  });

  return (
    <PainelSecao title="Negociações" icon={<ArrowLeftRight size={18} />} hint={nomePersonagem ? `Bolsa e propostas de ${nomePersonagem}` : undefined} contentClassName="p-3 sm:p-4">
      <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <PlacaMetrica icon={<Coins size={17} />} valor={saldo.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} rotulo="Bolsa" hint="moedas" />
        <PlacaMetrica icon={<Package size={17} />} valor={trocas.meusItens.isLoading ? '—' : (trocas.meusItens.data?.length ?? 0)} rotulo="Itens negociáveis" />
        <PlacaMetrica icon={<Weight size={17} />} valor={`${carga.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} kg`} rotulo="Carga" hint="peso total" />
        <PlacaMetrica icon={<Mail size={17} />} valor={trocas.recebidasPendentes} rotulo="Propostas recebidas" />
      </div>
      {trocas.meusItens.error && <ErrorState description={trocas.meusItens.error} onRetry={trocas.meusItens.reload} />}

      <div className="flex flex-wrap items-center gap-2">
        <ToolbarButton variant="primary" icon={<Coins size={14} />} onClick={() => setPropostaAberta({ tipo: 'venda' })}>Nova venda</ToolbarButton>
        <ToolbarButton icon={<ArrowLeftRight size={14} />} onClick={() => setPropostaAberta({ tipo: 'troca' })}>Nova troca</ToolbarButton>
        <ToolbarButton icon={<Gift size={14} />} onClick={() => setPropostaAberta({ tipo: 'doacao' })}>Doar</ToolbarButton>
        <ToolbarButton icon={<Store size={14} />} onClick={() => setVendaMercadoAberta(true)}>Vender ao mercado</ToolbarButton>
        <div className="ml-auto">
          <label htmlFor="filtro-propostas" className="sr-only">Filtrar propostas</label>
          <select id="filtro-propostas" value={filtro} onChange={(event) => setFiltro(event.target.value as FiltroPropostas)} className="h-10 rounded-xs border border-[#5a4225] bg-[#090705] px-3 font-serif text-sm text-[#e6ddc5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a]">
            <option value="todas">Todas</option><option value="recebidas">Recebidas</option><option value="enviadas">Enviadas</option><option value="historico">Histórico</option>
          </select>
        </div>
      </div>

      {trocas.erro && <p role="alert" className="rounded-xs border border-[#7f3d2d] bg-[#1c0f0b] p-2 font-serif text-xs text-[#f0b09b]">{trocas.erro}</p>}
      {trocas.mensagem && <p role="status" className="rounded-xs border border-[#54744a] bg-[#121a0f] p-2 font-serif text-xs text-[#b8d3a7]">{trocas.mensagem}</p>}

      <section className="space-y-3">
        <h3 className="border-b border-[#3a2c1d] pb-2 font-cinzel text-xs font-bold uppercase tracking-[0.14em] text-[#d1a85a]">Propostas ({propostasFiltradas.length})</h3>
        {trocas.propostas.isLoading ? <LoadingState label="Carregando negociações…" variant="cards" /> : trocas.propostas.error ? <ErrorState description={trocas.propostas.error} onRetry={trocas.propostas.reload} /> : propostasFiltradas.length === 0 ? (
          propostas.length === 0 && !trocas.amigos.isLoading && !trocas.amigos.error && trocas.amigosComPersonagens.length === 0 ? <EmptyState title="Você ainda não tem amigos" description="Encontre amigos para começar a negociar itens." action={<ToolbarButton variant="primary" icon={<Users size={14} />} onClick={() => navigate(ROUTES.perfil)}>Encontrar amigos</ToolbarButton>} /> :
            <EmptyState title="Nenhuma negociação por aqui" description="Use a barra de ações para iniciar uma venda, troca ou doação." />
        ) : <div className="grid gap-3 lg:grid-cols-2">
          {propostasFiltradas.map((proposta) => <CartaoDeProposta key={proposta.id} proposta={proposta} acaoEmAndamento={trocas.acaoEmAndamento} onResponder={(id, aceitar) => { void trocas.responder(id, aceitar); }} onCancelar={(id) => { void trocas.cancelar(id); }} />)}
        </div>}
      </section>

      {propostaAberta && <ModalDeNegociacao characterId={characterId} nomePersonagem={nomePersonagem} trocas={trocas} tipoInicial={propostaAberta.tipo} amigoInicial={propostaAberta.amigoInicial} onClose={() => setPropostaAberta(null)} />}
      {vendaMercadoAberta && <ModalDeVendaAoMercado trocas={trocas} saldo={saldo} onClose={() => setVendaMercadoAberta(false)} />}
      </div>
    </PainelSecao>
  );
};

export default AreaDeTrocas;
