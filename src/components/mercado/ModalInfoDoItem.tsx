import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Loader2, X } from 'lucide-react';
import { Portal } from '../ui/Portal';
import { ItemIconVisual } from '../ItemIconVisual';
import { paletaDoItem } from './temaDoItem';
import {
  CARD_ALTURA,
  CARD_LARGURA,
  capturarSvgDoElemento,
  desenharCardDoItem,
  exportarTelaDoCard,
} from '../../utils/cardDoItem';
import type { MercadoItem } from '../../types';

export interface ModalInfoDoItemProps {
  isOpen: boolean;
  onClose: () => void;
  item: MercadoItem | null;
}

/**
 * Vitrine da mercadoria: abre o card e mais nada — a moldura metálica com a arte
 * e o nome, e o botão de exportar logo abaixo. Não há caixa de modal, cabeçalho
 * nem atributos na tela. O card é desenhado uma única vez e é essa mesma tela que
 * a exportação baixa, então o arquivo sai igual ao que está à vista.
 */
export const ModalInfoDoItem: React.FC<ModalInfoDoItemProps> = ({ isOpen, onClose, item }) => {
  const telaRef = useRef<HTMLCanvasElement>(null);
  const iconeRef = useRef<HTMLDivElement>(null);
  const fecharRef = useRef<HTMLButtonElement>(null);
  const [pronto, setPronto] = useState(false);
  const [semArte, setSemArte] = useState(false);
  const [exportando, setExportando] = useState(false);
  const [aviso, setAviso] = useState<string | null>(null);

  const itemId = item?.id ?? null;

  useEffect(() => {
    const tela = telaRef.current;
    if (!isOpen || !item || !tela) return undefined;
    let ativo = true;
    setPronto(false);
    setSemArte(false);
    setAviso(null);

    desenharCardDoItem(tela, {
      nome: item.nome,
      paleta: paletaDoItem(item),
      imagemUrl: item.imagem_url,
      // O ícone da tela entra como reserva: sem ele, um item sem arte (ou com a
      // arte ilegível) sairia só com a runa gravada na ranhura.
      svgDoIcone: capturarSvgDoElemento(iconeRef.current),
    })
      .then((usouArte) => {
        if (!ativo) return;
        setSemArte(!usouArte);
        setPronto(true);
      })
      .catch((erro: unknown) => {
        if (!ativo) return;
        setAviso(erro instanceof Error ? erro.message : 'Não foi possível preparar o card.');
        setPronto(true);
      });

    return () => {
      ativo = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, itemId]);

  useEffect(() => {
    if (!isOpen) return undefined;
    const aoTeclar = (evento: KeyboardEvent) => {
      if (evento.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', aoTeclar);
    const rolagemAnterior = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    fecharRef.current?.focus();
    return () => {
      window.removeEventListener('keydown', aoTeclar);
      document.body.style.overflow = rolagemAnterior;
    };
  }, [isOpen, onClose]);

  const exportar = useCallback(async () => {
    const tela = telaRef.current;
    if (!tela || !item || !pronto || exportando) return;
    setExportando(true);
    setAviso(null);
    try {
      const arquivo = await exportarTelaDoCard(tela, item.nome);
      setAviso(`Arquivo salvo: ${arquivo}`);
    } catch (erro) {
      setAviso(erro instanceof Error ? erro.message : 'Não foi possível gerar o arquivo do card.');
    } finally {
      setExportando(false);
    }
  }, [exportando, item, pronto]);

  if (!isOpen || !item) return null;

  const paleta = paletaDoItem(item);

  return (
    <Portal>
      <div
        id="vitrine-do-item"
        role="dialog"
        aria-modal="true"
        aria-label={`Card de ${item.nome}`}
        className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/90 p-4 sm:p-6"
        onClick={(evento) => {
          if (evento.target === evento.currentTarget) onClose();
        }}
      >
        <button
          ref={fecharRef}
          id="btn-fechar-vitrine-do-item"
          type="button"
          onClick={onClose}
          title="Fechar"
          aria-label="Fechar"
          className="fixed right-3 top-3 z-10 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border border-[#5a4225]/60 bg-black/60 text-[#a88d61] transition-colors hover:border-[#8c6b41] hover:text-[#e6ddc5]"
        >
          <X size={16} />
        </button>

        <div className="my-auto flex flex-col items-center gap-5">
          {/* Fora da tela de propósito: é só a fonte do ícone que entra no card
              quando o item não tem arte legível. */}
          <div ref={iconeRef} aria-hidden="true" className="hidden">
            <ItemIconVisual type={item.icone_tipo} className="h-16 w-16" />
          </div>

          <div className="relative w-full max-w-[340px]">
            <canvas
              ref={telaRef}
              width={CARD_LARGURA}
              height={CARD_ALTURA}
              role="img"
              aria-label={`Card de ${item.nome}`}
              className={`block h-auto w-full transition-opacity duration-300 ${
                pronto ? 'opacity-100' : 'opacity-0'
              }`}
              style={{ boxShadow: '0 24px 60px rgba(0, 0, 0, 0.9)' }}
            />
            {!pronto && (
              <div className="absolute inset-0 flex items-center justify-center">
                <Loader2 size={22} className="animate-spin text-[#a88d61]" />
              </div>
            )}
          </div>

          <button
            id="btn-exportar-card-do-item"
            type="button"
            onClick={() => { void exportar(); }}
            disabled={!pronto || exportando}
            title="Exportar card"
            aria-label="Exportar card"
            className="group relative flex h-12 w-12 shrink-0 cursor-pointer items-center justify-center rounded-full transition-[transform,filter] duration-200 hover:brightness-125 active:scale-95 disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:brightness-100 disabled:active:scale-100"
            style={{
              border: `1.5px solid ${paleta.placaBorda}`,
              background: `radial-gradient(circle at 32% 26%, rgba(255, 255, 255, 0.12) 0%, ${paleta.placaFundo} 62%)`,
              color: paleta.titulo,
              boxShadow: '0 10px 22px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.14)',
            }}
          >
            <span
              aria-hidden="true"
              className="pointer-events-none absolute inset-[3px] rounded-full"
              style={{ border: `1px solid ${paleta.filete}`, opacity: 0.32 }}
            />
            {exportando ? <Loader2 size={18} className="animate-spin" /> : <Download size={18} />}
          </button>

          {(aviso || semArte) && (
            <p role="status" aria-live="polite" className="max-w-[320px] text-center text-[11px] font-serif text-[#a88d61]">
              {aviso ?? 'O item não trouxe arte legível: o card saiu com o símbolo do sistema.'}
            </p>
          )}
        </div>
      </div>
    </Portal>
  );
};

export default ModalInfoDoItem;
