import React from 'react';
import { Crosshair, Package, Shield, Sparkles, Swords } from 'lucide-react';
import type { MercadoItem } from '../../types';
import { GradeRdPecasArmadura, calcularRdPorPeca } from '../GradeRdPecasArmadura';
import { camposDaCategoriaComum } from './camposMercadoComum';
import { TABS_POR_SECAO } from './catalogoMercado';
import { loteDeCompra } from '../../services/mercadoService';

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

/**
 * Os textos dos itens mágicos separam blocos de regras com "|": cada bloco vira
 * um parágrafo, para o efeito longo continuar legível dentro do modal.
 */
const linhasDoTexto = (texto: string): string[] =>
  texto
    .split(/\r?\n|\|/)
    .map((linha) => linha.trim())
    .filter((linha) => linha.length > 0);

export interface AtributosDoItemProps {
  item: MercadoItem;
}

/**
 * Atributos técnicos de uma mercadoria (dano, RD, peso, preço, efeitos…).
 * É somente leitura e vive em um único lugar porque a vitrine do item e a tela
 * de compra mostram exatamente os mesmos campos, com o mesmo desenho.
 */
export const AtributosDoItem: React.FC<AtributosDoItemProps> = ({ item }) => {
  const ehProjetil = loteDeCompra(item) > 1;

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

  return (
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
  );
};

export default AtributosDoItem;
