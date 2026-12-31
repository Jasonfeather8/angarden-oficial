import React, { useEffect, useRef, useState } from 'react';
import { Coins, Crown, Download, ImageDown, Package, ScrollText, Sparkles, Wand2 } from 'lucide-react';
import { Modal } from '../Modal';
import { ItemIconVisual } from '../ItemIconVisual';
import { ToolbarButton } from '../ui/ToolbarButton';
import { AtributosDoItem } from './AtributosDoItem';
import { paletaDoItem } from './temaDoItem';
import { TABS_POR_SECAO } from './catalogoMercado';
import { capturarSvgDoElemento, exportarArteOrnamentada, exportarCardDoItem } from '../../utils/exportarCardDoItem';
import type { MercadoItem } from '../../types';

export interface ModalInfoDoItemProps {
  isOpen: boolean;
  onClose: () => void;
  item: MercadoItem | null;
}

/** Partículas astrais do Mercado Arcano: posições fixas, sem sorteio a cada render. */
const ESTRELAS = [
  { top: '10%', left: '8%', tamanho: 3, atraso: '0s' },
  { top: '22%', left: '88%', tamanho: 4, atraso: '0.6s' },
  { top: '62%', left: '5%', tamanho: 2, atraso: '1.2s' },
  { top: '78%', left: '92%', tamanho: 3, atraso: '0.3s' },
  { top: '40%', left: '94%', tamanho: 2, atraso: '1.6s' },
  { top: '88%', left: '16%', tamanho: 2, atraso: '0.9s' },
];

const ROTULOS_DA_CATEGORIA = Object.values(TABS_POR_SECAO)
  .flat()
  .reduce<Record<string, string>>((mapa, tab) => {
    mapa[tab.id] = tab.label;
    return mapa;
  }, {});

/**
 * Vitrine da mercadoria: arte em destaque, atributos técnicos completos e a
 * exportação do card. É somente leitura — nada aqui compra, edita ou equipa.
 */
export const ModalInfoDoItem: React.FC<ModalInfoDoItemProps> = ({ isOpen, onClose, item }) => {
  const palcoRef = useRef<HTMLDivElement>(null);
  const [exportando, setExportando] = useState<'card' | 'arte' | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    setAviso(null);
    setExportando(null);
  }, [item?.id]);

  if (!item) return null;

  const paleta = paletaDoItem(item);
  const rotuloCategoria = ROTULOS_DA_CATEGORIA[item.categoria];
  const subcategoria = item.subcategoria && item.subcategoria !== rotuloCategoria ? item.subcategoria : undefined;
  const textoDeFundo = item.citacao || item.informacoes || item.descricao;
  const iconeDoTema =
    paleta.particulas === 'raios' ? <Crown className="w-5 h-5" style={{ color: paleta.acento }} /> : paleta.particulas === 'estrelas' ? <Wand2 className="w-5 h-5" style={{ color: paleta.acento }} /> : <Package className="w-5 h-5" style={{ color: paleta.acento }} />;

  const exportar = async (formato: 'card' | 'arte') => {
    if (exportando) return;
    setExportando(formato);
    setAviso(null);
    try {
      const arte = {
        nome: item.nome,
        paleta,
        imagemUrl: item.imagem_url,
        // O ícone da tela entra como reserva: sem ele, um item sem arte (ou com a
        // arte ilegível) sairia só com a runa gravada no palco.
        svgDoIcone: capturarSvgDoElemento(palcoRef.current),
      };
      const resultado = formato === 'card' ? await exportarCardDoItem(arte) : await exportarArteOrnamentada(arte);
      setAviso(
        resultado.semArte
          ? 'O item não trouxe arte legível: o arquivo saiu com o símbolo do sistema.'
          : `Arquivo salvo: ${resultado.arquivo}`
      );
    } catch (erro) {
      setAviso(erro instanceof Error ? erro.message : 'Não foi possível gerar o arquivo.');
    } finally {
      setExportando(null);
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      maxWidth="max-w-[760px]"
      title={
        <div className="flex items-center gap-2 text-[#e6ddc5]">
          {iconeDoTema}
          <span>{item.nome}</span>
        </div>
      }
      subtitle={`Vitrine da Mercadoria — ${paleta.rotuloSecao}`}
    >
      <div id="modal-info-do-item" className="space-y-4 text-[#dcd1ba]">
        {/* PALCO DA ARTE: fundo, ornamentos e o nome em destaque */}
        <div
          className="relative overflow-hidden rounded-xs"
          style={{
            background: `linear-gradient(165deg, ${paleta.fundoAlto} 0%, ${paleta.fundoBaixo} 100%)`,
            border: `2px solid ${paleta.bordaExterna}`,
            boxShadow: `0 12px 30px rgba(0,0,0,0.75), inset 0 0 50px ${paleta.halo}`,
          }}
        >
          {/* Luz central atrás da arte */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0"
            style={{
              background: `radial-gradient(circle at 50% 32%, ${paleta.halo} 0%, rgba(0,0,0,0) 62%)`,
            }}
          />
          {paleta.haloSecundario && (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-0"
              style={{
                background: `radial-gradient(circle at 86% 84%, ${paleta.haloSecundario} 0%, rgba(0,0,0,0) 55%)`,
              }}
            />
          )}

          {/* Ornamentos do tema */}
          {paleta.particulas === 'estrelas' && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              {ESTRELAS.map((estrela) => (
                <span
                  key={`${estrela.top}-${estrela.left}`}
                  className="absolute rounded-full animate-pulse"
                  style={{
                    top: estrela.top,
                    left: estrela.left,
                    width: estrela.tamanho,
                    height: estrela.tamanho,
                    background: paleta.acento,
                    boxShadow: `0 0 8px ${paleta.acento}`,
                    animationDelay: estrela.atraso,
                  }}
                />
              ))}
            </div>
          )}
          {paleta.particulas === 'raios' && (
            <div aria-hidden="true" className="pointer-events-none absolute inset-0">
              <span
                className="absolute -top-16 left-1/2 h-40 w-40 -translate-x-1/2 rounded-full opacity-40 blur-2xl"
                style={{ background: paleta.acento }}
              />
              <span
                className="absolute -bottom-20 -right-10 h-48 w-48 rounded-full opacity-25 blur-3xl"
                style={{ background: paleta.filete }}
              />
            </div>
          )}

          {/* Filete interno da moldura */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-[7px] rounded-xs"
            style={{ border: `1px solid ${paleta.filete}`, opacity: 0.45 }}
          />

          <div className="relative px-4 pt-6 pb-5 sm:px-8 sm:pt-8">
            {/* ARTE DO ITEM */}
            <div className="relative mx-auto aspect-square w-full max-w-[280px] sm:max-w-[340px]">
              <div
                className="absolute inset-0 rounded-xs"
                style={{
                  background: 'linear-gradient(135deg, #3a4550 0%, #20272f 50%, #11151a 100%)',
                  border: `2px solid ${paleta.bordaExterna}`,
                  boxShadow: `0 8px 22px rgba(0,0,0,0.85), inset 0 1px 1px rgba(255,255,255,0.18), 0 0 26px ${paleta.halo}`,
                  padding: '4px',
                }}
              >
                <div
                  className="relative w-full h-full rounded-xs overflow-hidden flex items-center justify-center"
                  style={{
                    border: `1px solid ${paleta.filete}`,
                    background: 'radial-gradient(circle at center, #232c35 0%, #0d1115 100%)',
                  }}
                >
                  <div ref={palcoRef} className="w-full h-full flex items-center justify-center">
                    <ItemIconVisual type={item.icone_tipo} imageUrl={item.imagem_url} className="w-full h-full object-cover" />
                  </div>
                  <div className="pointer-events-none absolute inset-0 shadow-[inset_0_0_18px_rgba(0,0,0,0.85)]" />
                  <div className="absolute top-0 right-0 w-2.5 h-2.5 border-t border-r pointer-events-none" style={{ borderColor: paleta.acento }} />
                  <div className="absolute bottom-0 left-0 w-2.5 h-2.5 border-b border-l pointer-events-none" style={{ borderColor: paleta.acento }} />
                  <div className="absolute bottom-0 right-0 w-2.5 h-2.5 border-b border-r pointer-events-none" style={{ borderColor: paleta.acento }} />
                </div>
              </div>

              {/* MEDALHÃO DO NÍVEL */}
              <span
                className="absolute -top-2 -left-2 z-20 w-8 h-8 rounded-full flex items-center justify-center font-cinzel text-[13px] font-bold"
                style={{
                  background: `linear-gradient(180deg, ${paleta.medalhaoFundo} 0%, #0d0f12 100%)`,
                  border: `1px solid ${paleta.medalhaoBorda}`,
                  color: paleta.medalhaoTexto,
                  boxShadow: '0 2px 6px rgba(0,0,0,0.95), inset 0 1px 0 rgba(255,255,255,0.2)',
                }}
                title={paleta.rotuloNivel}
              >
                {paleta.simboloNivel}
              </span>
            </div>

            {/* NOME, ORIGEM E PREÇO */}
            <div className="mt-5 text-center">
              <h3
                className="font-cinzel text-lg sm:text-2xl font-bold tracking-[0.08em] uppercase"
                style={{ color: paleta.titulo, textShadow: '0 2px 8px rgba(0,0,0,0.9)' }}
              >
                {item.nome}
              </h3>

              <div
                aria-hidden="true"
                className="mx-auto mt-3 flex w-full max-w-[320px] items-center gap-2"
              >
                <span className="h-px flex-1" style={{ background: `linear-gradient(to right, transparent, ${paleta.filete})` }} />
                <span className="h-1.5 w-1.5 rotate-45" style={{ background: paleta.acento }} />
                <span className="h-px flex-1" style={{ background: `linear-gradient(to left, transparent, ${paleta.filete})` }} />
              </div>

              <p
                className="mt-3 text-[10px] sm:text-[11px] font-cinzel uppercase tracking-[0.18em]"
                style={{ color: paleta.subtitulo }}
              >
                {[rotuloCategoria, subcategoria, item.material].filter(Boolean).join(' • ')}
              </p>

              <div
                className="mt-3 inline-flex items-center gap-1.5 rounded px-3 py-1"
                style={{ background: paleta.placaFundo, border: `1px solid ${paleta.placaBorda}` }}
              >
                <Coins size={14} style={{ color: paleta.acento }} />
                <span className="font-mono text-sm font-bold" style={{ color: paleta.titulo }}>
                  {item.preco} Moedas
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* ATRIBUTOS TÉCNICOS — os mesmos campos da tela de compra */}
        <AtributosDoItem item={item} />

        {/* CITAÇÃO / INFORMAÇÕES DO CATÁLOGO */}
        {textoDeFundo && (
          <div className="rounded border border-[#2d1e13] bg-[#0d0a07] p-3.5 space-y-1.5">
            <span className="text-[#c5a059] font-cinzel font-bold uppercase tracking-wider text-[10.5px] flex items-center gap-1.5">
              <ScrollText size={13} className="text-[#c5a059]" />
              Sobre a Mercadoria
            </span>
            <p className="text-xs text-stone-300 font-serif leading-relaxed italic">"{textoDeFundo}"</p>
          </div>
        )}

        {item.requisitos && (
          <div className="rounded border border-[#3d2a1c] bg-[#120d09]/90 p-3 text-xs">
            <span className="text-[#a88d61] block text-[10.5px] uppercase font-cinzel tracking-wider font-semibold">Requisitos</span>
            <span className="text-[#e6ddc5] font-serif">{item.requisitos}</span>
          </div>
        )}

        {/* RODAPÉ: EXPORTAÇÃO DO CARD */}
        <div className="flex flex-col gap-2.5 border-t border-[#3d2a1c] pt-3 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
          <p className="text-[10.5px] font-serif text-[#a88d61] sm:max-w-[320px]">
            O card sai com a arte, o nome e os ornamentos do sistema — sem os atributos.
          </p>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <ToolbarButton
              id="btn-baixar-arte-do-item"
              variant="secondary"
              icon={<ImageDown size={13} />}
              onClick={() => { void exportar('arte'); }}
              disabled={Boolean(exportando)}
              title="Baixar só a arte com os ornamentos, sem o nome"
            >
              {exportando === 'arte' ? 'Gerando…' : 'Baixar imagem'}
            </ToolbarButton>
            <ToolbarButton
              id="btn-exportar-card-do-item"
              variant="primary"
              icon={exportando === 'card' ? <Sparkles size={13} className="animate-spin" /> : <Download size={13} />}
              onClick={() => { void exportar('card'); }}
              disabled={Boolean(exportando)}
              title="Exportar o card com a arte e o nome do item"
            >
              {exportando === 'card' ? 'Gerando…' : 'Exportar card'}
            </ToolbarButton>
          </div>
        </div>

        {aviso && (
          <p role="status" aria-live="polite" className="text-[11px] font-serif text-amber-300/90">
            {aviso}
          </p>
        )}
      </div>
    </Modal>
  );
};

export default ModalInfoDoItem;
