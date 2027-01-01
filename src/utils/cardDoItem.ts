import type { PaletaDoItem } from '../components/mercado/temaDoItem';
import { normalizarBusca } from './normalizarBusca';

export interface ArteDoCard {
  nome: string;
  paleta: PaletaDoItem;
  /** Arte do item no Storage. Sem ela, o card desenha o ícone do sistema. */
  imagemUrl?: string;
  /** SVG do ícone do sistema já serializado (ver `capturarSvgDoElemento`). */
  svgDoIcone?: string;
}

/** Card de vitrine: retrato curto, medida boa para imprimir e compartilhar. */
export const CARD_LARGURA = 1000;
export const CARD_ALTURA = 1150;

/** Moldura: afastamento das bordas e filete interno paralelo. */
const MOLDURA_MARGEM = 28;
const MOLDURA_FILETE = MOLDURA_MARGEM + 12;
/** Respiro entre a moldura e o conteúdo, e entre a arte e a placa do nome. */
const FOLGA_INTERNA = 22;
const GAP_ARTE_NOME = 46;
/** Arte quadrada, limitada pela largura; a altura cede o que o nome precisar. */
const ARTE_LADO_MAX = 800;
/** Placa do nome: folga vertical, largura máxima e espaço dos losangos das pontas. */
const PLACA_PADDING_Y = 22;
const PLACA_LARGURA_MAX = 760;
const PLACA_VAO = 120;

const FONTE_TITULO = 'Cinzel, serif';
const FONTE_TEXTO = 'EB Garamond, serif';

/** Espiral rúnica gravada no fundo das ranhuras (mesma de `MolduraDeItem`). */
const RUNA =
  'M 50 20 C 30 20 20 35 20 50 C 20 70 35 80 50 80 C 68 80 78 66 78 50 C 78 36 68 28 54 28 C 42 28 34 36 34 48 C 34 58 42 64 52 64 C 60 64 64 58 64 52 C 64 46 58 44 52 44';

const aguardarFontes = async () => {
  try {
    if (!document.fonts) return;
    await document.fonts.ready;
    await Promise.all([
      document.fonts.load(`700 80px ${FONTE_TITULO}`),
      document.fonts.load(`400 40px ${FONTE_TEXTO}`),
    ]);
  } catch {
    // Sem a fonte oficial o desenho segue com a serifada do sistema.
  }
};

interface ImagemCarregada {
  imagem: HTMLImageElement;
  /** Endereço temporário do blob, liberado depois do desenho. */
  endereco?: string;
}

const carregarImagem = async (url?: string): Promise<ImagemCarregada | null> => {
  if (!url) return null;
  try {
    const resposta = await fetch(url, { mode: 'cors', credentials: 'omit' });
    if (!resposta.ok) return null;
    const blob = await resposta.blob();
    const endereco = URL.createObjectURL(blob);
    const imagem = await new Promise<HTMLImageElement>((resolver, rejeitar) => {
      const elemento = new Image();
      elemento.onload = () => resolver(elemento);
      elemento.onerror = () => rejeitar(new Error('arte ilegível'));
      elemento.src = endereco;
    });
    return { imagem, endereco };
  } catch {
    // CORS, rede ou arquivo ausente: o card sai com o símbolo do sistema.
    return null;
  }
};

const carregarIcone = async (svg?: string): Promise<ImagemCarregada | null> => {
  const markup = String(svg || '').trim();
  if (!markup.startsWith('<svg')) return null;
  return carregarImagem(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`);
};

/**
 * Serializa o ícone do sistema que está na tela para desenhar no card quando o
 * item não tem arte. O `width`/`height` do viewBox precisa entrar na cópia: fora
 * do documento o SVG sem medida vira 300x150 e a figura sai deformada.
 */
export function capturarSvgDoElemento(elemento: Element | null | undefined): string | undefined {
  const svg = elemento instanceof SVGElement ? elemento : elemento?.querySelector('svg');
  if (!svg) return undefined;
  const copia = svg.cloneNode(true) as SVGElement;
  const viewBox = (copia.getAttribute('viewBox') || '0 0 64 64').split(/[\s,]+/).map(Number);
  if (!copia.getAttribute('width')) copia.setAttribute('width', String(viewBox[2] || 64));
  if (!copia.getAttribute('height')) copia.setAttribute('height', String(viewBox[3] || 64));
  if (!copia.getAttribute('xmlns')) copia.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  copia.removeAttribute('class');
  // `currentColor` não existe fora do documento: sem a cor explícita o traço vira preto.
  copia.setAttribute('style', 'color:#e6ddc5');
  return new XMLSerializer().serializeToString(copia);
}

const caminhoArredondado = (
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  largura: number,
  altura: number,
  raio: number
) => {
  const r = Math.max(0, Math.min(raio, largura / 2, altura / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + largura, y, x + largura, y + altura, r);
  ctx.arcTo(x + largura, y + altura, x, y + altura, r);
  ctx.arcTo(x, y + altura, x, y, r);
  ctx.arcTo(x, y, x + largura, y, r);
  ctx.closePath();
};

const caminhoLosango = (ctx: CanvasRenderingContext2D, cx: number, cy: number, raio: number) => {
  ctx.beginPath();
  ctx.moveTo(cx, cy - raio);
  ctx.lineTo(cx + raio, cy);
  ctx.lineTo(cx, cy + raio);
  ctx.lineTo(cx - raio, cy);
  ctx.closePath();
};

const desenharLosango = (
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  raio: number,
  cor: string
) => {
  caminhoLosango(ctx, cx, cy, raio);
  ctx.fillStyle = cor;
  ctx.fill();
};

const medirEspacado = (ctx: CanvasRenderingContext2D, texto: string, espaco: number): number => {
  let largura = 0;
  for (const caractere of texto) largura += ctx.measureText(caractere).width + espaco;
  return Math.max(0, largura - espaco);
};

const desenharEspacado = (
  ctx: CanvasRenderingContext2D,
  texto: string,
  centroX: number,
  baseY: number,
  espaco: number
) => {
  let x = centroX - medirEspacado(ctx, texto, espaco) / 2;
  for (const caractere of texto) {
    ctx.fillText(caractere, x, baseY);
    x += ctx.measureText(caractere).width + espaco;
  }
};

const quebrarLinhas = (
  ctx: CanvasRenderingContext2D,
  texto: string,
  larguraMaxima: number,
  espaco: number
): string[] => {
  const palavras = texto.split(/\s+/).filter(Boolean);
  const linhas: string[] = [];
  let atual = '';
  for (const palavra of palavras) {
    const teste = atual ? `${atual} ${palavra}` : palavra;
    if (atual && medirEspacado(ctx, teste, espaco) > larguraMaxima) {
      linhas.push(atual);
      atual = palavra;
    } else {
      atual = teste;
    }
  }
  if (atual) linhas.push(atual);
  return linhas.length ? linhas : [''];
};

interface NomeAjustado {
  tamanho: number;
  espaco: number;
  linhas: string[];
  /** Altura que a placa vai ocupar, já com a folga de cima e de baixo. */
  altura: number;
}

/**
 * Nome em uma linha enquanto ele couber em corpo legível; nomes longos descem
 * para duas linhas em vez de encolher até sumir.
 */
const ajustarNome = (ctx: CanvasRenderingContext2D, nome: string, larguraMaxima: number): NomeAjustado => {
  const espaco = 6;
  const maiusculo = nome.toUpperCase();
  const montar = (tamanho: number, linhas: string[]): NomeAjustado => ({
    tamanho,
    espaco,
    linhas,
    altura: linhas.length * tamanho * 1.32 + PLACA_PADDING_Y * 2,
  });

  for (let tamanho = 52; tamanho >= 34; tamanho -= 2) {
    ctx.font = `700 ${tamanho}px ${FONTE_TITULO}`;
    if (medirEspacado(ctx, maiusculo, espaco) <= larguraMaxima) return montar(tamanho, [maiusculo]);
  }
  for (let tamanho = 40; tamanho >= 22; tamanho -= 2) {
    ctx.font = `700 ${tamanho}px ${FONTE_TITULO}`;
    const linhas = quebrarLinhas(ctx, maiusculo, larguraMaxima, espaco);
    if (linhas.length <= 2) return montar(tamanho, linhas);
  }
  ctx.font = `700 22px ${FONTE_TITULO}`;
  return montar(22, quebrarLinhas(ctx, maiusculo, larguraMaxima, espaco).slice(0, 2));
};

const desenharFundo = (ctx: CanvasRenderingContext2D, paleta: PaletaDoItem, centroArteY: number) => {
  const gradiente = ctx.createLinearGradient(0, 0, CARD_LARGURA * 0.4, CARD_ALTURA);
  gradiente.addColorStop(0, paleta.fundoAlto);
  gradiente.addColorStop(0.55, paleta.fundoBaixo);
  gradiente.addColorStop(1, '#05070a');
  ctx.fillStyle = gradiente;
  ctx.fillRect(0, 0, CARD_LARGURA, CARD_ALTURA);

  // Metal escovado: hairlines horizontais, como as placas do catálogo.
  ctx.save();
  ctx.globalAlpha = 0.1;
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 1;
  for (let y = 0; y < CARD_ALTURA; y += 6) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(CARD_LARGURA, y + 0.5);
    ctx.stroke();
  }
  ctx.restore();

  const luz = ctx.createRadialGradient(
    CARD_LARGURA / 2,
    centroArteY,
    0,
    CARD_LARGURA / 2,
    centroArteY,
    CARD_LARGURA * 0.95
  );
  luz.addColorStop(0, paleta.halo);
  luz.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = luz;
  ctx.fillRect(0, 0, CARD_LARGURA, CARD_ALTURA);

  if (paleta.haloSecundario) {
    const luzSecundaria = ctx.createRadialGradient(
      CARD_LARGURA * 0.86,
      CARD_ALTURA * 0.76,
      0,
      CARD_LARGURA * 0.86,
      CARD_ALTURA * 0.76,
      CARD_LARGURA * 0.6
    );
    luzSecundaria.addColorStop(0, paleta.haloSecundario);
    luzSecundaria.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = luzSecundaria;
    ctx.fillRect(0, 0, CARD_LARGURA, CARD_ALTURA);
  }

  // Vinheta: fecha as bordas e concentra o olhar no centro.
  const vinheta = ctx.createRadialGradient(
    CARD_LARGURA / 2,
    CARD_ALTURA / 2,
    Math.min(CARD_LARGURA, CARD_ALTURA) * 0.3,
    CARD_LARGURA / 2,
    CARD_ALTURA / 2,
    Math.max(CARD_LARGURA, CARD_ALTURA) * 0.72
  );
  vinheta.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vinheta.addColorStop(1, 'rgba(0, 0, 0, 0.72)');
  ctx.fillStyle = vinheta;
  ctx.fillRect(0, 0, CARD_LARGURA, CARD_ALTURA);
};

/** Brilho do metal: a luz corre pelas diagonais da moldura. */
const gradienteDoMetal = (ctx: CanvasRenderingContext2D, paleta: PaletaDoItem) => {
  const gradiente = ctx.createLinearGradient(0, 0, CARD_LARGURA, CARD_ALTURA);
  gradiente.addColorStop(0, paleta.metalClaro);
  gradiente.addColorStop(0.26, paleta.metalMedio);
  gradiente.addColorStop(0.5, paleta.metalEscuro);
  gradiente.addColorStop(0.74, paleta.metalMedio);
  gradiente.addColorStop(1, paleta.metalClaro);
  return gradiente;
};

const desenharCantoneira = (
  ctx: CanvasRenderingContext2D,
  paleta: PaletaDoItem,
  x: number,
  y: number,
  direcaoX: number,
  direcaoY: number
) => {
  const braco = 54;
  ctx.save();
  ctx.strokeStyle = paleta.acento;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.moveTo(x + direcaoX * braco, y);
  ctx.lineTo(x, y);
  ctx.lineTo(x, y + direcaoY * braco);
  ctx.stroke();
  desenharLosango(ctx, x + direcaoX * 22, y + direcaoY * 22, 7, paleta.acento);
  ctx.restore();
};

/** Moldura metálica do card: metal, filete, cantoneiras e gemas no meio de cada lado. */
const desenharMoldura = (ctx: CanvasRenderingContext2D, paleta: PaletaDoItem) => {
  const m = MOLDURA_MARGEM;
  const f = MOLDURA_FILETE;
  const largura = CARD_LARGURA;
  const altura = CARD_ALTURA;

  ctx.save();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.65)';
  ctx.lineWidth = 9;
  ctx.strokeRect(m - 4.5, m - 4.5, largura - 2 * (m - 4.5), altura - 2 * (m - 4.5));

  ctx.strokeStyle = gradienteDoMetal(ctx, paleta);
  ctx.lineWidth = 5;
  ctx.strokeRect(m, m, largura - 2 * m, altura - 2 * m);

  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = paleta.filete;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(f, f, largura - 2 * f, altura - 2 * f);
  ctx.restore();

  desenharCantoneira(ctx, paleta, f, f, 1, 1);
  desenharCantoneira(ctx, paleta, largura - f, f, -1, 1);
  desenharCantoneira(ctx, paleta, f, altura - f, 1, -1);
  desenharCantoneira(ctx, paleta, largura - f, altura - f, -1, -1);

  desenharLosango(ctx, largura / 2, f, 8, paleta.acento);
  desenharLosango(ctx, largura / 2, altura - f, 8, paleta.acento);
  desenharLosango(ctx, f, altura / 2, 8, paleta.acento);
  desenharLosango(ctx, largura - f, altura / 2, 8, paleta.acento);
};

const desenharRuna = (ctx: CanvasRenderingContext2D, paleta: PaletaDoItem, cx: number, cy: number, lado: number) => {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(lado / 100, lado / 100);
  ctx.globalAlpha = 0.4;
  ctx.strokeStyle = paleta.acento;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.stroke(new Path2D(RUNA));
  ctx.restore();
};

/** Ranhura da arte: chapa afundada, cantoneiras discretas e a figura no centro. */
const desenharPalcoDaArte = (
  ctx: CanvasRenderingContext2D,
  paleta: PaletaDoItem,
  arte: HTMLImageElement | null,
  icone: HTMLImageElement | null,
  x: number,
  y: number,
  lado: number
): boolean => {
  const cx = x + lado / 2;
  const cy = y + lado / 2;

  const chapa = ctx.createLinearGradient(x, y, x + lado, y + lado);
  chapa.addColorStop(0, '#39434e');
  chapa.addColorStop(0.55, '#1e252c');
  chapa.addColorStop(1, '#0f1317');
  caminhoArredondado(ctx, x - 9, y - 9, lado + 18, lado + 18, 8);
  ctx.fillStyle = chapa;
  ctx.fill();
  ctx.strokeStyle = paleta.bordaExterna;
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.save();
  ctx.globalAlpha = 0.7;
  caminhoArredondado(ctx, x - 3, y - 3, lado + 6, lado + 6, 5);
  ctx.strokeStyle = paleta.filete;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  ctx.save();
  caminhoArredondado(ctx, x, y, lado, lado, 3);
  ctx.clip();
  const fundo = ctx.createRadialGradient(cx, cy, 0, cx, cy, lado * 0.72);
  fundo.addColorStop(0, '#2b343d');
  fundo.addColorStop(1, '#0a0d11');
  ctx.fillStyle = fundo;
  ctx.fillRect(x, y, lado, lado);

  let usouArte = false;
  if (arte) {
    const larguraArte = arte.naturalWidth || arte.width;
    const alturaArte = arte.naturalHeight || arte.height;
    if (larguraArte && alturaArte) {
      const escala = Math.max(lado / larguraArte, lado / alturaArte);
      const larguraFinal = larguraArte * escala;
      const alturaFinal = alturaArte * escala;
      ctx.drawImage(arte, x + (lado - larguraFinal) / 2, y + (lado - alturaFinal) / 2, larguraFinal, alturaFinal);
      usouArte = true;
    }
  } else if (icone) {
    const larguraIcone = icone.naturalWidth || icone.width;
    const alturaIcone = icone.naturalHeight || icone.height;
    const escala = Math.min((lado * 0.52) / larguraIcone, (lado * 0.52) / alturaIcone);
    const larguraFinal = larguraIcone * escala;
    const alturaFinal = alturaIcone * escala;
    ctx.save();
    ctx.shadowColor = paleta.acento;
    ctx.shadowBlur = 26;
    ctx.drawImage(icone, cx - larguraFinal / 2, cy - alturaFinal / 2, larguraFinal, alturaFinal);
    ctx.restore();
  } else {
    desenharRuna(ctx, paleta, cx, cy, lado * 0.5);
  }

  // Sombra interna em camadas: a arte parece afundada sob a chapa.
  const camadas: [number, number][] = [
    [30, 0.2],
    [18, 0.16],
    [8, 0.14],
  ];
  ctx.save();
  camadas.forEach(([espessura, alpha]) => {
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = espessura;
    ctx.strokeRect(x, y, lado, lado);
  });
  ctx.restore();
  ctx.restore();

  const braco = 22;
  ctx.save();
  ctx.globalAlpha = 0.7;
  ctx.strokeStyle = paleta.acento;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.moveTo(x, y + braco);
  ctx.lineTo(x, y);
  ctx.lineTo(x + braco, y);
  ctx.moveTo(x + lado - braco, y);
  ctx.lineTo(x + lado, y);
  ctx.lineTo(x + lado, y + braco);
  ctx.moveTo(x + lado, y + lado - braco);
  ctx.lineTo(x + lado, y + lado);
  ctx.lineTo(x + lado - braco, y + lado);
  ctx.moveTo(x + braco, y + lado);
  ctx.lineTo(x, y + lado);
  ctx.lineTo(x, y + lado - braco);
  ctx.stroke();
  ctx.restore();

  return usouArte;
};

/** Placa do nome: discreta, com filete fino e uma gema em cada ponta. */
const desenharPlacaDoNome = (
  ctx: CanvasRenderingContext2D,
  paleta: PaletaDoItem,
  medida: NomeAjustado,
  centroX: number,
  topoY: number,
  larguraMaxima: number
) => {
  const { tamanho, espaco, linhas, altura } = medida;
  const alturaLinha = tamanho * 1.32;
  const larguraTexto = Math.max(...linhas.map((linha) => medirEspacado(ctx, linha, espaco)));
  const largura = Math.min(larguraMaxima, Math.max(larguraTexto + PLACA_VAO, 340));
  const x = centroX - largura / 2;

  ctx.save();
  ctx.globalAlpha = 0.88;
  caminhoArredondado(ctx, x, topoY, largura, altura, 7);
  ctx.fillStyle = paleta.placaFundo;
  ctx.fill();
  ctx.restore();

  ctx.save();
  caminhoArredondado(ctx, x, topoY, largura, altura, 7);
  ctx.strokeStyle = paleta.placaBorda;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.globalAlpha = 0.35;
  caminhoArredondado(ctx, x + 6, topoY + 6, largura - 12, altura - 12, 4);
  ctx.strokeStyle = paleta.filete;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  desenharLosango(ctx, x + 16, topoY + altura / 2, 6, paleta.acento);
  desenharLosango(ctx, x + largura - 16, topoY + altura / 2, 6, paleta.acento);

  ctx.save();
  ctx.font = `700 ${tamanho}px ${FONTE_TITULO}`;
  ctx.fillStyle = paleta.titulo;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  linhas.forEach((linha, indice) => {
    desenharEspacado(ctx, linha, centroX, topoY + PLACA_PADDING_Y + alturaLinha * (indice + 0.5), espaco);
  });
  ctx.restore();
};

const nomeDoArquivo = (nome: string) => {
  const apelido = normalizarBusca(nome)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `card-${apelido || 'item'}.png`;
};

const liberar = (...carregadas: (ImagemCarregada | null)[]) => {
  carregadas.forEach((carregada) => {
    if (carregada?.endereco) URL.revokeObjectURL(carregada.endereco);
  });
};

/**
 * Desenha o card inteiro — moldura metálica, arte e nome — na tela que será
 * exibida. É essa mesma tela que a exportação baixa, então o arquivo sai igual
 * ao card. Devolve `false` quando o item não trouxe arte legível e o símbolo do
 * sistema entrou no lugar dela.
 */
export async function desenharCardDoItem(tela: HTMLCanvasElement, arte: ArteDoCard): Promise<boolean> {
  await aguardarFontes();
  const ctx = tela.getContext('2d');
  if (!ctx) throw new Error('Não foi possível preparar o desenho do card.');

  const [foto, icone] = await Promise.all([carregarImagem(arte.imagemUrl), carregarIcone(arte.svgDoIcone)]);

  try {
    const { paleta, nome } = arte;
    // O nome é medido primeiro: a altura da placa decide o tamanho da arte, para
    // o card ficar sempre equilibrado, com folgas iguais em cima e embaixo.
    const medida = ajustarNome(ctx, nome, PLACA_LARGURA_MAX - PLACA_VAO);
    const disponivel =
      CARD_ALTURA - 2 * (MOLDURA_MARGEM + FOLGA_INTERNA) - GAP_ARTE_NOME - medida.altura;
    const ladoArte = Math.max(320, Math.min(ARTE_LADO_MAX, disponivel));
    const bloco = ladoArte + GAP_ARTE_NOME + medida.altura;
    const xArte = (CARD_LARGURA - ladoArte) / 2;
    const yArte = MOLDURA_MARGEM + FOLGA_INTERNA + (CARD_ALTURA - 2 * (MOLDURA_MARGEM + FOLGA_INTERNA) - bloco) / 2;

    desenharFundo(ctx, paleta, yArte + ladoArte / 2);
    desenharMoldura(ctx, paleta);
    const usouArte = desenharPalcoDaArte(
      ctx,
      paleta,
      foto?.imagem ?? null,
      icone?.imagem ?? null,
      xArte,
      yArte,
      ladoArte
    );
    desenharPlacaDoNome(ctx, paleta, medida, CARD_LARGURA / 2, yArte + ladoArte + GAP_ARTE_NOME, PLACA_LARGURA_MAX);
    return usouArte;
  } finally {
    liberar(foto, icone);
  }
}

/** Baixa a própria tela do card: o arquivo é exatamente o que está à vista. */
export function exportarTelaDoCard(tela: HTMLCanvasElement, nome: string): Promise<string> {
  const arquivo = nomeDoArquivo(nome);
  return new Promise<string>((resolver, rejeitar) => {
    tela.toBlob((blob) => {
      if (!blob) {
        rejeitar(new Error('Não foi possível gerar o arquivo do card.'));
        return;
      }
      const endereco = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = endereco;
      link.download = arquivo;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(endereco), 2000);
      resolver(arquivo);
    }, 'image/png');
  });
}
