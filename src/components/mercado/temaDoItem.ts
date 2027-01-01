import type { MercadoItem } from '../../types';

/**
 * Estética de uma mercadoria: a mesma paleta vale para a vitrine do item e para
 * o card exportado, para o arquivo baixado sair igual ao que está na tela.
 */
export type TemaDoItem = 'comum' | 'epico' | 'arcano';

export interface PaletaDoItem {
  /** Rótulo do nível, usado nos títulos e no texto alternativo do medalhão. */
  rotuloNivel: string;
  /** Nome da seção do mercado onde o item vive. */
  rotuloSecao: string;
  /** Símbolo gravado no medalhão do nível. */
  simboloNivel: string;
  /** Fundo do palco: topo e base do gradiente. */
  fundoAlto: string;
  fundoBaixo: string;
  /** Luz projetada atrás da arte. */
  halo: string;
  /** Luz secundária (só o Mercado Arcano tem duas). */
  haloSecundario?: string;
  /** Molduras: externa, filete interno e acento dos ornamentos. */
  bordaExterna: string;
  filete: string;
  acento: string;
  /** Textos. */
  titulo: string;
  subtitulo: string;
  /** Placa do nome. */
  placaFundo: string;
  placaBorda: string;
  /** Medalhão do nível. */
  medalhaoFundo: string;
  medalhaoBorda: string;
  medalhaoTexto: string;
  /** Metal da moldura gótica: brilho, corpo e sombra do chanfro. */
  metalClaro: string;
  metalMedio: string;
  metalEscuro: string;
}

export const PALETA_DO_ITEM: Record<TemaDoItem, PaletaDoItem> = {
  comum: {
    rotuloNivel: 'Nível I',
    rotuloSecao: 'Mercado Comum',
    simboloNivel: 'I',
    fundoAlto: '#232a32',
    fundoBaixo: '#0a0d10',
    halo: 'rgba(140, 107, 65, 0.42)',
    bordaExterna: '#546473',
    filete: '#8c6b41',
    acento: '#c5a059',
    titulo: '#f2dfa8',
    subtitulo: '#bda171',
    placaFundo: 'rgba(16, 13, 10, 0.92)',
    placaBorda: '#5a4225',
    medalhaoFundo: '#3a4652',
    medalhaoBorda: '#c5a059',
    medalhaoTexto: '#fde68a',
    metalClaro: '#a9bccd',
    metalMedio: '#556676',
    metalEscuro: '#1d252c',
  },
  epico: {
    rotuloNivel: 'Nível Épico',
    rotuloSecao: 'Arsenal Épico',
    simboloNivel: '★',
    fundoAlto: '#2b1d06',
    fundoBaixo: '#0d0802',
    halo: 'rgba(251, 191, 36, 0.40)',
    bordaExterna: '#8a6a24',
    filete: '#f59e0b',
    acento: '#fde68a',
    titulo: '#fff4d6',
    subtitulo: '#e2b95f',
    placaFundo: 'rgba(26, 17, 4, 0.92)',
    placaBorda: '#8a6a24',
    medalhaoFundo: '#4a3413',
    medalhaoBorda: '#fbbf24',
    medalhaoTexto: '#fff4d6',
    metalClaro: '#fde68a',
    metalMedio: '#b45309',
    metalEscuro: '#4a2c07',
  },
  arcano: {
    rotuloNivel: 'Artefato Arcano',
    rotuloSecao: 'Mercado Arcano',
    simboloNivel: '✦',
    fundoAlto: '#1a0f2e',
    fundoBaixo: '#06030f',
    halo: 'rgba(168, 85, 247, 0.40)',
    haloSecundario: 'rgba(56, 189, 248, 0.22)',
    bordaExterna: '#5b3f8f',
    filete: '#a855f7',
    acento: '#e9d5ff',
    titulo: '#efe6ff',
    subtitulo: '#b9a3e0',
    placaFundo: 'rgba(15, 8, 28, 0.92)',
    placaBorda: '#7c3aed',
    medalhaoFundo: '#2e1065',
    medalhaoBorda: '#c084fc',
    medalhaoTexto: '#e9d5ff',
    metalClaro: '#dcc9ff',
    metalMedio: '#7c4fd1',
    metalEscuro: '#241046',
  },
};

/** Tema derivado da seção à qual a mercadoria pertence. */
export function temaDoItem(item: Pick<MercadoItem, 'categoria' | 'is_epico'>): TemaDoItem {
  const categoria = String(item.categoria || '');
  if (item.is_epico || categoria.startsWith('epico_') || categoria === 'arsenal_epico') return 'epico';
  if (categoria.startsWith('arcano_')) return 'arcano';
  return 'comum';
}

export function paletaDoItem(item: Pick<MercadoItem, 'categoria' | 'is_epico'>): PaletaDoItem {
  return PALETA_DO_ITEM[temaDoItem(item)];
}
