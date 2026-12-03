import type { CategoriaMercado, MercadoItem } from '../../types';

/** Como o campo é digitado no cadastro e exibido nos detalhes. */
export type TipoCampoMercadoComum = 'numero' | 'texto' | 'textoLongo';

export interface CampoMercadoComum {
  /** Chave do campo no MercadoItem (coluna tipada ou chave gravada em `dados`). */
  chave: keyof MercadoItem;
  label: string;
  tipo: TipoCampoMercadoComum;
  /** Unidade exibida junto do valor (ex.: kg). */
  unidade?: string;
}

const PESO: CampoMercadoComum = { chave: 'peso', label: 'Peso', tipo: 'numero', unidade: 'kg' };

/** Lingotes, Couro, Madeira, Tecido e Pedras Preciosas compartilham os mesmos campos. */
const CAMPOS_RECURSO: CampoMercadoComum[] = [
  PESO,
  { chave: 'qualidade', label: 'Qualidade', tipo: 'numero' },
  { chave: 'propriedade', label: 'Propriedade', tipo: 'texto' },
  { chave: 'bonus', label: 'Bônus', tipo: 'texto' },
  { chave: 'local', label: 'Local', tipo: 'texto' },
];

export const CAMPOS_POR_CATEGORIA_COMUM: Partial<Record<CategoriaMercado, CampoMercadoComum[]>> = {
  mercado_pocoes: [
    { chave: 'toxidade', label: 'Toxidade', tipo: 'numero' },
    { chave: 'doses', label: 'Doses', tipo: 'numero' },
    { chave: 'colaterais', label: 'Colaterais', tipo: 'textoLongo' },
    { chave: 'efeito', label: 'Efeitos', tipo: 'textoLongo' },
  ],
  mercado_minerios: [
    PESO,
    { chave: 'bonus', label: 'Bônus', tipo: 'texto' },
    { chave: 'local', label: 'Local', tipo: 'texto' },
  ],
  mercado_lingotes: CAMPOS_RECURSO,
  mercado_couro: CAMPOS_RECURSO,
  mercado_madeira: CAMPOS_RECURSO,
  mercado_tecido: CAMPOS_RECURSO,
  mercado_pedras_preciosas: CAMPOS_RECURSO,
  mercado_ervas: [
    { chave: 'classe', label: 'Classe', tipo: 'texto' },
    { chave: 'funcao', label: 'Função', tipo: 'texto' },
    { chave: 'efeito', label: 'Efeitos', tipo: 'textoLongo' },
    { chave: 'local', label: 'Local', tipo: 'texto' },
  ],
  mercado_medicamentos: [
    { chave: 'toxidade', label: 'Toxidade', tipo: 'numero' },
    { chave: 'doses', label: 'Doses', tipo: 'numero' },
    { chave: 'dificuldade', label: 'Dificuldade', tipo: 'numero' },
    { chave: 'colaterais', label: 'Colaterais', tipo: 'textoLongo' },
    { chave: 'efeito', label: 'Efeitos', tipo: 'textoLongo' },
  ],
  mercado_elixires: [
    { chave: 'toxidade', label: 'Toxidade', tipo: 'numero' },
    { chave: 'doses', label: 'Doses', tipo: 'numero' },
    { chave: 'colaterais', label: 'Colaterais', tipo: 'textoLongo' },
    { chave: 'efeito', label: 'Efeitos', tipo: 'textoLongo' },
  ],
  mercado_bombas: [
    { chave: 'toxidade', label: 'Toxidade', tipo: 'numero' },
    { chave: 'colaterais', label: 'Colaterais', tipo: 'textoLongo' },
    { chave: 'efeito', label: 'Efeitos', tipo: 'textoLongo' },
  ],
  mercado_compostos_quimicos: [
    { chave: 'toxidade', label: 'Toxidade', tipo: 'numero' },
    { chave: 'local', label: 'Local', tipo: 'texto' },
    { chave: 'efeito', label: 'Efeitos', tipo: 'textoLongo' },
  ],
  mercado_mutagenicos: [
    { chave: 'toxidade', label: 'Toxidade', tipo: 'numero' },
    { chave: 'local', label: 'Local', tipo: 'texto' },
    { chave: 'efeito', label: 'Efeitos', tipo: 'textoLongo' },
  ],
  mercado_comida: [
    PESO,
    { chave: 'saciedade', label: 'Saciedade', tipo: 'numero' },
    { chave: 'efeito', label: 'Efeito', tipo: 'textoLongo' },
  ],
  mercado_bebidas: [
    { chave: 'teor', label: 'Teor', tipo: 'numero' },
    { chave: 'efeito', label: 'Efeito', tipo: 'textoLongo' },
  ],
  mercado_montarias: [
    PESO,
    { chave: 'vida', label: 'Vida', tipo: 'numero' },
    // Desloc e Velocidade Máxima ficam no mesmo campo (ex.: "27m/s | 97km/h").
    { chave: 'velocidade', label: 'Desloc / Vel. Máx', tipo: 'texto' },
    { chave: 'nh', label: 'NH', tipo: 'numero' },
    { chave: 'dano', label: 'Dano', tipo: 'texto' },
  ],
  mercado_geral: [PESO, { chave: 'efeito', label: 'Efeito', tipo: 'textoLongo' }],
};

/** Campos próprios da categoria (vazio quando a categoria não é do Mercado Comum). */
export function camposDaCategoriaComum(categoria: CategoriaMercado): CampoMercadoComum[] {
  return CAMPOS_POR_CATEGORIA_COMUM[categoria] ?? [];
}
