import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Coins, Gift, Send } from 'lucide-react';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { LoadingState } from '@/components/ui/Skeleton';
import { ToolbarButton } from '@/components/ui/ToolbarButton';
import { GothicButton } from '@/components/GothicButton';
import type { TipoProposta, PropostaDeTrocaInput } from '@/types/social';
import { formatarMoedas } from './formatters';
import { SeletorDeItens } from './SeletorDeItens';
import type { useTrocas } from './useTrocas';

type EstadoTrocas = ReturnType<typeof useTrocas>;

interface PainelDeNovaPropostaProps {
  characterId: string;
  nomePersonagem?: string;
  trocas: EstadoTrocas;
}

const explicacoes: Record<TipoProposta, string> = {
  venda: 'Ofereça itens por moedas; o preço não pode superar 150% do valor de catálogo.',
  troca: 'Ofereça ao menos um item e peça ao menos um item em troca, sem moedas.',
  doacao: 'Envie ao menos um item sem pedir nada em troca.',
};

export const PainelDeNovaProposta: React.FC<PainelDeNovaPropostaProps> = ({ characterId, nomePersonagem, trocas }) => {
  const [tipo, setTipo] = useState<TipoProposta>('venda');
  const [amigoId, setAmigoId] = useState('');
  const [oferecidos, setOferecidos] = useState<Record<string, number>>({});
  const [pedidos, setPedidos] = useState<Record<string, number>>({});
  const [preco, setPreco] = useState('');
  const [mensagem, setMensagem] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  const amigo = trocas.amigosComPersonagens.find((pessoa) => pessoa.userId === amigoId);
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
    setStatus(null);
    const sucesso = await trocas.enviarProposta(entrada);
    if (sucesso) {
      setOferecidos({});
      setPedidos({});
      setPreco('');
      setMensagem('');
      setStatus('Proposta enviada.');
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2" aria-label="Tipo de proposta">
        <ToolbarButton variant={tipo === 'venda' ? 'primary' : 'secondary'} icon={<Coins size={14} />} onClick={() => { setTipo('venda'); setPedidos({}); }}>Venda</ToolbarButton>
        <ToolbarButton variant={tipo === 'troca' ? 'primary' : 'secondary'} icon={<ArrowLeftRight size={14} />} onClick={() => setTipo('troca')}>Troca</ToolbarButton>
        <ToolbarButton variant={tipo === 'doacao' ? 'primary' : 'secondary'} icon={<Gift size={14} />} onClick={() => { setTipo('doacao'); setPedidos({}); }}>Doação</ToolbarButton>
      </div>
      <p className="font-serif text-xs text-[#a88d61]">{explicacoes[tipo]}</p>

      {trocas.amigos.isLoading ? <LoadingState label="Carregando amigos…" /> : trocas.amigos.error ? (
        <ErrorState description={trocas.amigos.error} onRetry={trocas.amigos.reload} className="py-5" />
      ) : trocas.amigosComPersonagens.length === 0 ? (
        <EmptyState title="Você ainda não tem amigos" description="Adicione amigos no Perfil para negociar itens." variant="plano" />
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label htmlFor="trocas-amigo" className="font-cinzel text-[10px] uppercase tracking-wider text-[#c5a059]">Amigo</label>
            <select id="trocas-amigo" value={amigoId} onChange={(event) => {
              const id = event.target.value;
              const escolhido = trocas.amigosComPersonagens.find((pessoa) => pessoa.userId === id);
              setAmigoId(id);
              setPedidos({});
              trocas.definirPersonagemDoAmigo(escolhido?.personagens[0]?.id ?? '');
            }} className="h-10 w-full rounded-xs border border-[#5a4225] bg-[#090705] px-3 font-serif text-sm text-[#e6ddc5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a]">
              <option value="">Escolha um amigo</option>
              {trocas.amigosComPersonagens.map((pessoa) => <option key={pessoa.userId} value={pessoa.userId}>{pessoa.nome} · {pessoa.cliente}</option>)}
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="trocas-personagem-amigo" className="font-cinzel text-[10px] uppercase tracking-wider text-[#c5a059]">Personagem do amigo</label>
            <select id="trocas-personagem-amigo" value={trocas.personagemDoAmigoId ?? ''} onChange={(event) => {
              // O inventário pedido pertence a um personagem específico: trocar de personagem invalida a escolha.
              trocas.definirPersonagemDoAmigo(event.target.value);
              setPedidos({});
            }} disabled={!amigo} className="h-10 w-full rounded-xs border border-[#5a4225] bg-[#090705] px-3 font-serif text-sm text-[#e6ddc5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a] disabled:opacity-50">
              <option value="">Escolha um personagem</option>
              {amigo?.personagens.map((personagem) => <option key={personagem.id} value={personagem.id}>{personagem.nome} · Nível {personagem.nivel}</option>)}
            </select>
          </div>
        </div>
      )}

      <SeletorDeItens
        titulo="O que você oferece"
        descricao={nomePersonagem ? `Inventário de ${nomePersonagem}` : undefined}
        itens={meusItens}
        selecionados={oferecidos}
        onAlternar={(id, quantidade) => alternar(oferecidos, id, quantidade, setOferecidos)}
        carregando={trocas.meusItens.isLoading}
        erro={trocas.meusItens.error}
        onRecarregar={trocas.meusItens.reload}
        vazio="Nenhum item disponível no inventário."
      />
      {tipo === 'troca' && (
        <SeletorDeItens
          titulo="O que você pede em troca"
          itens={itensDoAmigo}
          selecionados={pedidos}
          onAlternar={(id, quantidade) => alternar(pedidos, id, quantidade, setPedidos)}
          carregando={trocas.itensDoAmigo.isLoading}
          erro={trocas.itensDoAmigo.error}
          onRecarregar={trocas.itensDoAmigo.reload}
          vazio={trocas.personagemDoAmigoId ? 'Esse personagem não tem itens disponíveis para oferecer.' : 'Escolha um amigo e um personagem para consultar o inventário.'}
        />
      )}
      {tipo === 'venda' && (
        <div className="space-y-1">
          <label htmlFor="trocas-preco" className="font-cinzel text-[10px] uppercase tracking-wider text-[#c5a059]">Preço em moedas</label>
          <input id="trocas-preco" aria-label="Preço da venda em moedas" type="number" min="0.01" step="0.01" value={preco} onChange={(event) => setPreco(event.target.value)} className="h-10 w-full rounded-xs border border-[#5a4225] bg-[#090705] px-3 font-serif text-sm text-[#e6ddc5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a]" />
          <p className="font-serif text-xs text-[#a88d61]">Valor de catálogo: {formatarMoedas(valorCatalogo)} · máximo {formatarMoedas(teto)}</p>
          {preco !== '' && precoNumerico > teto && <p role="alert" className="font-serif text-xs text-[#e7b29e]">O preço excede o limite permitido.</p>}
        </div>
      )}
      <div className="space-y-1">
        <label htmlFor="trocas-mensagem" className="font-cinzel text-[10px] uppercase tracking-wider text-[#c5a059]">Mensagem (opcional)</label>
        <textarea id="trocas-mensagem" aria-label="Mensagem opcional da proposta" maxLength={500} rows={3} value={mensagem} onChange={(event) => setMensagem(event.target.value)} className="w-full rounded-xs border border-[#5a4225] bg-[#090705] p-3 font-serif text-sm text-[#e6ddc5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a]" />
        <span className="font-serif text-[10px] text-[#8c6b41]">{mensagem.length}/500</span>
      </div>
      <div className="flex flex-col items-center gap-2 sm:items-start">
        <GothicButton icon={<Send size={14} />} disabled={!propostaValida || trocas.acaoEmAndamento !== null} onClick={() => void enviar()}>
          Enviar proposta
        </GothicButton>
        {status && <p role="status" className="font-serif text-xs text-[#d1a85a]">{status}</p>}
      </div>
    </div>
  );
};

export default PainelDeNovaProposta;
