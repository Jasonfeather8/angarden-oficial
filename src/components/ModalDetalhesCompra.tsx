import React, { useState, useEffect } from 'react';
import { MercadoItem, FichaCompleta } from '../types';
import { Modal } from './Modal';
import { GothicButton } from './GothicButton';
import { ItemIconVisual } from './ItemIconVisual';
import { AtributosDoItem } from './mercado/AtributosDoItem';
import { BotaoCompartilharMercadoria } from './mercado/BotaoCompartilharMercadoria';
import {
  detectarSlotEquipado,
  determinarSlotsEquipamento,
  OpcoesDescarteItem,
  quantidadeNaAljava,
  unidadesDescartaveisDoItem,
  DesfechoConsumo,
} from '../services/inventarioService';
import { loteDeCompra, custoDaCompra, estaEsgotado, maximoDeCompra, LOTE_PROJETEIS, MAX_UNIDADES_PROJETEIS } from '../services/mercadoService';
import { Coins, Weight, Shield, Sparkles, AlertCircle, CheckCircle2, Lock, Edit3, Trash2, Package, ShoppingCart } from 'lucide-react';

/**
 * Resultado do descarte devolvido pela tela: quando nada casou com o inventário
 * nem com os espaços da ficha, o modal avisa em vez de fechar fingindo sucesso.
 */
export interface DesfechoDescarte {
  descartado: boolean;
  mensagem?: string;
}

export interface ModalDetalhesCompraProps {
  isOpen: boolean;
  onClose: () => void;
  item: MercadoItem | null;
  saldoAtual?: number;
  cargaAtual?: number;
  nomePersonagemComprador?: string;
  temPermissaoEpica?: boolean;
  temPermissaoArcano?: boolean;
  temPermissaoCompra?: boolean;
  onConfirmarCompra?: (item: MercadoItem, quantidade: number) => Promise<void>;
  /** Marca o item no carrinho de compras do Mercado. */
  onAdicionarAoCarrinho?: (item: MercadoItem, quantidade: number) => void;
  /** O item já está marcado no carrinho: o botão passa a atualizar a quantidade. */
  noCarrinho?: boolean;
  canManageCatalog?: boolean;
  onEditar?: (item: MercadoItem) => void;
  onExcluir?: (item: MercadoItem) => Promise<void> | void;
  // Modo Inventário
  origem?: 'mercado' | 'inventario';
  ficha?: FichaCompleta | null;
  onEquipar?: (item: MercadoItem, slot?: string) => Promise<string | void> | string | void;
  onDesequipar?: (slot: string) => Promise<string | void> | string | void;
  onDescartar?: (item: MercadoItem, opcoes?: OpcoesDescarteItem) => Promise<DesfechoDescarte | void> | DesfechoDescarte | void;
  onConsumir?: (item: MercadoItem) => Promise<DesfechoConsumo | void> | DesfechoConsumo | void;
}

/** Rótulos dos espaços da ficha quando o item aberto está equipado. */
const ROTULOS_SLOT_EQUIPADO: Record<string, string> = {
  armadura: 'Armadura',
  montaria: 'Montaria',
  arma_primaria: 'Arma Primária',
  segunda_arma: 'Segunda Arma',
  arma_suporte: 'Escudo',
  arco_ld: 'Arco (LD)',
  flecha: 'Flecha',
};

/**
 * Tela 3.1 - Detalhes e Compra de Item [Modal]
 * Atributos técnicos: Dano, Material, RD_Base, Tensão, Prec, Efeito, Peso, Preço.
 * Seletor de Quantidade (no Mercado) ou Ações de Equipar / Descartar (no Inventário).
 * Resumo financeiro: Saldo Atual (fichas_recursos.dinheiro) vs. Valor Total da Compra.
 * Botão "Confirmar Compra" (Ativo se Saldo >= Valor Total) ou "Equipar" / "Descartar".
 * Painel do Administrador: opções de editar e excluir exclusivas para o Administrador.
 */
export const ModalDetalhesCompra: React.FC<ModalDetalhesCompraProps> = ({
  isOpen,
  onClose,
  item,
  saldoAtual = 0,
  cargaAtual = 0,
  nomePersonagemComprador,
  temPermissaoEpica = true,
  temPermissaoArcano = true,
  temPermissaoCompra = true,
  onConfirmarCompra,
  onAdicionarAoCarrinho,
  noCarrinho = false,
  canManageCatalog = false,
  onEditar,
  onExcluir,
  origem = 'mercado',
  ficha = null,
  onEquipar,
  onDesequipar,
  onDescartar,
  onConsumir,
}) => {
  const [quantidade, setQuantidade] = useState<number>(1);
  const [loading, setLoading] = useState<boolean>(false);
  const [excluindo, setExcluindo] = useState<boolean>(false);
  const [confirmandoExclusao, setConfirmandoExclusao] = useState<boolean>(false);
  const [confirmandoDescarte, setConfirmandoDescarte] = useState<boolean>(false);
  const [quantidadeDescarte, setQuantidadeDescarte] = useState<number>(1);
  const [descartarFlechasJunto, setDescartarFlechasJunto] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const slotsEquip = ficha && item
    ? determinarSlotsEquipamento(ficha, item)
    : { tipo: 'outro' as const, slotsDisponiveis: [] };
  const slotEquipado = origem === 'inventario' && ficha && item ? detectarSlotEquipado(ficha, item) : null;
  const unidadesNaMochila = origem === 'inventario' && ficha && item ? unidadesDescartaveisDoItem(ficha, item) : 0;
  const flechasNaAljava = slotEquipado === 'flecha' && ficha ? quantidadeNaAljava(ficha.suporte.armamento?.flecha) : 0;
  const permiteEscolherQuantidade = unidadesNaMochila > 1;

  useEffect(() => {
    setConfirmandoDescarte(false);
    setQuantidadeDescarte(1);
    setDescartarFlechasJunto(false);
    setConfirmandoExclusao(false);
    setErrorMsg(null);
    setSuccessMsg(null);
    setLoading(false);
    if (!item) {
      setQuantidade(1);
      return;
    }
    const inicial = loteDeCompra(item) > 1 ? LOTE_PROJETEIS : 1;
    const itemBloqueado = (item.is_epico && !temPermissaoEpica)
      || (Boolean(item.categoria?.startsWith('arcano_')) && !temPermissaoArcano);
    const maximo = origem === 'mercado' && !itemBloqueado ? maximoDeCompra(item) : null;
    setQuantidade(maximo === 0 ? 0 : maximo === null ? inicial : Math.min(maximo, inicial));
  }, [item, isOpen, origem, temPermissaoEpica, temPermissaoArcano]);

  if (!item) return null;

  const lote = loteDeCompra(item);
  const ehProjetil = lote > 1;
  const bloqueadoPorEpico = item.is_epico && !temPermissaoEpica;
  const bloqueadoPorArcano = Boolean(item.categoria?.startsWith('arcano_')) && !temPermissaoArcano;
  const maximoEstoque = origem === 'mercado' && !bloqueadoPorEpico && !bloqueadoPorArcano ? maximoDeCompra(item) : null;
  const tetoQuantidade = maximoEstoque ?? (ehProjetil ? MAX_UNIDADES_PROJETEIS : null);
  const quantidadeEstoque = maximoEstoque === null
    ? null
    : ehProjetil
      ? `${maximoEstoque / lote} ${maximoEstoque / lote === 1 ? 'dúzia' : 'dúzias'} disponíveis`
      : `${maximoEstoque} ${maximoEstoque === 1 ? 'unidade disponível' : 'unidades disponíveis'}`;
  const custoTotal = custoDaCompra(item, quantidade);
  const pesoTotalAcrescentado = Number(((item.peso || 0) * quantidade).toFixed(2));
  const saldoSuficiente = saldoAtual >= custoTotal;
  const bloqueadoPorCompra = !temPermissaoCompra;
  const esgotado = origem === 'mercado' && !bloqueadoPorEpico && !bloqueadoPorArcano && estaEsgotado(item);
  const podeComprar = saldoSuficiente && !bloqueadoPorEpico && !bloqueadoPorArcano && !bloqueadoPorCompra && !esgotado && quantidade > 0;

  const isArcano = item.categoria.startsWith('arcano_');

  const handleIncrement = () => {
    setQuantidade((prev) => Math.min(tetoQuantidade ?? Infinity, ehProjetil ? prev + lote : prev + 1));
    setErrorMsg(null);
  };

  const handleDecrement = () => {
    setQuantidade((prev) => prev <= 0 ? 0 : Math.max(lote, prev - lote));
    setErrorMsg(null);
  };

  const handleConfirmar = async () => {
    if (!podeComprar || loading || !onConfirmarCompra) return;
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);

    try {
      await onConfirmarCompra(item, quantidade);
      setSuccessMsg(ehProjetil
        ? `Adquirido: ${quantidade} ${item.subcategoria?.toLowerCase() || 'unidades'} (${quantidade / lote} ${quantidade / lote === 1 ? 'dúzia' : 'dúzias'}) de ${item.nome}!`
        : `Adquirido: ${quantidade}x ${item.nome}!`);
      setTimeout(() => {
        setSuccessMsg(null);
        setLoading(false);
        setQuantidade(loteDeCompra(item) > 1 ? LOTE_PROJETEIS : 1);
        onClose();
      }, 900);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Falha ao processar compra.');
      setLoading(false);
    }
  };

  const handleAdicionarAoCarrinho = () => {
    if (!onAdicionarAoCarrinho) return;
    onAdicionarAoCarrinho(item, quantidade);
    setErrorMsg(null);
    setSuccessMsg(
      ehProjetil
        ? `${quantidade / lote} ${quantidade / lote === 1 ? 'dúzia' : 'dúzias'} de ${item.nome} no carrinho!`
        : `${quantidade}x ${item.nome} no carrinho!`
    );
    setTimeout(() => setSuccessMsg(null), 1400);
  };

  const handleExecutarEquipar = async (e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (!onEquipar || loading) return;
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const destinoSlot = slotsEquip.slotsDisponiveis.find((slot) => slot.slot === 'itens_equipados')?.slot;
      const mensagemDevolvida = await onEquipar(item, destinoSlot);
      setSuccessMsg(typeof mensagemDevolvida === 'string' && mensagemDevolvida
        ? mensagemDevolvida
        : `Equipado com sucesso: ${item.nome}!`);
      setTimeout(() => {
        setSuccessMsg(null);
        setLoading(false);
        onClose();
      }, 700);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Falha ao equipar mercadoria.');
      setLoading(false);
    }
  };

  const handleExecutarDesequipar = async () => {
    if (!onDesequipar || !slotEquipado || loading) return;
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const mensagem = await onDesequipar(slotEquipado);
      setSuccessMsg(typeof mensagem === 'string' && mensagem ? mensagem : `Desequipado: ${item.nome} voltou para a mochila!`);
      setTimeout(() => {
        setSuccessMsg(null);
        setLoading(false);
        onClose();
      }, 700);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Falha ao desequipar o item.');
      setLoading(false);
    }
  };

  const handleExecutarDescarte = async (descartarTudo: boolean) => {
    if (!onDescartar || loading) return;
    const maximo = Math.max(1, unidadesNaMochila);
    const opcoes: OpcoesDescarteItem = {
      quantidade: descartarTudo ? 'tudo' : Math.min(maximo, Math.max(1, Math.floor(Number(quantidadeDescarte) || 1))),
      descartarFlechasDaAljava: descartarFlechasJunto,
    };
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const desfecho = await onDescartar(item, opcoes);
      // Nada foi removido (item de catálogo ou espaço vazio): mantém o modal aberto
      // e explica o motivo, em vez de fechar como se o descarte tivesse funcionado.
      if (desfecho && desfecho.descartado === false) {
        setErrorMsg(desfecho.mensagem || `Nada foi descartado: "${item.nome}" não está no inventário.`);
        setConfirmandoDescarte(false);
        setLoading(false);
        return;
      }
      setSuccessMsg(desfecho?.mensagem || `Mercadoria descartada: ${item.nome}`);
      setTimeout(() => {
        setSuccessMsg(null);
        setConfirmandoDescarte(false);
        setLoading(false);
        onClose();
      }, 700);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Falha ao descartar mercadoria.');
      setLoading(false);
    }
  };

  const handleExecutarConsumir = async () => {
    if (!onConsumir || loading) return;
    setLoading(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const desfecho = await onConsumir(item);
      if (desfecho && desfecho.consumido === false) {
        setErrorMsg(desfecho.mensagem);
        setLoading(false);
        return;
      }
      setSuccessMsg(desfecho?.mensagem || 'Item consumido com sucesso!');
      setTimeout(() => {
        setSuccessMsg(null);
        setLoading(false);
        onClose();
      }, 700);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Falha ao consumir item.');
      setLoading(false);
    }
  };

  const handleConfirmarExclusao = async () => {
    if (!onExcluir || !item || excluindo) return;
    setExcluindo(true);
    setErrorMsg(null);
    try {
      await onExcluir(item);
      setSuccessMsg(`Mercadoria "${item.nome}" excluída com sucesso!`);
      setTimeout(() => {
        setSuccessMsg(null);
        setConfirmandoExclusao(false);
        setExcluindo(false);
        onClose();
      }, 700);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erro ao excluir mercadoria.');
      setExcluindo(false);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      zIndex={origem === 'inventario' ? 'z-[60]' : 'z-50'}
      onClose={() => {
        setConfirmandoExclusao(false);
        setConfirmandoDescarte(false);
        onClose();
      }}
      onBack={origem === 'inventario' ? () => {
        setConfirmandoExclusao(false);
        setConfirmandoDescarte(false);
        onClose();
      } : undefined}
      title={
        <div className="flex items-center gap-2 text-[#e6ddc5]">
          {item.is_epico && <Sparkles className="w-5 h-5 text-amber-400 animate-pulse" />}
          <span>{item.nome}</span>
        </div>
      }
      subtitle={
        origem === 'inventario'
          ? (item.is_epico ? 'Item Raro do Arsenal do Personagem' : 'Mercadoria do Inventário do Personagem')
          : isArcano
          ? 'Item Mágico do Mercado Arcano'
          : (item.is_epico ? 'Item Raro do Arsenal Épico de Angarden' : 'Equipamento do Catálogo Comercial')
      }
    >
      <div id="modal-item-detalhes-compra" className="space-y-5 text-[#dcd1ba]">

        {/* BARRA DE CONTROLE EXCLUSIVA DO ADMINISTRADOR - Apenas no Mercado */}
        {canManageCatalog && origem === 'mercado' && (
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center justify-between gap-2.5 px-3 py-2.5 rounded bg-[#160f0a] border border-[#5c3719] shadow-inner">
            <div className="flex items-center justify-between sm:justify-start">
              <span className="px-2.5 py-1 text-[9.5px] font-cinzel font-bold uppercase tracking-widest rounded bg-[#3b190a] border border-[#8a3916] text-amber-200 shrink-0 shadow-sm">
                Painel do Administrador
              </span>
            </div>

            <div className="flex items-center justify-end gap-2 shrink-0 ml-auto">
              <GothicButton
                id="btn-mestre-editar-item"
                onClick={() => onEditar && onEditar(item)}
                variant="primary"
                size="sm"
                height={34}
                width={136}
                className="flex-1 sm:flex-initial"
                icon={<Edit3 size={12} className="stroke-[2.2]" />}
                textClassName="text-[10px] tracking-wider"
                title="Editar todos os campos desta mercadoria"
              >
                Editar
              </GothicButton>

              <GothicButton
                id="btn-mestre-excluir-item"
                onClick={() => setConfirmandoExclusao(true)}
                variant="danger"
                size="sm"
                height={34}
                width={136}
                className="flex-1 sm:flex-initial"
                icon={<Trash2 size={12} className="stroke-[2.2]" />}
                textClassName="text-[10px] tracking-wider"
                title="Excluir mercadoria permanentemente"
              >
                Excluir
              </GothicButton>
            </div>
          </div>
        )}

        {/* ALERTA DE CONFIRMAÇÃO DE EXCLUSÃO DO ADMINISTRADOR */}
        {confirmandoExclusao && (
          <div className="p-3 sm:p-3.5 rounded bg-red-950/80 border border-red-700 text-red-200 space-y-2.5">
            <div className="flex items-start gap-2">
              <AlertCircle size={16} className="text-red-400 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-bold font-cinzel text-red-200">Excluir Mercadoria Definitivamente?</p>
                <p className="text-stone-300 mt-0.5">
                  A mercadoria <strong className="text-white font-cinzel">"{item.nome}"</strong> será removida permanentemente do catálogo do Mercado. Esta ação não poderá ser desfeita.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <GothicButton
                variant="secondary"
                size="xs"
                height={32}
                width={104}
                className="flex-1 sm:flex-initial"
                onClick={() => setConfirmandoExclusao(false)}
                disabled={excluindo}
                title={excluindo ? 'Aguarde a exclusão em andamento' : 'Cancelar exclusão'}
                aria-label={excluindo ? 'Aguarde a exclusão em andamento' : 'Cancelar exclusão'}
              >
                Cancelar
              </GothicButton>
              <GothicButton
                variant="danger"
                size="xs"
                height={32}
                width={190}
                className="sm:flex-initial"
                onClick={handleConfirmarExclusao}
                disabled={excluindo}
                title={excluindo ? 'Aguarde a exclusão em andamento' : 'Confirmar a exclusão definitiva'}
                aria-label={excluindo ? 'Aguarde a exclusão em andamento' : 'Confirmar a exclusão definitiva'}
                icon={<Trash2 size={12} />}
              >
                {excluindo ? 'Excluindo...' : 'Confirmar Exclusão'}
              </GothicButton>
            </div>
          </div>
        )}

        {/* Topo do Item: Imagem e Resumo Principal */}
        <div className="flex flex-col sm:flex-row items-center gap-4 sm:gap-5 p-3.5 sm:p-4 rounded bg-[#100d0a] border border-[#3d2a1c]">
          {/* Imagem do Item com Moldura Ornamental */}
          <div
            className="w-24 h-24 sm:w-28 sm:h-28 rounded-xs flex items-center justify-center relative flex-shrink-0"
            style={{
              background: 'linear-gradient(135deg, #3a4550 0%, #20272f 50%, #11151a 100%)',
              border: '2px solid #526373',
              boxShadow: '0 4px 12px rgba(0,0,0,0.9), inset 0 1px 1px rgba(255,255,255,0.2)',
              padding: '3px',
            }}
          >
            <div
              className="relative w-full h-full rounded-xs overflow-hidden flex items-center justify-center"
              style={{
                border: '1px solid #8c6b41',
                boxShadow: 'inset 0 0 8px rgba(0,0,0,0.9)',
                background: 'radial-gradient(circle at center, #232c35 0%, #0d1115 100%)',
              }}
            >
              <ItemIconVisual type={item.icone_tipo} imageUrl={item.imagem_url} className="w-full h-full object-cover" />
              <div className="absolute inset-0 pointer-events-none shadow-[inset_0_0_6px_rgba(0,0,0,0.7)]" />
              {/* Cantoneiras douradas góticas */}
              <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-[#f2dfa8]/80 pointer-events-none" />
              <div className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-[#f2dfa8]/80 pointer-events-none" />
              <div className="absolute bottom-0 right-0 w-2 h-2 border-b border-r border-[#f2dfa8]/80 pointer-events-none" />
            </div>
            {item.is_epico && (
              <span className="absolute -top-2 -right-2 bg-amber-900 border border-amber-500 text-amber-200 text-[10px] font-bold px-1.5 py-0.5 rounded uppercase tracking-wider shadow z-30">
                Épico
              </span>
            )}
          </div>

          {/* Nome, Preço Unitário e Descrição */}
          <div className="flex-1 text-center sm:text-left space-y-1.5">
            <div className="flex flex-wrap items-center justify-center sm:justify-between gap-2">
              <h3 className="text-lg font-bold font-cinzel text-[#f3ebd3] tracking-wide">
                {item.nome}
              </h3>
              <div className="flex items-center gap-1.5 bg-[#1f1610] px-3 py-1 rounded border border-[#5a3f25] text-[#e6ddc5] font-mono font-bold text-sm">
                <Coins size={15} className="text-[#c5a059]" />
                <span>{item.preco} Moedas</span>
                {ehProjetil && <span className="text-[10px] text-[#a88d61] font-normal">/ {LOTE_PROJETEIS} un.</span>}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              {!isArcano && (item.tipo || item.subcategoria) && (
                <span className="px-2 py-0.5 rounded bg-[#241a12] border border-[#5a4225] text-[#e6ddc5] font-cinzel text-[11px]">
                  {item.tipo || item.subcategoria}
                </span>
              )}
              {(!isArcano || item.categoria === 'arcano_chapeus') && item.material && (
                <p className="text-xs text-[#a88d61] italic font-serif">
                  Material: <span className="text-[#dcd1ba] font-sans">{item.material}</span>
                </p>
              )}
            </div>

            {(item.citacao || item.informacoes) && (
              <p className="text-xs text-stone-300 font-serif leading-relaxed italic bg-[#0d0a07] border border-[#2d1e13] p-2 rounded">
                "{item.citacao || item.informacoes}"
              </p>
            )}
            {!(item.citacao || item.informacoes) && item.descricao && (
              <p className="text-xs text-stone-400 font-serif leading-relaxed">
                "{item.descricao}"
              </p>
            )}
          </div>
        </div>

        {/* Grade de Atributos Técnicos: os mesmos campos da vitrine do item */}
        <AtributosDoItem item={item} />

        {/* Modo Inventário vs Modo Mercado */}
        {origem === 'inventario' ? (
          <div className="p-3.5 sm:p-4 rounded bg-[#100d0a] border border-[#3d2a1c] space-y-3.5">
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 text-xs">
              {slotEquipado ? (
                <div className="flex items-center gap-2">
                  <Shield size={16} className="text-[#c5a059]" />
                  <span className="text-[#a88d61] font-cinzel uppercase tracking-wider font-semibold">Equipado em:</span>
                  <span className="font-cinzel font-bold text-[#f2dfa8] text-xs bg-[#1b120c] px-2 py-0.5 rounded border border-[#4a3220]">
                    {slotEquipado.startsWith('itens_equipados:') ? 'Itens Equipados' : ROTULOS_SLOT_EQUIPADO[slotEquipado] ?? 'Equipamento'}
                  </span>
                </div>
              ) : (
                <div className="flex items-center gap-2">
                  <Package size={16} className="text-[#c5a059]" />
                  <span className="text-[#a88d61] font-cinzel uppercase tracking-wider font-semibold">Na Mochila:</span>
                  <span className="font-mono font-bold text-[#e6ddc5] text-sm bg-[#1b120c] px-2 py-0.5 rounded border border-[#4a3220]">
                    {(item as any).quantidade !== undefined ? `${(item as any).quantidade} un.` : '1 un.'}
                  </span>
                </div>
              )}

              <div className="flex items-center gap-4 text-xs font-serif text-[#a88d61]">
                <span className="flex items-center gap-1.5">
                  <Weight size={14} className="text-[#c5a059]" />
                  Peso unitário: <strong className="text-[#e6ddc5] font-mono">{item.peso} kg</strong>
                </span>
                <span className="flex items-center gap-1.5">
                  <Coins size={14} className="text-[#c5a059]" />
                  Cotação: <strong className="text-[#e6ddc5] font-mono">{item.preco} Moedas</strong>
                </span>
              </div>
            </div>
          </div>
        ) : (
          /* Seletor de Quantidade e Resumo Financeiro (Mercado) */
          <div className="p-3.5 sm:p-4 rounded bg-[#100d0a] border border-[#3d2a1c] space-y-3">
            {quantidadeEstoque !== null && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#26170e] pb-2 font-serif text-xs">
                <span className="text-[#a88d61]">Estoque disponível para este cliente</span>
                <span className={esgotado ? 'font-cinzel font-bold text-[#c5a059]' : 'font-cinzel font-bold text-[#f2dfa8]'}>
                  {esgotado ? 'Esgotado' : quantidadeEstoque}
                </span>
              </div>
            )}
            {/* Seletor de Quantidade */}
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs uppercase tracking-wider text-[#a88d61] font-cinzel font-semibold">Quantidade:</span>
              <div className="flex items-center bg-[#0a0705] border border-[#4a3322] rounded overflow-hidden shrink-0">
                <button
                  type="button"
                  onClick={handleDecrement}
                  disabled={esgotado || (ehProjetil ? quantidade <= LOTE_PROJETEIS : quantidade <= 1)}
                  title={esgotado ? 'Mercadoria esgotada para este cliente' : ehProjetil ? `Reduzir em ${lote} unidades` : 'Reduzir em uma unidade'}
                  aria-label={esgotado ? 'Mercadoria esgotada; quantidade indisponível' : ehProjetil ? `Reduzir a quantidade em ${lote} unidades` : 'Reduzir a quantidade em uma unidade'}
                  className="px-3.5 py-1.5 sm:px-3 sm:py-1.5 text-[#c5a059] hover:bg-[#21150d] hover:text-[#f3ebd3] disabled:opacity-30 disabled:hover:bg-transparent font-bold text-base transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center cursor-pointer"
                >
                  -
                </button>
                <span className="px-4 py-1 font-mono font-bold text-[#e6ddc5] text-sm min-w-[40px] text-center">
                  {quantidade}
                </span>
                <button
                  type="button"
                  onClick={handleIncrement}
                  disabled={esgotado || (tetoQuantidade !== null && quantidade >= tetoQuantidade)}
                  title={esgotado ? 'Mercadoria esgotada para este cliente' : tetoQuantidade !== null && quantidade >= tetoQuantidade ? 'Limite disponível para este cliente atingido' : ehProjetil ? `Aumentar em ${lote} unidades` : 'Aumentar em uma unidade'}
                  aria-label={esgotado ? 'Mercadoria esgotada; quantidade indisponível' : tetoQuantidade !== null && quantidade >= tetoQuantidade ? 'Limite disponível para este cliente atingido' : ehProjetil ? `Aumentar a quantidade em ${lote} unidades` : 'Aumentar a quantidade em uma unidade'}
                  className="px-3.5 py-1.5 sm:px-3 sm:py-1.5 text-[#c5a059] hover:bg-[#21150d] hover:text-[#f3ebd3] disabled:opacity-30 disabled:hover:bg-transparent font-bold text-base transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center cursor-pointer"
                >
                  +
                </button>
              </div>
              {ehProjetil && <span className="text-[#a88d61] font-cinzel text-[10px] uppercase whitespace-nowrap shrink-0">{quantidade / lote} {quantidade / lote === 1 ? 'dúzia' : 'dúzias'}</span>}
            </div>

            {/* Resumo Financeiro: Saldo Atual vs. Custo Total */}
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 border-t border-[#26170e] text-xs">
              <div className="min-w-0">
                <span className="text-[#a88d61] block text-[10px] uppercase font-cinzel tracking-wider truncate">
                  {nomePersonagemComprador ? `Bolsa (${nomePersonagemComprador})` : 'Saldo Atual'}
                </span>
                <span className="text-[#e6ddc5] font-mono font-bold text-sm flex items-center gap-1.5">
                  <Coins size={14} className="text-[#c5a059] shrink-0" />
                  {saldoAtual}
                </span>
              </div>

              <div className="ml-auto text-right">
                <span className="text-[#a88d61] block text-[10px] uppercase font-cinzel tracking-wider whitespace-nowrap">
                  Custo Total
                </span>
                <span className={`font-mono font-bold text-base flex items-center justify-end gap-1.5 whitespace-nowrap ${
                  saldoSuficiente ? 'text-[#e6ddc5]' : 'text-rose-400'
                }`}>
                  <Coins size={15} className={`shrink-0 ${saldoSuficiente ? 'text-[#c5a059]' : 'text-rose-400'}`} />
                  {custoTotal} Moedas
                </span>
              </div>
            </div>

            {/* Informação sobre Destino e Peso */}
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pt-3 border-t border-[#26170e] text-xs text-[#a88d61] font-serif">
              <span className="flex items-center gap-1.5 whitespace-nowrap">
                <Weight size={14} className="text-[#a88d61] shrink-0" />
                Peso do item: <strong className="text-[#e6ddc5] font-mono">{pesoTotalAcrescentado} kg</strong>
              </span>
              <span className="text-stone-400 text-[11px]">
                {ehProjetil
                  ? `Venda em lotes de ${LOTE_PROJETEIS} unidades — máximo de ${MAX_UNIDADES_PROJETEIS} por compra.`
                  : 'Item vai para o inventário (só afeta a carga se for equipado)'}
              </span>
            </div>
          </div>
        )}

        {/* Mensagens de Alerta ou Sucesso */}
        {origem === 'mercado' && bloqueadoPorEpico && (
          <div className="flex items-center gap-2 p-3 rounded bg-red-950/40 border border-red-800/80 text-red-300 text-xs">
            <Lock size={16} className="flex-shrink-0 text-red-400" />
            <span>Este item pertence ao Arsenal Épico. Apenas personagens autorizados pelo Mestre podem adquiri-lo.</span>
          </div>
        )}

        {origem === 'mercado' && bloqueadoPorArcano && (
          <div className="flex items-center gap-2 p-3 rounded bg-red-950/40 border border-red-800/80 text-red-300 text-xs">
            <Lock size={16} className="flex-shrink-0 text-red-400" />
            <span>Este item pertence ao Mercado Arcano, cujo acesso foi restringido pelo Mestre nesta ficha.</span>
          </div>
        )}

        {origem === 'mercado' && bloqueadoPorCompra && (
          <div className="flex items-center gap-2 p-3 rounded bg-red-950/40 border border-red-800/80 text-red-300 text-xs">
            <Lock size={16} className="flex-shrink-0 text-red-400" />
            <span>Compras bloqueadas pelo Mestre nesta ficha.</span>
          </div>
        )}

        {origem === 'mercado' && esgotado && (
          <div role="status" className="flex items-center gap-2 p-3 rounded bg-[#21150d] border border-[#5a4225] text-[#c5a059] text-xs">
            <Package size={16} className="flex-shrink-0" />
            <span>Esta mercadoria está esgotada para o cliente atual.</span>
          </div>
        )}

        {origem === 'mercado' && !saldoSuficiente && !bloqueadoPorEpico && !bloqueadoPorArcano && !bloqueadoPorCompra && !esgotado && (
          <div className="flex items-center gap-2 p-3 rounded bg-amber-950/40 border border-amber-800/80 text-amber-300 text-xs">
            <AlertCircle size={16} className="flex-shrink-0 text-amber-400" />
            <span>Saldo insuficiente na bolsa do personagem para completar a transação.</span>
          </div>
        )}

        {errorMsg && (
          <div className="flex items-center gap-2 p-3 rounded bg-red-950/40 border border-red-800 text-red-300 text-xs">
            <AlertCircle size={16} className="flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="flex items-center gap-2 p-3 rounded bg-emerald-950/40 border border-emerald-700 text-emerald-300 text-xs">
            <CheckCircle2 size={16} className="flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* ALERTA DE CONFIRMAÇÃO DE DESCARTE (JOGAR FORA DO INVENTÁRIO)
            Fica junto do rodapé, logo acima do botão que o abre: no topo do modal
            ele aparecia fora da área visível quando o conteúdo estava rolado, e o
            clique em "Descartar" parecia não fazer nada. */}
        {origem === 'inventario' && confirmandoDescarte && (
          <div className="p-3 sm:p-3.5 rounded bg-red-950/90 border border-red-700 text-red-200 space-y-2.5 animate-in fade-in">
            <div className="flex items-start gap-2">
              <Trash2 size={16} className="text-red-400 shrink-0 mt-0.5" />
              <div className="text-xs">
                <p className="font-bold font-cinzel text-red-200">Descartar Mercadoria da Mochila?</p>
                <p className="text-stone-300 mt-0.5">
                  {permiteEscolherQuantidade ? (
                    <>
                      Escolha quantas das {unidadesNaMochila} unidades de{' '}
                      <strong className="text-white font-cinzel">"{item.nome}"</strong> deseja jogar fora. Esta ação não poderá ser desfeita.
                    </>
                  ) : (
                    <>
                      Deseja jogar fora <strong className="text-white font-cinzel">"{item.nome}"</strong>? O item será removido do inventário. Esta ação não poderá ser desfeita.
                    </>
                  )}
                </p>
              </div>
            </div>
            {permiteEscolherQuantidade && (
              <div className="flex items-center gap-2 text-xs">
                <label htmlFor="quantidade-descarte-modal" className="font-cinzel text-red-200">Quantidade:</label>
                <input
                  id="quantidade-descarte-modal"
                  type="number"
                  min={1}
                  max={unidadesNaMochila}
                  value={quantidadeDescarte}
                  onChange={(event) => setQuantidadeDescarte(Math.min(unidadesNaMochila, Math.max(1, Math.floor(Number(event.target.value) || 1))))}
                  className="w-20 rounded border border-red-700 bg-[#100d0a] px-2 py-1 text-center text-white focus:outline-none focus:ring-2 focus:ring-red-500"
                />
                <span>de {unidadesNaMochila} un.</span>
              </div>
            )}
            {slotEquipado === 'flecha' && flechasNaAljava > 0 && (
              <label htmlFor="descartar-flechas-aljava" className="flex items-start gap-2 text-xs text-stone-300 cursor-pointer">
                <input
                  id="descartar-flechas-aljava"
                  type="checkbox"
                  checked={descartarFlechasJunto}
                  onChange={(event) => setDescartarFlechasJunto(event.target.checked)}
                  className="mt-0.5 accent-red-500"
                />
                <span>Descartar também as {flechasNaAljava} flechas guardadas na aljava; desmarcada, elas voltam para a mochila.</span>
              </label>
            )}
            <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
              <GothicButton
                variant="secondary"
                size="xs"
                height={32}
                width="auto"
                className="flex-1 sm:flex-initial"
                onClick={() => setConfirmandoDescarte(false)}
                disabled={loading}
                title={loading ? 'Aguarde a operação em andamento' : 'Cancelar descarte'}
                aria-label={loading ? 'Aguarde a operação em andamento' : 'Cancelar descarte'}
              >
                Cancelar
              </GothicButton>
              <GothicButton
                id="btn-confirmar-descarte-modal"
                variant="danger"
                size="xs"
                height={32}
                width="auto"
                className="flex-1 sm:flex-initial"
                onClick={() => handleExecutarDescarte(false)}
                disabled={loading}
                title={loading ? 'Aguarde o descarte em andamento' : 'Confirmar descarte'}
                aria-label={loading ? 'Aguarde o descarte em andamento' : 'Confirmar descarte'}
                icon={<Trash2 size={12} />}
              >
                {loading ? 'Descartando...' : permiteEscolherQuantidade ? `Descartar ${quantidadeDescarte} un.` : 'Confirmar Descarte'}
              </GothicButton>
              {permiteEscolherQuantidade && (
                <GothicButton
                  id="btn-descartar-tudo-modal"
                  variant="danger"
                  size="xs"
                  height={32}
                  width="auto"
                  className="flex-1 sm:flex-initial"
                  onClick={() => handleExecutarDescarte(true)}
                  disabled={loading}
                  title={loading ? 'Aguarde o descarte em andamento' : 'Descartar todas as unidades'}
                  aria-label={loading ? 'Aguarde o descarte em andamento' : 'Descartar todas as unidades'}
                  icon={<Trash2 size={12} />}
                >
                  Descartar tudo
                </GothicButton>
              )}
            </div>
          </div>
        )}

        {/* Rodapé de Ações Contextuais: Inventário vs Mercado */}
        {origem === 'inventario' ? (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-3 pt-3 border-t border-[#3d2a1c]">
            {/* Botão Descartar (Esquerda / Rubi). O espaço de Itens Equipados é mochila,
                então o descarte vale ali; armamento, armadura e montaria pedem desequipar antes. */}
            {(!slotEquipado || slotEquipado.startsWith('itens_equipados:')) && (
              <GothicButton
                id="btn-descartar-item-inventario"
                variant="danger"
                size="sm"
                height={36}
                width="auto"
                className="w-full sm:w-auto"
                onClick={() => setConfirmandoDescarte(true)}
                disabled={loading || confirmandoDescarte}
                title={loading ? 'Aguarde a operação em andamento' : confirmandoDescarte ? 'Confirme ou cancele o descarte aberto' : 'Descartar mercadoria'}
                aria-label={loading ? 'Aguarde a operação em andamento' : confirmandoDescarte ? 'Confirme ou cancele o descarte aberto' : 'Descartar mercadoria'}
                icon={<Trash2 size={13} />}
              >
                Descartar
              </GothicButton>
            )}

            {/* Ações Direitas: Voltar, Desequipar, Consumir e Equipar */}
            <div className="flex items-center justify-end gap-2.5">
              <GothicButton
                variant="secondary"
                size="sm"
                height={36}
                width="auto"
                className="flex-1 sm:flex-initial"
                onClick={(e?: React.MouseEvent) => {
                  e?.stopPropagation();
                  onClose();
                }}
                disabled={loading}
                title={loading ? 'Aguarde a operação em andamento' : 'Voltar ao inventário'}
                aria-label={loading ? 'Aguarde a operação em andamento' : 'Voltar ao inventário'}
              >
                Voltar
              </GothicButton>

              {(() => {
                const mostrarDesequipar = Boolean(slotEquipado && onDesequipar);
                const mostrarConsumir = slotsEquip.tipo === 'consumivel' && Boolean(onConsumir);
                const mostrarEquipar = !slotEquipado && Boolean(onEquipar) && slotsEquip.slotsDisponiveis.length > 0;
                const totalAcoes = Number(mostrarDesequipar) + Number(mostrarConsumir) + Number(mostrarEquipar);
                const variante = (acao: 'desequipar' | 'consumir' | 'equipar') =>
                  mostrarConsumir ? (acao === 'consumir' ? 'primary' : 'secondary') : totalAcoes === 1 ? 'primary' : 'secondary';

                return (
                  <>
                    {mostrarDesequipar && (
                      <GothicButton
                        id="btn-desequipar-item-inventario"
                        variant={variante('desequipar')}
                        size="sm"
                        height={36}
                        width={150}
                        className="flex-1 sm:flex-initial"
                        onClick={handleExecutarDesequipar}
                        disabled={loading}
                        title={loading ? 'Aguarde a operação em andamento' : 'Desequipar esta mercadoria'}
                        aria-label={loading ? 'Aguarde a operação em andamento' : 'Desequipar esta mercadoria'}
                        icon={<Package size={13} />}
                      >
                        {loading ? 'Desequipando...' : 'Desequipar'}
                      </GothicButton>
                    )}
                    {mostrarConsumir && (
                      <GothicButton
                        id="btn-consumir-item-inventario"
                        variant={variante('consumir')}
                        size="sm"
                        height={36}
                        width="auto"
                        className="flex-1 sm:flex-initial"
                        onClick={handleExecutarConsumir}
                        disabled={loading}
                        title={loading ? 'Aguarde o consumo em andamento' : 'Consumir esta mercadoria'}
                        aria-label={loading ? 'Aguarde o consumo em andamento' : 'Consumir esta mercadoria'}
                      >
                        {loading ? 'Consumindo...' : 'Consumir'}
                      </GothicButton>
                    )}
                    {mostrarEquipar && (
                      <GothicButton
                        id="btn-equipar-item-inventario"
                        variant={variante('equipar')}
                        size="sm"
                        height={36}
                        width={150}
                        className="flex-1 sm:flex-initial"
                        onClick={handleExecutarEquipar}
                        disabled={loading}
                        title={loading ? 'Aguarde a operação em andamento' : 'Equipar esta mercadoria'}
                        aria-label={loading ? 'Aguarde a operação em andamento' : 'Equipar esta mercadoria'}
                        icon={<Shield size={13} />}
                      >
                        {loading ? 'Equipando...' : 'Equipar'}
                      </GothicButton>
                    )}
                  </>
                );
              })()}
            </div>
          </div>
        ) : (
          /* Rodapé do Mercado */
          <div className="flex flex-col gap-2.5 pt-3 border-t border-[#3d2a1c] sm:flex-row sm:items-center sm:justify-between sm:gap-3">
            {/* AÇÕES: Cancelar e Confirmar Compra, ancoradas à esquerda */}
            <div className="order-2 flex flex-col-reverse items-stretch gap-2.5 sm:order-1 sm:flex-row sm:items-center sm:gap-3">
              <GothicButton
                variant="secondary"
                size="sm"
                width="auto"
                className="w-full sm:w-auto"
                onClick={onClose}
                disabled={loading}
              >
                Cancelar
              </GothicButton>

              <GothicButton
                variant="primary"
                size="md"
                width={215}
                height={42}
                className="w-full sm:w-auto"
                onClick={handleConfirmar}
                disabled={!podeComprar || loading}
                title={loading ? 'Compra em processamento' : esgotado ? 'Mercadoria esgotada para este cliente' : !podeComprar ? 'Compra indisponível: verifique permissões ou saldo' : 'Confirmar compra'}
                aria-label={loading ? 'Compra em processamento' : esgotado ? 'Mercadoria esgotada para este cliente; compra indisponível' : !podeComprar ? 'Compra indisponível: verifique permissões ou saldo' : 'Confirmar compra'}
                icon={loading ? <Sparkles className="animate-spin" size={15} /> : <Coins size={15} />}
              >
                {loading ? 'Processando...' : 'Confirmar Compra'}
              </GothicButton>
            </div>

            {/* COMPARTILHAR E CARRINHO: ações circulares ancoradas à direita */}
            <div className="order-1 flex items-center gap-2 self-end sm:order-2 sm:self-auto">
              <BotaoCompartilharMercadoria id="btn-compartilhar-item-aberto" item={item} tamanho="detalhes" />
              {onAdicionarAoCarrinho && (
                <button
                  id="btn-adicionar-ao-carrinho"
                  type="button"
                  onClick={handleAdicionarAoCarrinho}
                  disabled={loading || bloqueadoPorEpico || bloqueadoPorArcano || esgotado}
                  className={`w-[30px] h-[30px] rounded-full flex items-center justify-center shrink-0 transition-all ${
                    loading || bloqueadoPorEpico || bloqueadoPorArcano || esgotado
                      ? 'opacity-50 cursor-not-allowed'
                      : 'hover:scale-105 hover:brightness-125 cursor-pointer active:scale-95'
                  }`}
                  style={{
                    background: noCarrinho
                      ? 'linear-gradient(180deg, #4a3413 0%, #2a1d0c 50%, #150e05 100%)'
                      : 'linear-gradient(180deg, #303942 0%, #191f25 50%, #0c0e11 100%)',
                    border: `1px solid ${noCarrinho ? '#c5a059' : '#4a5866'}`,
                    boxShadow: 'inset 0 1.5px 2px rgba(0,0,0,0.95), 0 1px 2px rgba(0,0,0,0.6)',
                  }}
                  title={
                    bloqueadoPorEpico
                      ? 'Arsenal Épico Restrito'
                      : bloqueadoPorArcano
                        ? 'Mercado Arcano Restrito'
                        : esgotado
                          ? 'Mercadoria esgotada para este cliente'
                          : loading
                            ? 'Aguarde o processamento atual'
                            : noCarrinho
                              ? 'Este item já está no carrinho — clique para atualizar a quantidade'
                              : 'Adicionar este item ao carrinho de compras'
                  }
                  aria-label={
                    bloqueadoPorEpico
                      ? 'Arsenal Épico Restrito'
                      : bloqueadoPorArcano
                        ? 'Mercado Arcano Restrito'
                        : esgotado
                          ? 'Mercadoria esgotada para este cliente'
                          : loading
                            ? 'Aguarde o processamento atual'
                            : noCarrinho
                              ? 'Item já está no carrinho de compras'
                              : 'Adicionar item ao carrinho de compras'
                  }
                >
                  <ShoppingCart size={14} className={noCarrinho ? 'text-[#fde68a]' : 'text-[#c5a059]'} />
                </button>
              )}
            </div>
          </div>
        )}

      </div>
    </Modal>
  );
};
