import React, { useId } from 'react';
import type { PaletaDoItem } from './temaDoItem';

/**
 * Geometria da moldura, em unidades do próprio desenho (400 x 400). A banda
 * metálica ocupa de 0 a 24 nas quatro bordas: a arte entra exatamente na
 * abertura interna (`inset-[6%]`, que é 24/400 do lado).
 */
const BANDA_EXTERNA =
  'M 20 0 L 380 0 L 400 20 L 400 380 L 380 400 L 20 400 L 0 380 L 0 20 Z';
const BANDA_INTERNA =
  'M 36 24 L 364 24 L 376 36 L 376 364 L 364 376 L 36 376 L 24 364 L 24 36 Z';

/** Bossas dos cantos: a mesma peça espelhada nas quatro pontas. */
const CANTOS = [undefined, 'translate(400,0) scale(-1,1)', 'translate(0,400) scale(1,-1)', 'translate(400,400) scale(-1,-1)'];

export interface MolduraGoticaDoItemProps {
  /** Paleta do tema: define o metal, os acentos e a placa do nome. */
  paleta: PaletaDoItem;
  /** Nome gravado na placa da base. */
  nome: string;
  /** A arte do item, encaixada na abertura da moldura. */
  children: React.ReactNode;
}

/**
 * Moldura gótica de metal com a arte encaixada e o nome gravado na placa da
 * base — a mesma família de ornamento dos botões do sistema e do card
 * exportado. É só o quadro: nada de atributos, preço ou descrição.
 */
export const MolduraGoticaDoItem: React.FC<MolduraGoticaDoItemProps> = ({ paleta, nome, children }) => {
  const id = useId().replace(/:/g, '_');
  const gradienteMetal = `metal-item-${id}`;
  const gradienteBisel = `bisel-item-${id}`;

  return (
    <div className="relative mx-auto w-full max-w-[300px]">
      <div
        className="relative aspect-square"
        style={{ filter: 'drop-shadow(0 14px 26px rgba(0, 0, 0, 0.85))' }}
      >
        {/* ARTE DO ITEM, DENTRO DA ABERTURA */}
        <div
          className="absolute inset-[6%] overflow-hidden flex items-center justify-center"
          style={{ background: 'radial-gradient(circle at center, #232c35 0%, #0b0e12 100%)' }}
        >
          {children}
        </div>

        {/* MOLDURA METÁLICA, POR CIMA DA ARTE */}
        <svg
          viewBox="0 0 400 400"
          className="pointer-events-none absolute inset-0 h-full w-full"
          aria-hidden="true"
          focusable="false"
        >
          <defs>
            <linearGradient id={gradienteMetal} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={paleta.metalClaro} />
              <stop offset="22%" stopColor={paleta.metalMedio} />
              <stop offset="50%" stopColor={paleta.metalEscuro} />
              <stop offset="78%" stopColor={paleta.metalMedio} />
              <stop offset="100%" stopColor={paleta.metalClaro} />
            </linearGradient>
            <linearGradient id={gradienteBisel} x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%" stopColor="transparent" />
              <stop offset="35%" stopColor={paleta.metalClaro} />
              <stop offset="50%" stopColor="#ffffff" />
              <stop offset="65%" stopColor={paleta.metalClaro} />
              <stop offset="100%" stopColor="transparent" />
            </linearGradient>
          </defs>

          {/* Banda metálica com os cantos chanfrados */}
          <path
            d={`${BANDA_EXTERNA} ${BANDA_INTERNA}`}
            fillRule="evenodd"
            fill={`url(#${gradienteMetal})`}
            stroke="#0a0704"
            strokeWidth="2"
          />

          {/* Fio de bisel na aresta interna */}
          <path d={BANDA_INTERNA} fill="none" stroke={`url(#${gradienteBisel})`} strokeWidth="1.6" opacity="0.55" />

          {/* Ranhura afundada: a arte parece encaixada sob o metal */}
          <path d={BANDA_INTERNA} fill="none" stroke="rgba(0,0,0,0.7)" strokeWidth="9" />

          {/* Rebites do topo e das laterais (a base fica com a placa do nome) */}
          <g fill={paleta.acento} stroke="#0a0704" strokeWidth="1.2">
            <path d="M 200 4 L 209 12 L 200 20 L 191 12 Z" />
            <path d="M 12 191 L 20 200 L 12 209 L 4 200 Z" />
            <path d="M 388 191 L 396 200 L 388 209 L 380 200 Z" />
          </g>

          {/* Bossas dos quatro cantos, com a gema do tema ao centro */}
          {CANTOS.map((transformacao, indice) => (
            <g key={indice} transform={transformacao}>
              <path
                d="M 22 7 L 37 22 L 22 37 L 7 22 Z"
                fill={`url(#${gradienteMetal})`}
                stroke="#0a0704"
                strokeWidth="1.6"
              />
              <circle cx="22" cy="22" r="4" fill={paleta.acento} stroke="#0a0704" strokeWidth="1" />
            </g>
          ))}
        </svg>
      </div>

      {/* PLACA DO NOME, GRAVADA NA BASE DA MOLDURA */}
      <div
        className="relative z-10 mx-auto w-[86%] rounded-[3px] px-5 py-2"
        style={{
          marginTop: '-7%',
          background: paleta.placaFundo,
          border: `1.5px solid ${paleta.placaBorda}`,
          boxShadow: '0 8px 18px rgba(0, 0, 0, 0.85), inset 0 1px 0 rgba(255, 255, 255, 0.10)',
        }}
      >
        <span
          aria-hidden="true"
          className="pointer-events-none absolute inset-[3px] rounded-[2px]"
          style={{ border: `1px solid ${paleta.filete}`, opacity: 0.5 }}
        />
        <span
          aria-hidden="true"
          className="absolute left-2 top-1/2 h-2 w-2 -translate-y-1/2 rotate-45"
          style={{ background: paleta.acento }}
        />
        <span
          aria-hidden="true"
          className="absolute right-2 top-1/2 h-2 w-2 -translate-y-1/2 rotate-45"
          style={{ background: paleta.acento }}
        />
        <h3
          className="relative px-3 text-center font-cinzel text-[13px] font-bold uppercase leading-tight tracking-[0.1em] break-words sm:text-[15px]"
          style={{ color: paleta.titulo, textShadow: '0 2px 6px rgba(0, 0, 0, 0.95)' }}
        >
          {nome}
        </h3>
      </div>
    </div>
  );
};

export default MolduraGoticaDoItem;
