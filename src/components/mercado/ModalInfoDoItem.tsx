import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Download, Loader2 } from 'lucide-react';
import { Modal } from '../Modal';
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
 * Vitrine da mercadoria: só o card — moldura, arte e nome. O card é desenhado
 * uma única vez e é essa mesma tela que a exportação baixa, então o arquivo sai
 * igual ao que está à vista. Nada aqui compra, edita ou equipa, e nenhum
 * atributo entra na tela.
 */
export const ModalInfoDoItem: React.FC<ModalInfoDoItemProps> = ({ isOpen, onClose, item }) => {
  const telaRef = useRef<HTMLCanvasElement>(null);
  const iconeRef = useRef<HTMLDivElement>(null);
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
      // arte ilegível) sairia só com a runa gravada no palco.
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

  if (!item) return null;

  const paleta = paletaDoItem(item);

  return (
    <Modal isOpen={isOpen} onClose={onClose} maxWidth="max-w-[380px]" showHeader={false}>
      <div id="modal-info-do-item" className="flex flex-col items-center gap-5 px-1 pb-1 pt-7">
        {/* Fora da tela de propósito: é só a fonte do ícone que entra no card
            quando o item não tem arte legível. */}
        <div ref={iconeRef} aria-hidden="true" className="hidden">
          <ItemIconVisual type={item.icone_tipo} className="h-16 w-16" />
        </div>

        <div className="relative w-full max-w-[300px]">
          <canvas
            ref={telaRef}
            width={CARD_LARGURA}
            height={CARD_ALTURA}
            role="img"
            aria-label={`Card de ${item.nome}`}
            className={`block h-auto w-full rounded-[3px] transition-opacity duration-300 ${
              pronto ? 'opacity-100' : 'opacity-0'
            }`}
            style={{ boxShadow: '0 20px 46px rgba(0, 0, 0, 0.9)' }}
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
          <p role="status" aria-live="polite" className="max-w-[300px] text-center text-[11px] font-serif text-[#a88d61]">
            {aviso ?? 'O item não trouxe arte legível: o card saiu com o símbolo do sistema.'}
          </p>
        )}
      </div>
    </Modal>
  );
};

export default ModalInfoDoItem;
