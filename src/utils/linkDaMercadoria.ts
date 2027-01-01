import { mercadoItemPath } from '../routes/paths';

/** Link absoluto de uma mercadoria, pronto para enviar a outra pessoa. */
export function linkDaMercadoria(itemId: string): string {
  return new URL(mercadoItemPath(itemId), window.location.origin).href;
}

/**
 * Abre a folha nativa de compartilhamento quando o navegador oferece (celular) e,
 * nos demais casos, copia o link para a área de transferência.
 */
export async function compartilharMercadoria(
  itemId: string,
  nome: string
): Promise<'compartilhado' | 'copiado'> {
  const url = linkDaMercadoria(itemId);
  if (typeof navigator.share === 'function') {
    try {
      await navigator.share({ title: nome, text: `${nome} — Mercado`, url });
      return 'compartilhado';
    } catch (erro) {
      // Cancelar a folha nativa não é falha de compartilhamento: não copia o link.
      if (erro instanceof DOMException && erro.name === 'AbortError') return 'compartilhado';
    }
  }
  await navigator.clipboard.writeText(url);
  return 'copiado';
}
