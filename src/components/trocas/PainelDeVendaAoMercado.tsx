import React, { useState } from 'react';
import { clsx } from 'clsx';
import { Coins, Package, Tag, Wallet } from 'lucide-react';
import { GothicButton } from '@/components/GothicButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { ErrorState } from '@/components/ui/ErrorState';
import { PlacaMetrica } from '@/components/ui/PlacaMetrica';
import { LoadingState } from '@/components/ui/Skeleton';
import { ToolbarButton } from '@/components/ui/ToolbarButton';
import type { useTrocas } from './useTrocas';
import { formatarMoedas } from './formatters';

type EstadoTrocas = ReturnType<typeof useTrocas>;

interface PainelDeVendaAoMercadoProps {
  trocas: EstadoTrocas;
  /** Bolsa do personagem que vende; recarregada a cada venda concluída. */
  saldo: number;
}

export const PainelDeVendaAoMercado: React.FC<PainelDeVendaAoMercadoProps> = ({ trocas, saldo }) => {
  // Ter a chave do item = linha marcada; o valor é a quantidade escolhida.
  const [selecionados, setSelecionados] = useState<Record<string, number>>({});
  const [confirmando, setConfirmando] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const itens = trocas.meusItens.data ?? [];

  if (trocas.meusItens.isLoading) return <LoadingState label="Carregando inventário…" variant="cards" />;
  if (trocas.meusItens.error) return <ErrorState description={trocas.meusItens.error} onRetry={trocas.meusItens.reload} />;
  if (itens.length === 0) return <EmptyState title="Nenhum item disponível para venda" description="Os itens disponíveis no inventário aparecerão aqui." />;

  const marcados = itens.filter((item) => selecionados[item.itemId] !== undefined);
  const total = marcados.reduce((soma, item) => soma + item.preco * 0.5 * (selecionados[item.itemId] ?? 1), 0);
  const vendendo = trocas.acaoEmAndamento !== null;
  const valor = (numero: number) => numero.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

  const alternarSelecao = (itemId: string) => {
    setConfirmando(false);
    setStatus(null);
    setSelecionados((atuais) => {
      if (atuais[itemId] === undefined) return { ...atuais, [itemId]: 1 };
      const proximos = { ...atuais };
      delete proximos[itemId];
      return proximos;
    });
  };

  const definirQuantidade = (itemId: string, quantidade: number) => {
    setConfirmando(false);
    setSelecionados((atuais) => ({ ...atuais, [itemId]: quantidade }));
  };

  const venderSelecionados = async () => {
    if (marcados.length === 0) return;
    setStatus(null);
    if (!confirmando) {
      setConfirmando(true);
      return;
    }
    const pedido = marcados.map((item) => ({ itemId: item.itemId, quantidade: selecionados[item.itemId] ?? 1 }));
    const venda = await trocas.vender(pedido);
    if (!venda) return;
    setStatus(`Venda concluída. Você recebeu ${formatarMoedas(venda.total)}. Sua bolsa agora tem ${formatarMoedas(venda.saldo)}.`);
    setConfirmando(false);
    setSelecionados({});
  };

  return (
    <div className="space-y-3">
      <p className="font-serif text-xs text-[#a88d61]">A venda ao mercado é imediata e paga metade do valor de catálogo. Marque quantos itens quiser: a venda sai em uma única vez.</p>

      <div className="grid gap-2 sm:grid-cols-3">
        <PlacaMetrica icon={<Coins size={17} />} valor={valor(saldo)} rotulo="Bolsa atual" hint="moedas" />
        <PlacaMetrica icon={<Tag size={17} />} valor={valor(total)} rotulo="Total da venda" hint={`${marcados.length} ${marcados.length === 1 ? 'item marcado' : 'itens marcados'}`} />
        <PlacaMetrica icon={<Wallet size={17} />} valor={valor(saldo + total)} rotulo="Bolsa após a venda" hint="moedas" />
      </div>

      {trocas.erro && <p role="alert" className="rounded-xs border border-[#7d2f2f] bg-[#1b0f0f] p-2 font-serif text-xs text-[#f0c0c0]">{trocas.erro}</p>}
      {status && <p role="status" className="rounded-xs border border-[#54744a] bg-[#121a0f] p-2 font-serif text-xs text-[#b8d3a7]">{status}</p>}

      <div className="space-y-2">
        {itens.map((item) => {
          const marcado = selecionados[item.itemId] !== undefined;
          const quantidade = selecionados[item.itemId] ?? 1;
          return (
            <article key={item.itemId} className={clsx('flex flex-wrap items-center gap-3 rounded-xs border p-3 transition-colors duration-150', marcado ? 'border-[#d1a85a] bg-[#1b1208]' : 'border-[#3a2c1d] bg-[#120d09]/80')}>
              <input
                type="checkbox"
                id={`venda-item-${item.itemId}`}
                checked={marcado}
                disabled={vendendo}
                onChange={() => alternarSelecao(item.itemId)}
                aria-label={`Marcar ${item.nome} para venda`}
                className="h-4 w-4 shrink-0 accent-[#d1a85a] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a]"
              />
              {item.imagemUrl ? <img src={item.imagemUrl} alt={item.nome} className="h-11 w-11 rounded-xs border border-[#5a4225] object-cover" /> : <span aria-hidden="true" className="flex h-11 w-11 items-center justify-center rounded-xs border border-[#5a4225] bg-[#1b120b] text-[#8c6b41]"><Package size={19} /></span>}
              <label htmlFor={`venda-item-${item.itemId}`} className="min-w-0 flex-1 cursor-pointer">
                <span className="block truncate font-cinzel text-xs font-bold text-[#e6ddc5]">{item.nome}</span>
                <span className="block font-serif text-[11px] text-[#a88d61]">{item.categoria} · {formatarMoedas(item.preco * 0.5)} por unidade · {item.quantidade} disponíve{item.quantidade === 1 ? 'l' : 'is'}</span>
              </label>
              <label className="flex items-center gap-2 font-cinzel text-[10px] text-[#c5a059]" htmlFor={`venda-qtd-${item.itemId}`}>
                Quantidade
                <select
                  id={`venda-qtd-${item.itemId}`}
                  aria-label={`Quantidade de ${item.nome} para vender`}
                  value={quantidade}
                  disabled={!marcado || vendendo}
                  onChange={(event) => definirQuantidade(item.itemId, Number(event.target.value))}
                  className="h-8 rounded-xs border border-[#5a4225] bg-[#090705] px-2 font-serif text-xs text-[#e6ddc5] disabled:opacity-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a]"
                >
                  {Array.from({ length: item.quantidade }, (_, index) => index + 1).map((valor) => <option key={valor} value={valor}>{valor}</option>)}
                </select>
              </label>
              <span className="min-w-[6.5rem] whitespace-nowrap text-right font-cinzel text-xs font-bold text-[#e6ddc5]">{formatarMoedas(item.preco * 0.5 * quantidade)}</span>
            </article>
          );
        })}
      </div>

      <div className="flex flex-col gap-2 border-t border-[#3a2c1d] pt-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="font-serif text-xs text-[#a88d61]">
          {marcados.length === 0
            ? 'Marque os itens que deseja vender.'
            : `${marcados.length} ${marcados.length === 1 ? 'item marcado' : 'itens marcados'} · total ${formatarMoedas(total)}`}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {confirmando ? (
            <>
              <GothicButton size="sm" width={280} height={34} icon={<Coins size={13} />} disabled={vendendo} onClick={() => void venderSelecionados()}>
                {vendendo ? 'Vendendo…' : `Confirmar por ${valor(total)} moedas?`}
              </GothicButton>
              <ToolbarButton disabled={vendendo} onClick={() => setConfirmando(false)}>Cancelar</ToolbarButton>
            </>
          ) : (
            <ToolbarButton variant="primary" icon={<Coins size={14} />} disabled={marcados.length === 0 || vendendo} onClick={() => void venderSelecionados()}>
              {vendendo ? 'Vendendo…' : 'Vender selecionados'}
            </ToolbarButton>
          )}
        </div>
      </div>
    </div>
  );
};

export default PainelDeVendaAoMercado;
