import React, { useEffect, useState } from 'react';
import { clsx } from 'clsx';
import { Coins, Minus, Package, Plus, ShoppingCart, Trash2, Wallet, X } from 'lucide-react';
import { GothicButton } from '@/components/GothicButton';
import { EmptyState } from '@/components/ui/EmptyState';
import { PlacaMetrica } from '@/components/ui/PlacaMetrica';
import { Portal } from '@/components/ui/Portal';
import { ToolbarButton } from '@/components/ui/ToolbarButton';
import { LOTE_PROJETEIS, MAX_UNIDADES_PROJETEIS, custoDaCompra, loteDeCompra } from '@/services/mercadoService';
import { useCarrinhoDoMercado, type LinhaDoCarrinho } from '@/store/useCarrinhoDoMercado';
import type { MercadoItem } from '@/types';

interface PainelDoCarrinhoProps {
  aberto: boolean;
  onFechar: () => void;
  /** Bolsa do comprador escolhido no cabeçalho. */
  saldoAtual: number;
  nomeComprador?: string;
  /** Permissão de compra da ficha: sem ela o carrinho não fecha. */
  temPermissaoCompra: boolean;
  /** Grava a compra de todas as linhas de uma só vez na ficha do comprador. */
  onFinalizar: (linhas: LinhaDoCarrinho[]) => Promise<{ total: number; saldoRestante: number }>;
}

const botaoQuadrado =
  'flex h-7 w-7 shrink-0 items-center justify-center rounded-xs border border-[#4b3823] bg-[#150f0a] text-[#c6a66d] transition-colors hover:border-[#a88d61] hover:text-[#f3dfaa] disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a]';

/**
 * Painel deslizante do carrinho de compras do Mercado: lista as mercadorias
 * marcadas, ajusta quantidades, soma o total (com o preço por dúzia dos
 * projéteis) e fecha a compra inteira em uma única gravação da ficha.
 */
export const PainelDoCarrinho: React.FC<PainelDoCarrinhoProps> = ({
  aberto,
  onFechar,
  saldoAtual,
  nomeComprador,
  temPermissaoCompra,
  onFinalizar,
}) => {
  const itens = useCarrinhoDoMercado((state) => state.itens);
  const definirQuantidade = useCarrinhoDoMercado((state) => state.definirQuantidade);
  const remover = useCarrinhoDoMercado((state) => state.remover);
  const limpar = useCarrinhoDoMercado((state) => state.limpar);

  const [confirmando, setConfirmando] = useState(false);
  const [processando, setProcessando] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!aberto) return undefined;
    const fecharComEsc = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onFechar();
    };
    window.addEventListener('keydown', fecharComEsc);
    return () => window.removeEventListener('keydown', fecharComEsc);
  }, [aberto, onFechar]);

  const total = Number(
    itens.reduce((soma, linha) => soma + custoDaCompra(linha.item, linha.quantidade), 0).toFixed(2)
  );
  const peso = Number(
    itens.reduce((soma, linha) => soma + (linha.item.peso || 0) * linha.quantidade, 0).toFixed(2)
  );
  const saldoSuficiente = saldoAtual >= total;
  const podeFinalizar = itens.length > 0 && saldoSuficiente && temPermissaoCompra && !processando;
  const valor = (numero: number) => numero.toLocaleString('pt-BR', { maximumFractionDigits: 2 });

  const alterarQuantidade = (item: MercadoItem, bruto: number) => {
    setConfirmando(false);
    setStatus(null);
    setErro(null);
    const lote = loteDeCompra(item);
    if (lote > 1) {
      // Projéteis são vendidos por dúzia: a quantidade fica entre 12 e 48, em passos de 12.
      const duzias = Math.round((bruto || 0) / lote);
      definirQuantidade(item.id, Math.min(MAX_UNIDADES_PROJETEIS, Math.max(LOTE_PROJETEIS, duzias * lote)));
      return;
    }
    definirQuantidade(item.id, Math.max(1, Math.floor(bruto || 1)));
  };

  const removerItem = (item: MercadoItem) => {
    setConfirmando(false);
    setStatus(null);
    setErro(null);
    remover(item.id);
  };

  const esvaziar = () => {
    setConfirmando(false);
    setStatus(null);
    setErro(null);
    limpar();
  };

  const finalizar = async () => {
    if (!podeFinalizar) return;
    // A compra mexe na bolsa do personagem: a confirmação é sempre em dois passos.
    if (!confirmando) {
      setConfirmando(true);
      return;
    }
    setProcessando(true);
    setErro(null);
    setStatus(null);
    try {
      const resultado = await onFinalizar(itens);
      setStatus(
        `Compra concluída: ${itens.length} ${itens.length === 1 ? 'mercadoria' : 'mercadorias'} por ${valor(resultado.total)} moedas. A bolsa agora tem ${valor(resultado.saldoRestante)}.`
      );
      setConfirmando(false);
      limpar();
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Não foi possível concluir a compra.');
      setConfirmando(false);
    } finally {
      setProcessando(false);
    }
  };

  return (
    <Portal>
      <div
        className={clsx('fixed inset-0 z-[60]', aberto ? 'pointer-events-auto' : 'pointer-events-none')}
      >
        <div
          onClick={onFechar}
          aria-hidden="true"
          className={clsx(
            'absolute inset-0 bg-black/75 backdrop-blur-sm transition-opacity duration-300',
            aberto ? 'opacity-100' : 'opacity-0'
          )}
        />

        <aside
          role="dialog"
          aria-modal="true"
          aria-label="Carrinho de compras"
          inert={!aberto}
          className={clsx(
            'absolute right-0 top-0 flex h-full w-full max-w-[430px] flex-col border-l border-[#5a4225] bg-[#0c0806] shadow-[-10px_0_30px_rgba(0,0,0,0.9)] transition-transform duration-300 ease-out',
            aberto ? 'translate-x-0' : 'translate-x-full'
          )}
        >
          <header className="flex items-center justify-between gap-3 border-b border-[#3a2c1d] bg-black/50 px-4 py-3">
            <div className="min-w-0">
              <h3 className="flex items-center gap-2 font-cinzel text-sm font-bold uppercase tracking-wider text-[#e6ddc5]">
                <ShoppingCart size={15} className="shrink-0 text-[#c5a059]" />
                Carrinho de compras
              </h3>
              <p className="truncate font-serif text-[11px] italic text-[#a88d61]">
                {nomeComprador ? `Comprador: ${nomeComprador}` : 'Selecione um comprador no cabeçalho'}
              </p>
            </div>
            <button
              type="button"
              onClick={onFechar}
              aria-label="Fechar o carrinho"
              title="Fechar"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xs border border-transparent text-[#a88d61] transition-colors hover:border-[#5a4225] hover:bg-[#3a2c1d]/60 hover:text-[#e6ddc5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a]"
            >
              <X size={18} />
            </button>
          </header>

          <div className="custom-scrollbar flex-1 space-y-3 overflow-y-auto px-4 py-4">
            <p className="font-serif text-xs text-[#a88d61]">
              Marque quantas mercadorias quiser: a compra sai de uma só vez e o total já considera o preço por
              dúzia dos projéteis.
            </p>

            {itens.length === 0 ? (
              <EmptyState
                variant="plano"
                title="Seu carrinho está vazio"
                description="Use o ícone do carrinho na linha da mercadoria ou o botão “Adicionar ao carrinho” nos detalhes."
              />
            ) : (
              <div className="space-y-2">
                {itens.map((linha) => {
                  const item = linha.item;
                  const ehProjetil = loteDeCompra(item) > 1;
                  const passo = ehProjetil ? LOTE_PROJETEIS : 1;
                  const minimo = ehProjetil ? LOTE_PROJETEIS : 1;
                  return (
                    <article
                      key={item.id}
                      className="rounded-xs border border-[#3a2c1d] bg-[#120d09]/80 p-2.5"
                    >
                      <div className="flex items-start gap-2.5">
                        {item.imagem_url ? (
                          <img
                            src={item.imagem_url}
                            alt={item.nome}
                            className="h-10 w-10 shrink-0 rounded-xs border border-[#5a4225] object-cover"
                          />
                        ) : (
                          <span
                            aria-hidden="true"
                            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xs border border-[#5a4225] bg-[#1b120b] text-[#8c6b41]"
                          >
                            <Package size={17} />
                          </span>
                        )}

                        <div className="min-w-0 flex-1">
                          <span
                            className="block truncate font-cinzel text-xs font-bold text-[#e6ddc5]"
                            title={item.nome}
                          >
                            {item.nome}
                          </span>
                          <span className="block font-serif text-[11px] text-[#a88d61]">
                            {valor(item.preco)} {ehProjetil ? `por dúzia de ${LOTE_PROJETEIS}` : 'por unidade'} ·{' '}
                            {item.peso || 0} kg
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => removerItem(item)}
                          aria-label={`Remover ${item.nome} do carrinho`}
                          title="Remover do carrinho"
                          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xs border border-[#4b3823] bg-[#150f0a] text-[#c6a66d] transition-colors hover:border-[#7d2f2f] hover:text-[#f0c0c0] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a]"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>

                      <div className="mt-2 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => alterarQuantidade(item, linha.quantidade - passo)}
                          disabled={linha.quantidade <= minimo}
                          aria-label={`Diminuir a quantidade de ${item.nome}`}
                          title={ehProjetil ? `Uma dúzia a menos (${LOTE_PROJETEIS})` : 'Uma unidade a menos'}
                          className={botaoQuadrado}
                        >
                          <Minus size={12} />
                        </button>

                        <input
                          type="number"
                          inputMode="numeric"
                          min={minimo}
                          step={passo}
                          value={linha.quantidade}
                          onChange={(event) => alterarQuantidade(item, Number(event.target.value))}
                          aria-label={`Quantidade de ${item.nome}`}
                          className="h-7 w-16 rounded-xs border border-[#5a4225] bg-[#090705] px-1.5 text-center font-mono text-xs text-[#e6ddc5] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a]"
                        />

                        <button
                          type="button"
                          onClick={() => alterarQuantidade(item, linha.quantidade + passo)}
                          disabled={ehProjetil && linha.quantidade >= MAX_UNIDADES_PROJETEIS}
                          aria-label={`Aumentar a quantidade de ${item.nome}`}
                          title={ehProjetil ? `Uma dúzia a mais (máximo de ${MAX_UNIDADES_PROJETEIS})` : 'Uma unidade a mais'}
                          className={botaoQuadrado}
                        >
                          <Plus size={12} />
                        </button>

                        {ehProjetil && (
                          <span className="font-cinzel text-[10px] uppercase text-[#8c6b41]">
                            {linha.quantidade / LOTE_PROJETEIS}{' '}
                            {linha.quantidade / LOTE_PROJETEIS === 1 ? 'dúzia' : 'dúzias'}
                          </span>
                        )}

                        <span className="ml-auto whitespace-nowrap font-cinzel text-xs font-bold text-[#f2dfa8]">
                          {valor(custoDaCompra(item, linha.quantidade))}
                        </span>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>

          <footer className="space-y-2.5 border-t border-[#3a2c1d] bg-black/50 px-4 py-3">
            <div className="grid gap-2">
              <PlacaMetrica
                icon={<Coins size={17} />}
                valor={valor(total)}
                rotulo="Total do carrinho"
                hint={`${itens.length} ${itens.length === 1 ? 'mercadoria' : 'mercadorias'} · ${valor(peso)} kg`}
              />
              <PlacaMetrica
                icon={<Wallet size={17} />}
                valor={<span className={saldoSuficiente ? undefined : 'text-rose-400'}>{valor(saldoAtual - total)}</span>}
                rotulo="Saldo após a compra"
                hint={
                  saldoSuficiente
                    ? `Bolsa atual: ${valor(saldoAtual)} moedas`
                    : `Faltam ${valor(total - saldoAtual)} moedas`
                }
              />
            </div>

            {!temPermissaoCompra && (
              <p role="alert" className="rounded-xs border border-[#7d2f2f] bg-[#1b0f0f] p-2 font-serif text-xs text-[#f0c0c0]">
                Este personagem não tem permissão de compra no mercado. Fale com o Mestre da mesa.
              </p>
            )}
            {temPermissaoCompra && itens.length > 0 && !saldoSuficiente && (
              <p role="alert" className="rounded-xs border border-[#7d2f2f] bg-[#1b0f0f] p-2 font-serif text-xs text-[#f0c0c0]">
                Saldo insuficiente: faltam {valor(total - saldoAtual)} moedas para fechar esta compra.
              </p>
            )}
            {erro && (
              <p role="alert" className="rounded-xs border border-[#7d2f2f] bg-[#1b0f0f] p-2 font-serif text-xs text-[#f0c0c0]">
                {erro}
              </p>
            )}
            {status && (
              <p role="status" className="rounded-xs border border-[#54744a] bg-[#121a0f] p-2 font-serif text-xs text-[#b8d3a7]">
                {status}
              </p>
            )}

            <div className="flex flex-wrap items-center justify-end gap-2">
              {confirmando ? (
                <>
                  <GothicButton
                    size="sm"
                    width={280}
                    height={34}
                    icon={<Coins size={13} />}
                    disabled={!podeFinalizar}
                    onClick={() => void finalizar()}
                  >
                    {processando ? 'Comprando…' : `Confirmar por ${valor(total)} moedas?`}
                  </GothicButton>
                  <ToolbarButton disabled={processando} onClick={() => setConfirmando(false)}>
                    Cancelar
                  </ToolbarButton>
                </>
              ) : (
                <>
                  <ToolbarButton disabled={itens.length === 0 || processando} onClick={esvaziar}>
                    Esvaziar
                  </ToolbarButton>
                  <ToolbarButton
                    variant="primary"
                    icon={<ShoppingCart size={14} />}
                    disabled={!podeFinalizar}
                    onClick={() => void finalizar()}
                  >
                    Finalizar compra
                  </ToolbarButton>
                </>
              )}
            </div>
          </footer>
        </aside>
      </div>
    </Portal>
  );
};

export default PainelDoCarrinho;
