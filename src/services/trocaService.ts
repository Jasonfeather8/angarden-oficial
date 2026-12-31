import { invalidateAsyncDataCache } from '@/hooks/useAsyncData';
import { supabase } from '@/integrations/supabase/client';
import { useSessionStore } from '@/store/useSessionStore';
import type {
  ItemDaProposta,
  ItemDaPropostaInput,
  ItemNegociavel,
  ItemParaVenda,
  NegociacoesDaMesa,
  PropostaDaMesa,
  PropostaDeTroca,
  PropostaDeTrocaInput,
} from '@/types/social';
import { withTimeout } from '@/utils/withTimeout';
import { cacheKeyPrefixes, cacheKeys } from './cacheKeys';

type ItemNegociavelRow = {
  item_id: string; nome: string; peso: number | string; preco: number | string;
  quantidade: number | string; categoria: string; icone_tipo: string | null; imagem_url: string | null;
};
type ItemPropostaRow = {
  id?: unknown; nome?: unknown; item?: unknown; quantidade?: unknown; preco?: unknown; peso?: unknown;
  categoria?: unknown; iconeTipo?: unknown; icone_tipo?: unknown; imagemUrl?: unknown; imagem_url?: unknown;
};
type PropostaRow = {
  id: string; tipo: string; status: string; direcao: string; moedas: number | string; mensagem: string | null;
  itens_oferecidos: unknown; itens_pedidos: unknown; valor_catalogo: number | string; expira_em: string;
  created_at: string; outro_personagem_id: string; outro_personagem_nome: string;
  outro_personagem_imagem: string | null; outro_jogador: string;
};

function mensagemErro(error: unknown): string {
  if (error instanceof Error) return error.message;
  // O PostgREST devolve a mensagem do banco em um objeto simples, não em um Error.
  if (typeof error === 'object' && error !== null && 'message' in error) {
    const mensagem = (error as { message: unknown }).message;
    if (typeof mensagem === 'string') return mensagem;
  }
  return String(error);
}

function erro(acao: string, error: unknown): Error {
  return new Error(`Não foi possível ${acao}: ${mensagemErro(error)}`);
}

function mapearItemProposta(valor: unknown): ItemDaProposta[] {
  if (!Array.isArray(valor)) return [];
  return (valor as ItemPropostaRow[]).map((item) => ({
    id: typeof item.id === 'string' ? item.id : '',
    nome: typeof item.nome === 'string' ? item.nome : typeof item.item === 'string' ? item.item : '',
    quantidade: Number(item.quantidade) || 0,
    preco: Number(item.preco) || 0,
    peso: Number(item.peso) || 0,
    categoria: typeof item.categoria === 'string' ? item.categoria : undefined,
    iconeTipo: typeof item.iconeTipo === 'string' ? item.iconeTipo : typeof item.icone_tipo === 'string' ? item.icone_tipo : undefined,
    imagemUrl: typeof item.imagemUrl === 'string' ? item.imagemUrl : typeof item.imagem_url === 'string' ? item.imagem_url : undefined,
  }));
}

export function invalidarCacheTrocas(characterId?: string): void {
  invalidateAsyncDataCache(cacheKeyPrefixes.trocas);
  if (characterId) {
    invalidateAsyncDataCache(cacheKeys.itensNegociaveis(characterId));
    invalidateAsyncDataCache(cacheKeys.propostasDeTroca(characterId));
  }
  invalidateAsyncDataCache(cacheKeyPrefixes.acervoPersonagens);
  invalidateAsyncDataCache(cacheKeyPrefixes.mestreFichas);
  const tenantId = useSessionStore.getState().session?.user.tenant_id;
  if (tenantId) invalidateAsyncDataCache(cacheKeys.personagensResumo(tenantId));
}

export async function listarItensNegociaveis(characterId: string): Promise<ItemNegociavel[]> {
  try {
    const { data, error } = await withTimeout(Promise.resolve(supabase.rpc('listar_itens_negociaveis', {
      p_character_id: characterId,
    })));
    if (error) throw error;
    return ((data ?? []) as unknown as ItemNegociavelRow[]).map((row) => ({
      itemId: row.item_id,
      nome: row.nome,
      peso: Number(row.peso) || 0,
      preco: Number(row.preco) || 0,
      quantidade: Number(row.quantidade) || 0,
      categoria: row.categoria,
      iconeTipo: row.icone_tipo ?? undefined,
      imagemUrl: row.imagem_url ?? undefined,
    }));
  } catch (cause) {
    throw erro('carregar os itens negociáveis', cause);
  }
}

export async function listarPropostas(characterId: string): Promise<PropostaDeTroca[]> {
  try {
    const { data, error } = await withTimeout(Promise.resolve(supabase.rpc('listar_propostas', {
      p_character_id: characterId,
    })));
    if (error) throw error;
    return ((data ?? []) as unknown as PropostaRow[]).map((row) => ({
      id: row.id,
      tipo: row.tipo as PropostaDeTroca['tipo'],
      status: row.status as PropostaDeTroca['status'],
      direcao: row.direcao as PropostaDeTroca['direcao'],
      moedas: Number(row.moedas) || 0,
      mensagem: row.mensagem ?? undefined,
      itensOferecidos: mapearItemProposta(row.itens_oferecidos),
      itensPedidos: mapearItemProposta(row.itens_pedidos),
      valorCatalogo: Number(row.valor_catalogo) || 0,
      expiraEm: row.expira_em,
      criadaEm: row.created_at,
      outroPersonagemId: row.outro_personagem_id,
      outroPersonagemNome: row.outro_personagem_nome,
      outroPersonagemImagem: row.outro_personagem_imagem ?? undefined,
      outroJogador: row.outro_jogador,
    }));
  } catch (cause) {
    throw erro('carregar as propostas de troca', cause);
  }
}

export async function criarPropostaDeTroca(entrada: PropostaDeTrocaInput): Promise<string> {
  try {
    const { data, error } = await withTimeout(Promise.resolve(supabase.rpc('criar_proposta_troca', {
      p_remetente_character_id: entrada.remetenteCharacterId,
      p_destinatario_character_id: entrada.destinatarioCharacterId,
      p_tipo: entrada.tipo,
      p_itens_oferecidos: entrada.itensOferecidos as ItemDaPropostaInput[],
      p_itens_pedidos: entrada.itensPedidos as ItemDaPropostaInput[],
      p_moedas: entrada.moedas ?? 0,
      p_mensagem: entrada.mensagem ?? null,
    })));
    if (error) throw error;
    invalidarCacheTrocas(entrada.remetenteCharacterId);
    invalidarCacheTrocas(entrada.destinatarioCharacterId);
    return data as unknown as string;
  } catch (cause) {
    throw erro('criar a proposta de troca', cause);
  }
}

export async function responderPropostaDeTroca(propostaId: string, aceitar: boolean): Promise<void> {
  try {
    const { error } = await withTimeout(Promise.resolve(supabase.rpc('responder_proposta_troca', {
      p_proposta_id: propostaId, p_aceitar: aceitar,
    })));
    if (error) throw error;
    invalidarCacheTrocas();
  } catch (cause) {
    throw erro('responder à proposta de troca', cause);
  }
}

export async function cancelarPropostaDeTroca(propostaId: string): Promise<void> {
  try {
    const { error } = await withTimeout(Promise.resolve(supabase.rpc('cancelar_proposta_troca', {
      p_proposta_id: propostaId,
    })));
    if (error) throw error;
    invalidarCacheTrocas();
  } catch (cause) {
    throw erro('cancelar a proposta de troca', cause);
  }
}

/**
 * Vende vários itens de uma só vez. A RPC percorre a lista em uma única transação,
 * valida cada linha (dono, quantidade disponível, permissões) e credita o total,
 * devolvendo quanto foi pago e o saldo que ficou na bolsa.
 */
export async function venderItensAoMercado(
  characterId: string,
  itens: ItemParaVenda[],
): Promise<{ total: number; saldo: number }> {
  try {
    const { data, error } = await withTimeout(Promise.resolve(supabase.rpc('vender_itens_ao_mercado', {
      p_character_id: characterId,
      p_itens: itens.map((item) => ({ itemId: item.itemId, quantidade: item.quantidade })),
    })));
    if (error) throw error;
    const pacote = (data ?? {}) as { total?: unknown; saldo?: unknown };
    invalidarCacheTrocas(characterId);
    return { total: Number(pacote.total) || 0, saldo: Number(pacote.saldo) || 0 };
  } catch (cause) {
    throw erro('vender os itens ao mercado', cause);
  }
}

type PropostaDaMesaRow = {
  id: string; tipo: string; status: string; moedas: number | string; valor_catalogo: number | string;
  itens_oferecidos: unknown; itens_pedidos: unknown; mensagem: string | null; expira_em: string;
  criada_em: string; remetente_personagem: string; remetente_jogador: string;
  destinatario_personagem: string; destinatario_jogador: string;
};

/** Negociações do cliente para o Painel do Mestre: pendentes e as últimas propostas. */
export async function listarPropostasDaMesa(limite = 50): Promise<NegociacoesDaMesa> {
  try {
    const { data, error } = await withTimeout(Promise.resolve(supabase.rpc('listar_propostas_do_cliente', {
      p_limite: limite,
    })));
    if (error) throw error;
    const pacote = (data ?? {}) as { pendentes?: unknown; propostas?: unknown };
    const linhas = Array.isArray(pacote.propostas) ? (pacote.propostas as PropostaDaMesaRow[]) : [];
    return {
      pendentes: Number(pacote.pendentes) || 0,
      propostas: linhas.map((row) => ({
        id: row.id,
        tipo: row.tipo as PropostaDaMesa['tipo'],
        status: row.status as PropostaDaMesa['status'],
        moedas: Number(row.moedas) || 0,
        valorCatalogo: Number(row.valor_catalogo) || 0,
        mensagem: row.mensagem ?? undefined,
        itensOferecidos: mapearItemProposta(row.itens_oferecidos),
        itensPedidos: mapearItemProposta(row.itens_pedidos),
        expiraEm: row.expira_em,
        criadaEm: row.criada_em,
        remetentePersonagem: row.remetente_personagem ?? '',
        remetenteJogador: row.remetente_jogador ?? '',
        destinatarioPersonagem: row.destinatario_personagem ?? '',
        destinatarioJogador: row.destinatario_jogador ?? '',
      })),
    };
  } catch (cause) {
    throw erro('carregar as negociações da mesa', cause);
  }
}

export async function definirTrocasDoCliente(habilitado: boolean): Promise<void> {
  try {
    const { error } = await withTimeout(Promise.resolve(supabase.rpc('definir_trocas_do_cliente', {
      p_habilitado: habilitado,
    })));
    if (error) throw error;
    invalidarCacheTrocas();
  } catch (cause) {
    throw erro('definir as trocas do cliente', cause);
  }
}
