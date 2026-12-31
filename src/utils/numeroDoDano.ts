/**
 * Extrai o número de um texto de dano.
 *
 * Os projéteis do Mercado foram cadastrados como "Gdp+15", onde o prefixo não
 * faz parte do dano; a leitura pega o último número do texto para que fichas
 * antigas continuem somando certo (e "15", "15.5" e "15,5" seguem funcionando).
 */
export function numeroDoDano(valor: unknown): number {
  const numeros = String(valor ?? '').match(/-?\d+(?:[.,]\d+)?/g);
  if (!numeros) return 0;
  const numero = Number(numeros[numeros.length - 1].replace(',', '.'));
  return Number.isFinite(numero) ? numero : 0;
}
