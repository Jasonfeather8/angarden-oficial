import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeftRight, Coins, Gift, Send, User, X } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { MedievalFrame } from '@/components/MedievalFrame';
import { GothicButton } from '@/components/GothicButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/Skeleton';
import { Portal } from '@/components/ui/Portal';
import { ToolbarButton } from '@/components/ui/ToolbarButton';
import { ROUTES } from '@/routes/paths';
import type { PropostaDeTrocaInput, TipoProposta } from '@/types/social';
import { formatarMoedas } from './formatters';
import { SeletorDeItens } from './SeletorDeItens';
import type { useTrocas } from './useTrocas';

type EstadoTrocas = ReturnType<typeof useTrocas>;

interface ModalDeNegociacaoProps {
  characterId: string;
  nomePersonagem?: string;
  trocas: EstadoTrocas;
  tipoInicial: TipoProposta;
  amigoInicial?: string;
  onClose: () => void;
}

const explicacoes: Record<TipoProposta, string> = {
  venda: 'Ofereça itens por moedas; o preço não pode superar 150% do valor de catálogo.',
  troca: 'Ofereça ao menos um item e peça ao menos um item em troca, sem moedas.',
  doacao: 'Envie ao menos um item sem pedir nada em troca.',
};

export const ModalDeNegociacao: React.FC<ModalDeNegociacaoProps> = ({ characterId, nomePersonagem, trocas, tipoInicial, amigoInicial, onClose }) => {
  const navigate = useNavigate();
  const [passo, setPasso] = useState<1 | 2>(amigoInicial ? 2 : 1);
  const [tipo, setTipo] = useState<TipoProposta>(tipoInicial);
  const [amigoId, setAmigoId] = useState(amigoInicial ?? '');
  const [oferecidos, setOferecidos] = useState<Record<string, number>>({});
  const [pedidos, setPedidos] = useState<Record<string, number>>({});
  const [preco, setPreco] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [confirmandoDoacao, setConfirmandoDoacao] = useState(false);

  const amigo = trocas.amigosComPersonagens.find((pessoa) => pessoa.userId === amigoId);
  const personagemIdAmigo = trocas.personagensDoAmigo(amigoId)[0]?.id;
  useEffect(() => {
    if (amigoInicial) trocas.definirPersonagemDoAmigo(personagemIdAmigo ?? '');
  }, [amigoInicial, personagemIdAmigo]);

  const meusItens = trocas.meusItens.data ?? [];
  const itensDoAmigo = trocas.itensDoAmigo.data ?? [];
  const valorCatalogo = useMemo(() => meusItens.reduce((total, item) => total + item.preco * (oferecidos[item.itemId] ?? 0), 0), [meusItens, oferecidos]);
  const teto = Math.round(valorCatalogo * 1.5 * 100) / 100;
  const precoNumerico = Number(preco);
  const ofereceu = Object.keys(oferecidos).length > 0;
  const pediu = Object.keys(pedidos).length > 0;
  const vendaValida = tipo !== 'venda' || (preco !== '' && Number.isFinite(precoNumerico) && precoNumerico > 0 && precoNumerico <= teto && !pediu);
  const propostaValida = Boolean(amigo && trocas.personagemDoAmigoId && characterId && ofereceu && vendaValida && (tipo !== 'troca' || pediu) && (tipo !== 'doacao' || !pediu));

  const alternar = (estado: Record<string, number>, itemId: string, quantidade: number | null, atualizar: (valor: Record<string, number>) => void) => {
    const novo = { ...estado };
    if (quantidade === null) delete novo[itemId];
    else novo[itemId] = quantidade;
    atualizar(novo);
  };

  const enviar = async () => {
    if (!propostaValida || !trocas.personagemDoAmigoId) return;
    const entrada: PropostaDeTrocaInput = {
      remetenteCharacterId: characterId,
      destinatarioCharacterId: trocas.personagemDoAmigoId,
      tipo,
      itensOferecidos: Object.entries(oferecidos).map(([id, quantidade]) => ({ id, quantidade: Number(quantidade) })),
      itensPedidos: Object.entries(pedidos).map(([id, quantidade]) => ({ id, quantidade: Number(quantidade) })),
      moedas: tipo === 'venda' ? precoNumerico : 0,
      mensagem: mensagem.trim() || undefined,
    };
    const sucesso = await trocas.enviarProposta(entrada);
    if (sucesso) onClose();
  };

  return (
    <Portal>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-xs overflow-y-auto" onClick={onClose}>
        <div className="my-auto w-full max-w-3xl" onClick={(event) => event.stopPropagation()}>
          <MedievalFrame title="Nova negociação" subtitle={nomePersonagem ? `Itens de ${nomePersonagem}` : undefined} headerRight={<button type="button" onClick={onClose} title="Fechar" aria-label="Fechar" className="rounded-xs p-1 text-[#8c6b41] transition-colors hover:text-[#f2dfa8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a]"><X size={18} /></button>}>
            <div className="max-h-[80vh] overflow-y-auto p-2 sm:p-3.5 custom-scrollbar">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#3a2c1d] pb-2">
                  <h2 className="font-cinzel text-xs font-bold uppercase tracking-wider text-[#d1a85a]">Passo {passo} de 2 — {passo === 1 ? 'Meus amigos' : 'Itens e proposta'}</h2>
                  {passo === 2 && <ToolbarButton onClick={() => setPasso(1)}>Voltar</ToolbarButton>}
                </div>

                {passo === 1 ? (
                  <section className="space-y-3">
                    {trocas.amigos.isLoading ? <LoadingState label="Carregando amigos…" /> : trocas.amigos.error ? <ErrorState description={trocas.amigos.error} onRetry={trocas.amigos.reload} /> : trocas.amigosComPersonagens.length === 0 ? (
                      <EmptyState title="Você ainda não tem amigos" description="Encontre amigos no Perfil para iniciar uma negociação." action={<ToolbarButton variant="primary" onClick={() => navigate(ROUTES.perfil)}>Encontrar amigos</ToolbarButton>} />
                    ) : (
                      <>
                        <div className="max-h-[46vh] overflow-y-auto space-y-2 custom-scrollbar">
                          {trocas.amigosComPersonagens.map((pessoa) => (
                            <button key={pessoa.userId} type="button" aria-pressed={amigoId === pessoa.userId} onClick={() => {
                              setAmigoId(pessoa.userId);
                              trocas.definirPersonagemDoAmigo(pessoa.personagens[0]?.id ?? '');
                              setPedidos({});
                            }} className={`flex w-full items-center gap-3 rounded-xs border p-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a] ${amigoId === pessoa.userId ? 'border-[#c5a059] bg-[#2a1d12]' : 'border-[#3a2c1d] bg-[#120d09] hover:border-[#8c6b41]'}`}>
                              {pessoa.avatarUrl ? <img src={pessoa.avatarUrl} alt={pessoa.nome} className="h-10 w-10 rounded-xs border border-[#5a4225] object-cover" /> : <span aria-hidden="true" className="flex h-10 w-10 items-center justify-center rounded-xs border border-[#5a4225] bg-[#1b120b] text-[#8c6b41]"><User size={18} /></span>}
                              <span className="min-w-0"><span className="block truncate font-cinzel text-xs font-bold text-[#f2dfa8]">{pessoa.nome}</span><span className="block truncate font-serif text-xs text-[#a88d61]">{pessoa.cliente}</span></span>
                            </button>
                          ))}
                        </div>
                        {amigo && <div className="space-y-2">
                          <h4 className="font-cinzel text-[10px] font-bold uppercase tracking-wider text-[#c5a059]">Personagens de {amigo.nome}</h4>
                          <div className="grid gap-2 sm:grid-cols-2">
                            {amigo.personagens.map((personagem) => <button key={personagem.id} type="button" aria-pressed={trocas.personagemDoAmigoId === personagem.id} onClick={() => { trocas.definirPersonagemDoAmigo(personagem.id); setPedidos({}); }} className={`flex items-center gap-2 rounded-xs border p-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a] ${trocas.personagemDoAmigoId === personagem.id ? 'border-[#c5a059] bg-[#2a1d12]' : 'border-[#3a2c1d] bg-[#120d09]'}`}>
                              {personagem.imagemUrl ? <img src={personagem.imagemUrl} alt={personagem.nome} className="h-9 w-9 rounded-xs border border-[#5a4225] object-cover" /> : <span aria-hidden="true" className="flex h-9 w-9 items-center justify-center rounded-xs border border-[#5a4225] text-[#8c6b41]"><User size={15} /></span>}
                              <span><span className="block font-cinzel text-xs text-[#e6ddc5]">{personagem.nome}</span><span className="font-serif text-[10px] text-[#a88d61]">Nível {personagem.nivel}</span></span>
                            </button>)}
                          </div>
                        </div>}
                      </>
                    )}
                    <div className="flex justify-end"><GothicButton disabled={!amigo || !trocas.personagemDoAmigoId} onClick={() => setPasso(2)}>Continuar</GothicButton></div>
                  </section>
                ) : (
                  <section className="space-y-4">
                    <div className="flex flex-wrap gap-2" aria-label="Tipo de proposta">
                      <ToolbarButton variant={tipo === 'venda' ? 'primary' : 'secondary'} icon={<Coins size={14} />} aria-pressed={tipo === 'venda'} onClick={() => { setTipo('venda'); setPedidos({}); setConfirmandoDoacao(false); }}>Venda</ToolbarButton>
                      <ToolbarButton variant={tipo === 'troca' ? 'primary' : 'secondary'} icon={<ArrowLeftRight size={14} />} aria-pressed={tipo === 'troca'} onClick={() => { setTipo('troca'); setConfirmandoDoacao(false); }}>Troca</ToolbarButton>
                      <ToolbarButton variant={tipo === 'doacao' ? 'primary' : 'secondary'} icon={<Gift size={14} />} aria-pressed={tipo === 'doacao'} onClick={() => { setTipo('doacao'); setPedidos({}); setConfirmandoDoacao(false); }}>Doação</ToolbarButton>
                    </div>
                    <p className="font-serif text-xs text-[#a88d61]">{explicacoes[tipo]}</p>
                    <SeletorDeItens titulo="O que você oferece" descricao={nomePersonagem ? `Inventário de ${nomePersonagem}` : undefined} itens={meusItens} selecionados={oferecidos} onAlternar={(id, quantidade) => alternar(oferecidos, id, quantidade, setOferecidos)} carregando={trocas.meusItens.isLoading} erro={trocas.meusItens.error} onRecarregar={trocas.meusItens.reload} vazio="Nenhum item disponível no inventário." />
                    {tipo === 'troca' && <SeletorDeItens titulo="O que você pede em troca" descricao={amigo ? `Inventário de ${trocas.personagensDoAmigo(amigoId).find((p) => p.id === trocas.personagemDoAmigoId)?.nome ?? amigo.nome}` : undefined} itens={itensDoAmigo} selecionados={pedidos} onAlternar={(id, quantidade) => alternar(pedidos, id, quantidade, setPedidos)} carregando={trocas.itensDoAmigo.isLoading} erro={trocas.itensDoAmigo.error} onRecarregar={trocas.itensDoAmigo.reload} vazio={trocas.personagemDoAmigoId ? 'Esse personagem não tem itens disponíveis para oferecer.' : 'Escolha um amigo e um personagem para consultar o inventário.'} />}
                    {tipo === 'venda' && <div className="space-y-1">
                      <label htmlFor="trocas-preco" className="font-cinzel text-[10px] uppercase tracking-wider text-[#c5a059]">Preço em moedas</label>
                      <input id="trocas-preco" type="number" min="0.01" step="0.01" value={preco} onChange={(event) => setPreco(event.target.value)} className="h-10 w-full rounded-xs border border-[#5a4225] bg-[#090705] px-3 font-serif text-sm text-[#e6ddc5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a]" />
                      <p className="font-serif text-xs text-[#a88d61]">Valor de catálogo: {formatarMoedas(valorCatalogo)} · Máximo: {teto.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} moedas — 150% do valor de catálogo</p>
                      {preco !== '' && precoNumerico > teto && <p role="alert" className="font-serif text-xs text-[#e7b29e]">O preço excede o limite permitido.</p>}
                    </div>}
                    <div className="space-y-1">
                      <label htmlFor="trocas-mensagem" className="font-cinzel text-[10px] uppercase tracking-wider text-[#c5a059]">Mensagem (opcional)</label>
                      <textarea id="trocas-mensagem" maxLength={500} rows={3} value={mensagem} onChange={(event) => setMensagem(event.target.value)} className="w-full rounded-xs border border-[#5a4225] bg-[#090705] p-3 font-serif text-sm text-[#e6ddc5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a]" />
                      <span className="font-serif text-[10px] text-[#8c6b41]">{mensagem.length}/500</span>
                    </div>
                    {trocas.erro && <p role="alert" className="rounded-xs border border-[#7f3d2d] bg-[#1c0f0b] p-2 font-serif text-xs text-[#f0b09b]">{trocas.erro}</p>}
                    <div className="flex flex-wrap items-center gap-2">
                      {tipo === 'doacao' ? confirmandoDoacao ? <>
                        <p role="status" className="w-full font-serif text-xs text-[#d1a85a]">Confirmar doação de {Object.values(oferecidos).reduce<number>((total, quantidade) => total + Number(quantidade), 0)} item(ns), sem nada em troca?</p>
                        <GothicButton icon={<Gift size={14} />} disabled={!propostaValida || trocas.acaoEmAndamento !== null} onClick={() => void enviar()}>Confirmar doação</GothicButton>
                        <ToolbarButton onClick={() => setConfirmandoDoacao(false)}>Cancelar</ToolbarButton>
                      </> : <ToolbarButton variant="primary" icon={<Gift size={14} />} disabled={!propostaValida || trocas.acaoEmAndamento !== null} onClick={() => setConfirmandoDoacao(true)}>Doar itens</ToolbarButton> : <GothicButton icon={<Send size={14} />} disabled={!propostaValida || trocas.acaoEmAndamento !== null} onClick={() => void enviar()}>Enviar proposta</GothicButton>}
                    </div>
                  </section>
                )}
              </div>
            </div>
          </MedievalFrame>
        </div>
      </div>
    </Portal>
  );
};

export default ModalDeNegociacao;
