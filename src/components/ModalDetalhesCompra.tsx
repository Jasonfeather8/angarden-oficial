import React, { useState, useEffect } from 'react';
import { MercadoItem, FichaCompleta } from '../types';
import { Modal } from './Modal';
import { GothicButton } from './GothicButton';
import { ItemIconVisual } from './ItemIconVisual';
import { GradeRdPecasArmadura, calcularRdPorPeca } from './GradeRdPecasArmadura';
import {
  detectarSlotEquipado,
  determinarSlotsEquipamento,
  OpcoesDescarteItem,
  quantidadeNaAljava,
  unidadesDescartaveisDoItem,
  DesfechoConsumo,
} from '../services/inventarioService';
import { loteDeCompra, custoDaCompra, LOTE_PROJETEIS, MAX_UNIDADES_PROJETEIS } from '../services/mercadoService';
import { Coins, Weight, Shield, Swords, Sparkles, AlertCircle, CheckCircle2, Lock, Edit3, Trash2, Crosshair, Package, ShoppingCart } from 'lucide-react';
import { camposDaCategoriaComum } from './mercado/camposMercadoComum';
import { TABS_POR_SECAO } from './mercado/catalogoMercado';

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

const valorDetalhe = (value: string | number | undefined | null): string => {
  if (value === undefined || value === null || (typeof value === 'string' && value.trim() === '')) {
    return '-';
  }
  return String(value);
};

/**
 * Rótulos do Mercado Arcano com texto corrido: ocupam a largura inteira do modal
 * em blocos próprios, em vez de caixas curtas na grade de atributos.
 */
const CAMPOS_ARCADOS_TEXTO = ['Efeitos', 'Consequência', 'Dependência'];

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
 * Os textos dos itens mágicos separam blocos de regras com "|": cada bloco vira
 * um parágrafo, para o efeito longo continuar legível dentro do modal.
 */
const linhasDoTexto = (texto: string): string[] =>
  texto
    .split(/\r?\n|\|/)
    .map((linha) => linha.trim())
    .filter((linha) => linha.length > 0);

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
    setQuantidade(item && loteDeCompra(item) > 1 ? LOTE_PROJETEIS : 1);
  }, [item, isOpen]);

  if (!item) return null;

  const lote = loteDeCompra(item);
  const ehProjetil = lote > 1;
  const custoTotal = custoDaCompra(item, quantidade);
  const pesoTotalAcrescentado = Number(((item.peso || 0) * quantidade).toFixed(2));
  const saldoSuficiente = saldoAtual >= custoTotal;
  const bloqueadoPorEpico = item.is_epico && !temPermissaoEpica;
  const bloqueadoPorArcano = Boolean(item.categoria?.startsWith('arcano_')) && !temPermissaoArcano;
  const bloqueadoPorCompra = !temPermissaoCompra;
  const podeComprar = saldoSuficiente && !bloqueadoPorEpico && !bloqueadoPorArcano && !bloqueadoPorCompra && quantidade > 0;

  const isArmadura =
    item.categoria === 'mercado_armaduras' ||
    (item.categoria !== 'mercado_ld' &&
      item.categoria !== 'mercado_progeteis' &&
      item.categoria !== 'mercado_arremesso' &&
      item.categoria !== 'mercado_armas' &&
      item.categoria !== 'mercado_acessorios' &&
      item.categoria !== 'mercado_geral' &&
      (item.rd_por_peca !== undefined ||
        (item.rd_base !== undefined && item.rd_base > 0 && !item.dano) ||
        Boolean(item.pecas && (item.pecas.toLowerCase().includes('peça') || /^\d+$/.test(item.pecas.trim())))));

  const isEscudo =
    item.categoria === 'mercado_acessorios' ||
    item.categoria === 'mercado_escudos' ||
    item.icone_tipo === 'shield' ||
    item.icone_tipo === 'shield_tower' ||
    Boolean(
      item.tipo &&
        ['broquel', 'rodado', 'targe', 'micênico', 'micenico', 'greco', 'heather', 'torre', 'gothic', 'pipa', 'pavise', 'golem', 'dragão', 'dragao'].includes(
          item.tipo.toLowerCase()
        )
    );
  const isArcano = item.categoria.startsWith('arcano_');
  const camposComum = camposDaCategoriaComum(item.categoria);
  const isMercadoComum = camposComum.length > 0;
  const rotuloCategoriaComum = TABS_POR_SECAO.comum.find((tab) => tab.id === item.categoria)?.label ?? 'Mercado Comum';
  const ehBumerangue = item.categoria === 'mercado_ld' && (item.subcategoria === 'Bumerangue' || item.tipo === 'Bumerangue');

  const getNumeroPecas = (): number | string => {
    if (item.pecas) {
      const match = String(item.pecas).match(/\d+/);
      if (match) return match[0];
    }
    const cat = `${item.tipo || ''} ${item.subcategoria || ''} ${item.nome || ''}`.toLowerCase();
    if (cat.includes('pesad')) return 8;
    if (cat.includes('méd') || cat.includes('med')) return 6;
    if (cat.includes('leve')) return 4;
    return 8;
  };

  const rdArmadura =
    item.rd_por_peca ||
    calcularRdPorPeca(item.rd_base || 0, item.tipo || item.subcategoria);

  // A descrição/informações já aparecem no resumo do topo do modal: aqui ficam
  // apenas os atributos técnicos e os textos próprios do item.
  const camposArcanos = isArcano
    ? [
        { label: 'Peso', value: valorDetalhe(item.peso) === '-' ? '-' : `${valorDetalhe(item.peso)} kg` },
        ...(item.categoria === 'arcano_consumiveis'
          ? [
              { label: 'Alcance', value: valorDetalhe(item.alcance) },
              { label: 'Duração', value: valorDetalhe(item.duracao) },
              { label: 'Efeitos', value: valorDetalhe(item.efeito_completo || item.efeito) },
            ]
          : item.categoria === 'arcano_pocoes'
          ? [
              { label: 'Efeitos', value: valorDetalhe(item.efeito_completo || item.efeito) },
              { label: 'Consequência', value: valorDetalhe(item.consequencia) },
            ]
          : item.categoria === 'arcano_chapeus'
          ? [
              { label: 'Material', value: valorDetalhe(item.material) },
              { label: 'Ativação', value: valorDetalhe(item.ativacao) },
              { label: 'Efeitos', value: valorDetalhe(item.efeito_completo || item.efeito) },
            ]
          : item.categoria === 'arcano_aneis'
          ? [
              { label: 'Ativação', value: valorDetalhe(item.ativacao) },
              { label: 'Uso', value: valorDetalhe(item.uso) },
              { label: 'Gasto', value: valorDetalhe(item.gasto) },
              { label: 'Carga', value: valorDetalhe(item.carga) },
              { label: 'LR', value: valorDetalhe(item.lr) },
              { label: 'Efeitos', value: valorDetalhe(item.efeito_completo || item.efeito) },
            ]
          : item.categoria === 'arcano_cajados'
          ? [
              { label: 'Carga', value: valorDetalhe(item.carga) },
              { label: 'Poder', value: valorDetalhe(item.poder) },
              { label: 'Recarga', value: valorDetalhe(item.recarga) },
              { label: 'Efeitos', value: valorDetalhe(item.efeito_completo || item.efeito) },
            ]
          : item.categoria === 'arcano_vestimentas'
          ? [
              { label: 'RM', value: valorDetalhe(item.rm) },
              { label: 'RD', value: item.rd_base ? valorDetalhe(item.rd_base) : '-' },
              { label: 'Gasto', value: valorDetalhe(item.gasto) },
              { label: 'Carga', value: valorDetalhe(item.carga) },
              { label: 'LR', value: valorDetalhe(item.lr) },
              { label: 'Efeitos', value: valorDetalhe(item.efeito_completo || item.efeito) },
            ]
          : item.categoria === 'arcano_colares'
          ? [
              { label: 'Dependência', value: valorDetalhe(item.dependencia) },
              { label: 'Efeitos', value: valorDetalhe(item.efeito_completo || item.efeito) },
            ]
          : item.categoria === 'arcano_gemas'
          ? [
              { label: 'Tipo', value: valorDetalhe(item.subcategoria || item.tipo) },
              { label: 'Efeitos', value: valorDetalhe(item.efeito_completo || item.efeito) },
            ]
          : [
              { label: 'Uso', value: valorDetalhe(item.uso) },
              { label: 'Efeitos', value: valorDetalhe(item.efeito_completo || item.efeito) },
            ]),
        { label: 'Preço', value: valorDetalhe(item.preco) === '-' ? '-' : `${valorDetalhe(item.preco)} Moedas` },
      ]
    : [];

  const camposArcanosCurto = camposArcanos.filter(
    (campo) => !CAMPOS_ARCADOS_TEXTO.includes(campo.label) && campo.value !== '-'
  );
  const camposArcanosTexto = camposArcanos.filter(
    (campo) => CAMPOS_ARCADOS_TEXTO.includes(campo.label) && campo.value !== '-'
  );

  const handleIncrement = () => {
    setQuantidade((prev) => (ehProjetil ? Math.min(MAX_UNIDADES_PROJETEIS, prev + LOTE_PROJETEIS) : prev + 1));
    setErrorMsg(null);
  };

  const handleDecrement = () => {
    setQuantidade((prev) => (ehProjetil ? Math.max(LOTE_PROJETEIS, prev - LOTE_PROJETEIS) : prev > 1 ? prev - 1 : 1));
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

        {/* Grade de Atributos Técnicos com Nomes Padronizados e Alinhamento Coeso */}
        <div className="space-y-2.5">
          <h4 className="text-xs uppercase tracking-widest text-[#a88d61] font-cinzel font-semibold flex items-center gap-1.5">
            {isMercadoComum ? (
              <Package size={14} className="text-[#a88d61]" />
            ) : isArcano ? (
              <Sparkles size={14} className="text-[#a88d61]" />
            ) : isEscudo || isArmadura || item.categoria === 'mercado_escudos' ? (
              <Shield size={14} className="text-[#a88d61]" />
            ) : item.categoria === 'mercado_ld' || item.tensao !== undefined ? (
              <Crosshair size={14} className="text-[#a88d61]" />
            ) : (
              <Swords size={14} className="text-[#a88d61]" />
            )}
            {isMercadoComum
              ? `Atributos da Mercadoria (${rotuloCategoriaComum})`
              : isArcano
              ? 'Atributos do Item Mágico (Mercado Arcano)'
              : `Atributos Técnicos do Equipamento ${isEscudo ? '(Escudo)' : isArmadura ? '(Armadura)' : ''}`}
          </h4>

          {isArcano ? (
            <div className="space-y-2.5">
              {camposArcanosCurto.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                  {camposArcanosCurto.map((campo) => (
                    <div key={campo.label} className="bg-[#120d09]/90 border border-[#3d2a1c] p-2.5 rounded flex flex-col justify-center min-h-[58px]">
                      <span className="text-[#a88d61] block text-[10.5px] uppercase font-cinzel tracking-wider font-semibold">
                        {campo.label}
                      </span>
                      <span className="text-[#e6ddc5] font-serif text-xs break-words">
                        {campo.value}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Textos corridos do item mágico: bloco inteiro, na largura total */}
              {camposArcanosTexto.map((campo) => (
                <div key={campo.label} className="bg-[#140e0a] border border-[#4a311d] p-3.5 rounded space-y-1.5">
                  <span className="text-[#c5a059] font-cinzel font-bold uppercase tracking-wider text-[10.5px] flex items-center gap-1.5">
                    <Sparkles size={13} className="text-[#c5a059]" />
                    {campo.label}
                  </span>
                  <div className="space-y-1.5">
                    {linhasDoTexto(campo.value).map((linha, indice) => (
                      <p
                        key={`${campo.label}-${indice}`}
                        className="text-[#dcd1ba] font-serif text-[12.5px] sm:text-[13px] leading-relaxed break-words"
                      >
                        {linha}
                      </p>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : isMercadoComum ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              {camposComum.filter((campo) => campo.chave !== 'efeito').map((campo) => (
                <div key={String(campo.chave)} className="bg-[#120d09]/90 border border-[#3d2a1c] p-2.5 rounded flex flex-col justify-center min-h-[58px]">
                  <span className="text-[#a88d61] block text-[10.5px] uppercase font-cinzel tracking-wider font-semibold">
                    {campo.label}
                  </span>
                  <span className="text-[#e6ddc5] font-mono font-bold text-sm">
                    {valorDetalhe(item[campo.chave])}
                    {campo.unidade && valorDetalhe(item[campo.chave]) !== '-' ? ` ${campo.unidade}` : ''}
                  </span>
                </div>
              ))}
              <div className="bg-[#120d09]/90 border border-[#3d2a1c] p-2.5 rounded flex flex-col justify-center min-h-[58px]">
                <span className="text-[#a88d61] block text-[10.5px] uppercase font-cinzel tracking-wider font-semibold">Preço</span>
                <span className="text-[#e6ddc5] font-mono font-bold text-sm">{item.preco} Moedas</span>
              </div>
            </div>
          ) : isEscudo ? (
            /* ATRIBUTOS EXCLUSIVOS DE ESCUDOS: Tipo | Peso | RD | Material | Preço */
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              {/* 1. Tipo (Subcategoria) */}
              <div className="bg-[#120d09]/90 border border-[#3d2a1c] p-2.5 rounded flex flex-col justify-center min-h-[58px]">
                <span className="text-[#a88d61] block text-[10.5px] uppercase font-cinzel tracking-wider font-semibold">
                  Tipo
                </span>
                <span className="text-[#e6ddc5] font-cinzel font-semibold text-xs truncate block" title={item.tipo || item.subcategoria || 'Escudo'}>
                  {item.tipo || item.subcategoria || 'Escudo'}
                </span>
              </div>

              {/* 2. Peso */}
              <div className="bg-[#120d09]/90 border border-[#3d2a1c] p-2.5 rounded flex flex-col justify-center min-h-[58px]">
                <span className="text-[#a88d61] block text-[10.5px] uppercase font-cinzel tracking-wider font-semibold">
                  Peso
                </span>
                <span className="text-[#e6ddc5] font-mono font-bold text-sm">
                  {item.peso} kg
                </span>
              </div>

              {/* 3. RD (Redução de Dano) */}
              <div className="bg-[#120d09]/90 border border-[#3d2a1c] p-2.5 rounded flex flex-col justify-center min-h-[58px]">
                <span className="text-[#a88d61] block text-[10.5px] uppercase font-cinzel tracking-wider font-semibold">
                  RD
                </span>
                <span className="font-mono font-bold text-sm text-[#e6ddc5]">
                  {item.rd_base !== undefined ? (item.rd_base > 0 ? `+${item.rd_base}` : `${item.rd_base}`) : '—'}
                </span>
              </div>

              {/* 4. Material */}
              <div className="bg-[#120d09]/90 border border-[#3d2a1c] p-2.5 rounded flex flex-col justify-center min-h-[58px]">
                <span className="text-[#a88d61] block text-[10.5px] uppercase font-cinzel tracking-wider font-semibold">
                  Material
                </span>
                <span className="text-[#e6ddc5] font-cinzel font-semibold text-xs truncate block" title={item.material || 'Comum'}>
                  {item.material || 'Comum'}
                </span>
              </div>

              {/* 5. Preço */}
              <div className="bg-[#120d09]/90 border border-[#3d2a1c] p-2.5 rounded flex flex-col justify-center min-h-[58px]">
                <span className="text-[#a88d61] block text-[10.5px] uppercase font-cinzel tracking-wider font-semibold">
                  Preço
                </span>
                <span className="text-[#e6ddc5] font-mono font-bold text-sm">
                  {item.preco} Moedas
                </span>
              </div>
            </div>
          ) : (
            /* Grid Simétrica 3x2 para outras categorias (Armas, Armaduras, Longa Distância) */
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
              {/* 1. Tensão (para Longa Distância) / RD (para armaduras) / Dano (para armas corpo a corpo) */}
              <div className="bg-[#120d09]/90 border border-[#3d2a1c] p-2.5 rounded flex flex-col justify-center min-h-[58px]">
                <span className="text-[#a88d61] block text-[10.5px] uppercase font-cinzel tracking-wider font-semibold">
                  {isArmadura
                    ? 'RD'
                    : ehBumerangue
                    ? 'Dano'
                    : item.categoria === 'mercado_ld' || item.tensao !== undefined
                    ? 'Tensão'
                    : 'Dano'}
                </span>
                <span className="font-mono font-bold text-sm text-[#e6ddc5]">
                  {isArmadura
                    ? (item.rd_base !== undefined ? (item.rd_base > 0 ? `+${item.rd_base}` : `${item.rd_base}`) : '—')
                    : ehBumerangue
                    ? (item.dano || '—')
                    : item.categoria === 'mercado_ld' || item.tensao !== undefined
                    ? (item.tensao !== undefined && item.tensao !== '' ? `${item.tensao}` : item.dano || '—')
                    : (item.dano !== undefined && item.dano !== ''
                        ? (item.prec !== undefined ? `${item.dano} (Prec ${item.prec})` : item.dano)
                        : '—')}
                </span>
              </div>

              {/* 2. Precisão (exceto para bumerangues) / Ponta (para projéteis) / Resistência */}
              <div className="bg-[#120d09]/90 border border-[#3d2a1c] p-2.5 rounded flex flex-col justify-center min-h-[58px]">
                <span className="text-[#a88d61] block text-[10.5px] uppercase font-cinzel tracking-wider font-semibold">
                  {item.categoria === 'mercado_progeteis' ? 'Ponta' : item.prec !== undefined && !ehBumerangue ? 'Precisão' : 'Resistencia'}
                </span>
                <span className="text-[#e6ddc5] font-mono font-bold text-sm">
                  {item.categoria === 'mercado_progeteis'
                    ? (item.ponta?.trim() || '—')
                    : item.prec !== undefined && !ehBumerangue
                    ? `${item.prec}`
                    : (item.resist !== undefined ? item.resist : '—')}
                </span>
              </div>

              {/* 3. Tipo */}
              <div className="bg-[#120d09]/90 border border-[#3d2a1c] p-2.5 rounded flex flex-col justify-center min-h-[58px]">
                <span className="text-[#a88d61] block text-[10.5px] uppercase font-cinzel tracking-wider font-semibold">
                  Tipo
                </span>
                <span className="text-[#e6ddc5] font-cinzel font-semibold text-xs truncate block" title={item.tipo || item.subcategoria || ''}>
                  {item.tipo || item.subcategoria || (item.categoria === 'mercado_ld' ? 'Longa Distância' : '—')}
                </span>
              </div>

              {/* 4. Peso */}
              <div className="bg-[#120d09]/90 border border-[#3d2a1c] p-2.5 rounded flex flex-col justify-center min-h-[58px]">
                <span className="text-[#a88d61] block text-[10.5px] uppercase font-cinzel tracking-wider font-semibold">
                  Peso
                </span>
                <span className="text-[#e6ddc5] font-mono font-bold text-sm">
                  {item.peso} kg
                </span>
              </div>

              {/* 5. Preço */}
              <div className="bg-[#120d09]/90 border border-[#3d2a1c] p-2.5 rounded flex flex-col justify-center min-h-[58px]">
                <span className="text-[#a88d61] block text-[10.5px] uppercase font-cinzel tracking-wider font-semibold">
                  {ehProjetil ? 'Preço (dúzia)' : 'Preço'}
                </span>
                <span className="text-[#e6ddc5] font-mono font-bold text-sm">
                  {item.preco} Moedas
                </span>
              </div>

              {/* 6. Material */}
              <div className="bg-[#120d09]/90 border border-[#3d2a1c] p-2.5 rounded flex flex-col justify-center min-h-[58px]">
                <span className="text-[#a88d61] block text-[10.5px] uppercase font-cinzel tracking-wider font-semibold">
                  Material
                </span>
                <span className="text-[#e6ddc5] font-cinzel font-semibold text-xs truncate block" title={item.material || 'Comum'}>
                  {item.material || 'Comum'}
                </span>
              </div>
            </div>
          )}

          {/* Grade de 8 Peças de RD para Armaduras */}
          {!isArcano && isArmadura && (
            <div className="bg-[#100d0a] border border-[#3d2a1c] p-3 rounded space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] uppercase font-cinzel tracking-wider text-[#c5a059] font-bold flex items-center gap-1.5">
                  <Shield size={13} className="text-[#c5a059]" />
                  Redução de Dano (RD) por Peça
                </span>
                <span className="text-[9.5px] text-stone-400 font-sans italic">
                  {getNumeroPecas()} peças protegidas
                </span>
              </div>
              <GradeRdPecasArmadura rdPorPeca={rdArmadura} />
            </div>
          )}

          {/* Efeitos */}
          {!isArcano && (item.efeito_completo || item.efeito) && (
            <div className="bg-[#140e0a] border border-[#4a311d] p-3 rounded text-xs space-y-1.5">
              <span className="text-[#c5a059] font-cinzel font-bold uppercase tracking-wider text-[10.5px] flex items-center gap-1.5">
                <Sparkles size={13} className="text-[#c5a059]" />
                Efeitos
              </span>
              <p className="text-[#dcd1ba] font-serif leading-relaxed text-xs">
                {item.efeito_completo || item.efeito}
              </p>
            </div>
          )}
        </div>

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
            {/* Seletor de Quantidade */}
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs uppercase tracking-wider text-[#a88d61] font-cinzel font-semibold">Quantidade:</span>
              <div className="flex items-center bg-[#0a0705] border border-[#4a3322] rounded overflow-hidden shrink-0">
                <button
                  type="button"
                  onClick={handleDecrement}
                  disabled={ehProjetil ? quantidade <= LOTE_PROJETEIS : quantidade <= 1}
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
                  disabled={ehProjetil && quantidade >= MAX_UNIDADES_PROJETEIS}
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

        {origem === 'mercado' && !saldoSuficiente && !bloqueadoPorEpico && !bloqueadoPorArcano && !bloqueadoPorCompra && (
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
                width={245}
                className="w-full sm:w-auto"
                onClick={handleConfirmar}
                disabled={!podeComprar || loading}
                icon={loading ? <Sparkles className="animate-spin" size={15} /> : <Coins size={15} />}
              >
                {loading ? 'Processando...' : 'Confirmar Compra'}
              </GothicButton>
            </div>

            {/* CARRINHO: apenas o ícone, em botão circular, ancorado à direita */}
            {onAdicionarAoCarrinho && (
              <button
                id="btn-adicionar-ao-carrinho"
                type="button"
                onClick={handleAdicionarAoCarrinho}
                disabled={loading || bloqueadoPorEpico || bloqueadoPorArcano}
                className={`order-1 self-end sm:order-2 sm:self-auto w-10 h-10 rounded-full flex items-center justify-center shrink-0 transition-all ${
                  loading || bloqueadoPorEpico || bloqueadoPorArcano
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
                      : noCarrinho
                        ? 'Este item já está no carrinho — clique para atualizar a quantidade'
                        : 'Adicionar este item ao carrinho de compras'
                }
                aria-label={
                  bloqueadoPorEpico
                    ? 'Arsenal Épico Restrito'
                    : bloqueadoPorArcano
                      ? 'Mercado Arcano Restrito'
                      : noCarrinho
                        ? 'Item já está no carrinho de compras'
                        : 'Adicionar item ao carrinho de compras'
                }
              >
                <ShoppingCart size={17} className={noCarrinho ? 'text-[#fde68a]' : 'text-[#c5a059]'} />
              </button>
            )}
          </div>
        )}

      </div>
    </Modal>
  );
};
