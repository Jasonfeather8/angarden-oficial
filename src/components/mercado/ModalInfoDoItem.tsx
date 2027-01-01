import React, { useEffect, useRef, useState } from 'react';
import { Download, ImageDown, Sparkles } from 'lucide-react';
import { Modal } from '../Modal';
import { ItemIconVisual } from '../ItemIconVisual';
import { GothicButton } from '../GothicButton';
import { MolduraGoticaDoItem } from './MolduraGoticaDoItem';
import { paletaDoItem } from './temaDoItem';
import { capturarSvgDoElemento, exportarArteOrnamentada, exportarCardDoItem } from '../../utils/exportarCardDoItem';
import type { MercadoItem } from '../../types';

export interface ModalInfoDoItemProps {
  isOpen: boolean;
  onClose: () => void;
  item: MercadoItem | null;
}

/**
 * Vitrine da mercadoria: a arte dentro da moldura gótica do tema, com o nome
 * gravado na placa da base. É somente leitura — nada aqui compra, edita ou
 * equipa, e nenhum atributo entra na tela.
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
      maxWidth="max-w-[420px]"
      title="Vitrine da Mercadoria"
      subtitle={paleta.rotuloSecao}
    >
      <div id="modal-info-do-item" className="space-y-5 text-[#dcd1ba]">
        <MolduraGoticaDoItem paleta={paleta} nome={item.nome}>
          <div ref={palcoRef} className="flex h-full w-full items-center justify-center">
            <ItemIconVisual
              type={item.icone_tipo}
              imageUrl={item.imagem_url}
              className="h-full w-full object-cover"
            />
          </div>
        </MolduraGoticaDoItem>

        <div className="flex flex-col gap-2">
          <GothicButton
            id="btn-exportar-card-do-item"
            variant="primary"
            size="sm"
            width="100%"
            icon={exportando === 'card' ? <Sparkles size={13} className="animate-spin" /> : <Download size={13} />}
            onClick={() => { void exportar('card'); }}
            disabled={Boolean(exportando)}
            title="Exportar o card com a arte e o nome do item"
          >
            {exportando === 'card' ? 'Gerando…' : 'Exportar card'}
          </GothicButton>

          <GothicButton
            id="btn-baixar-arte-do-item"
            variant="secondary"
            size="sm"
            width="100%"
            icon={<ImageDown size={13} />}
            onClick={() => { void exportar('arte'); }}
            disabled={Boolean(exportando)}
            title="Baixar só a arte com os ornamentos, sem o nome"
          >
            {exportando === 'arte' ? 'Gerando…' : 'Baixar imagem'}
          </GothicButton>
        </div>

        {aviso && (
          <p role="status" aria-live="polite" className="text-center text-[11px] font-serif text-amber-300/90">
            {aviso}
          </p>
        )}
      </div>
    </Modal>
  );
};

export default ModalInfoDoItem;
