import { invalidateAsyncDataCache } from '@/hooks/useAsyncData';
import { supabase } from '@/integrations/supabase/client';
import type {
  Amigo,
  ConviteDeAmizadePreview,
  JogadorEncontrado,
  MesaComum,
  PendenciasSociais,
  PedidoDeAmizade,
  PersonagemDoAmigo,
} from '@/types/social';
import { withTimeout } from '@/utils/withTimeout';
import { cacheKeyPrefixes } from './cacheKeys';

type JogadorRow = {
  user_id: string; nome: string; avatar_url: string | null; cliente: string;
  ja_amigo: boolean; pedido_pendente: boolean; pedido_id: string | null;
};
type AmigoRow = {
  user_id: string; nome: string; avatar_url: string | null; whatsapp: string | null;
  cliente: string; personagens: unknown; mesas_comuns: unknown;
};
type PedidoRow = {
  id: string; direcao: string; user_id: string; nome: string; avatar_url: string | null;
  cliente: string; created_at: string;
};
type PendenciasRow = { pedidos_recebidos: number | string; propostas_recebidas: number | string };
type ConvitePreviewRow = {
  criador_user_id: string; nome: string; avatar_url: string | null; cliente: string;
  expirado: boolean; usado: boolean;
};
type PersonagemAmigoRow = { id: string; nome: string; imagemUrl?: string | null; nivel: number | string };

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

export function invalidarCacheAmigos(): void {
  invalidateAsyncDataCache(cacheKeyPrefixes.amigos);
}

export async function buscarJogadores(termo: string): Promise<JogadorEncontrado[]> {
  const busca = termo.trim();
  if (busca.length < 3) return [];
  try {
    const { data, error } = await withTimeout(Promise.resolve(supabase.rpc('buscar_jogadores', { p_termo: busca })));
    if (error) throw error;
    return ((data ?? []) as unknown as JogadorRow[]).map((row) => ({
      userId: row.user_id,
      nome: row.nome,
      avatarUrl: row.avatar_url ?? undefined,
      cliente: row.cliente,
      jaAmigo: row.ja_amigo,
      pedidoPendente: row.pedido_pendente,
      pedidoId: row.pedido_id ?? undefined,
    }));
  } catch (cause) {
    throw erro('buscar jogadores', cause);
  }
}

export async function listarAmigos(): Promise<Amigo[]> {
  try {
    const { data, error } = await withTimeout(Promise.resolve(supabase.rpc('listar_amigos')));
    if (error) throw error;
    return ((data ?? []) as unknown as AmigoRow[]).map((row) => {
      const personagens = Array.isArray(row.personagens) ? row.personagens as PersonagemAmigoRow[] : [];
      const mesas = Array.isArray(row.mesas_comuns) ? row.mesas_comuns as MesaComum[] : [];
      const personagensMapeados: PersonagemDoAmigo[] = personagens.map((personagem) => ({
        id: personagem.id,
        nome: personagem.nome,
        imagemUrl: personagem.imagemUrl ?? undefined,
        nivel: Number(personagem.nivel) || 1,
      }));
      return {
        userId: row.user_id,
        nome: row.nome,
        avatarUrl: row.avatar_url ?? undefined,
        whatsapp: row.whatsapp ?? undefined,
        cliente: row.cliente,
        personagens: personagensMapeados,
        mesasComuns: mesas,
      };
    });
  } catch (cause) {
    throw erro('carregar os amigos', cause);
  }
}

export async function listarPedidosDeAmizade(): Promise<PedidoDeAmizade[]> {
  try {
    const { data, error } = await withTimeout(Promise.resolve(supabase.rpc('listar_pedidos_amizade')));
    if (error) throw error;
    return ((data ?? []) as unknown as PedidoRow[]).map((row) => ({
      id: row.id,
      direcao: row.direcao as PedidoDeAmizade['direcao'],
      userId: row.user_id,
      nome: row.nome,
      avatarUrl: row.avatar_url ?? undefined,
      cliente: row.cliente,
      criadoEm: row.created_at,
    }));
  } catch (cause) {
    throw erro('carregar os pedidos de amizade', cause);
  }
}

export async function contarPendenciasSociais(): Promise<PendenciasSociais> {
  try {
    const { data, error } = await withTimeout(Promise.resolve(supabase.rpc('contar_pendencias')));
    if (error) throw error;
    const row = ((data ?? []) as unknown as PendenciasRow[])[0];
    return row
      ? { pedidosRecebidos: Number(row.pedidos_recebidos) || 0, propostasRecebidas: Number(row.propostas_recebidas) || 0 }
      : { pedidosRecebidos: 0, propostasRecebidas: 0 };
  } catch (cause) {
    throw erro('contar as pendências sociais', cause);
  }
}

export async function enviarPedidoDeAmizade(userId: string): Promise<string> {
  try {
    const { data, error } = await withTimeout(Promise.resolve(supabase.rpc('enviar_pedido_amizade', { p_user_id: userId })));
    if (error) throw error;
    const pedidoId = data as unknown as string;
    invalidarCacheAmigos();
    return pedidoId;
  } catch (cause) {
    throw erro('enviar o pedido de amizade', cause);
  }
}

export async function responderPedidoDeAmizade(pedidoId: string, aceitar: boolean): Promise<void> {
  try {
    const { error } = await withTimeout(Promise.resolve(supabase.rpc('responder_pedido_amizade', {
      p_friendship_id: pedidoId, p_aceitar: aceitar,
    })));
    if (error) throw error;
    invalidarCacheAmigos();
  } catch (cause) {
    throw erro('responder ao pedido de amizade', cause);
  }
}

export async function desfazerAmizade(userId: string): Promise<void> {
  try {
    const { error } = await withTimeout(Promise.resolve(supabase.rpc('desfazer_amizade', { p_user_id: userId })));
    if (error) throw error;
    invalidarCacheAmigos();
  } catch (cause) {
    throw erro('desfazer a amizade', cause);
  }
}

export async function criarConviteDeAmizade(): Promise<string> {
  try {
    const { data, error } = await withTimeout(Promise.resolve(supabase.rpc('criar_convite_amizade')));
    if (error) throw error;
    const token = data as unknown as string;
    invalidarCacheAmigos();
    return token;
  } catch (cause) {
    throw erro('criar o convite de amizade', cause);
  }
}

export async function verConviteDeAmizade(token: string): Promise<ConviteDeAmizadePreview | null> {
  try {
    const { data, error } = await withTimeout(Promise.resolve(supabase.rpc('ver_convite_amizade', { p_token: token })));
    if (error) throw error;
    const row = ((data ?? []) as unknown as ConvitePreviewRow[])[0];
    return row ? {
      criadorId: row.criador_user_id,
      nome: row.nome,
      avatarUrl: row.avatar_url ?? undefined,
      cliente: row.cliente,
      expirado: row.expirado,
      usado: row.usado,
    } : null;
  } catch (cause) {
    throw erro('consultar o convite de amizade', cause);
  }
}

export async function aceitarConviteDeAmizade(token: string): Promise<string> {
  try {
    const { data, error } = await withTimeout(Promise.resolve(supabase.rpc('aceitar_convite_amizade', { p_token: token })));
    if (error) throw error;
    const criadorId = data as unknown as string;
    invalidarCacheAmigos();
    return criadorId;
  } catch (cause) {
    throw erro('aceitar o convite de amizade', cause);
  }
}
