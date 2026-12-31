export type StatusAmizade = 'pendente' | 'aceita' | 'recusada';
export type DirecaoPedido = 'recebido' | 'enviado';
export type TipoProposta = 'venda' | 'troca' | 'doacao';
export type StatusProposta = 'pendente' | 'aceita' | 'recusada' | 'cancelada' | 'expirada';
export type DirecaoProposta = 'recebida' | 'enviada';

export interface JogadorEncontrado {
  userId: string;
  nome: string;
  avatarUrl?: string;
  cliente: string;
  jaAmigo: boolean;
  pedidoPendente: boolean;
  pedidoId?: string;
}

export interface PersonagemDoAmigo {
  id: string;
  nome: string;
  imagemUrl?: string;
  nivel: number;
}

export interface MesaComum {
  id: string;
  nome: string;
}

export interface Amigo {
  userId: string;
  nome: string;
  avatarUrl?: string;
  whatsapp?: string;
  cliente: string;
  personagens: PersonagemDoAmigo[];
  mesasComuns: MesaComum[];
}

export interface PedidoDeAmizade {
  id: string;
  direcao: DirecaoPedido;
  userId: string;
  nome: string;
  avatarUrl?: string;
  cliente: string;
  criadoEm: string;
}

export interface ConviteDeAmizadePreview {
  criadorId: string;
  nome: string;
  avatarUrl?: string;
  cliente: string;
  expirado: boolean;
  usado: boolean;
}

export interface PendenciasSociais {
  pedidosRecebidos: number;
  propostasRecebidas: number;
}

export interface ItemNegociavel {
  itemId: string;
  nome: string;
  peso: number;
  preco: number;
  quantidade: number;
  categoria: string;
  iconeTipo?: string;
  imagemUrl?: string;
}

export interface ItemDaProposta {
  id: string;
  nome: string;
  quantidade: number;
  preco: number;
  peso: number;
  categoria?: string;
  iconeTipo?: string;
  imagemUrl?: string;
}

/** Linha da venda em lote ao mercado: o item do inventário e quantas unidades saem. */
export interface ItemParaVenda {
  itemId: string;
  quantidade: number;
}

export interface PropostaDeTroca {
  id: string;
  tipo: TipoProposta;
  status: StatusProposta;
  direcao: DirecaoProposta;
  moedas: number;
  mensagem?: string;
  itensOferecidos: ItemDaProposta[];
  itensPedidos: ItemDaProposta[];
  valorCatalogo: number;
  expiraEm: string;
  criadaEm: string;
  outroPersonagemId: string;
  outroPersonagemNome: string;
  outroPersonagemImagem?: string;
  outroJogador: string;
}

export interface ItemDaPropostaInput {
  id: string;
  quantidade: number;
}

export interface PropostaDeTrocaInput {
  remetenteCharacterId: string;
  destinatarioCharacterId: string;
  tipo: TipoProposta;
  itensOferecidos: ItemDaPropostaInput[];
  itensPedidos: ItemDaPropostaInput[];
  moedas?: number;
  mensagem?: string;
}

/** Proposta de negociação vista pelo Mestre da mesa, com os dois lados resolvidos. */
export interface PropostaDaMesa {
  id: string;
  tipo: TipoProposta;
  status: StatusProposta;
  moedas: number;
  valorCatalogo: number;
  mensagem?: string;
  itensOferecidos: ItemDaProposta[];
  itensPedidos: ItemDaProposta[];
  expiraEm: string;
  criadaEm: string;
  remetentePersonagem: string;
  remetenteJogador: string;
  destinatarioPersonagem: string;
  destinatarioJogador: string;
}

/** Negociações do cliente: o total pendente e a lista para o Mestre acompanhar. */
export interface NegociacoesDaMesa {
  pendentes: number;
  propostas: PropostaDaMesa[];
}
