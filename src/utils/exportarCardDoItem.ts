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

export interface ResultadoDaExportacao {
  /** Nome do arquivo baixado. */
  arquivo: string;
  /** O item não tinha arte: o desenho saiu com o símbolo do sistema. */
  semArte: boolean;
}

/** Card de vitrine: retrato 4:5, medida boa para imprimir e compartilhar. */
const CARD_LARGURA = 1080;
const CARD_ALTURA = 1350;
/** Arte ornamentada: quadrado, a mesma proporção da moldura do catálogo. */
const ARTE_LADO = 1024;

const MARCA = '/brand/angarden-arvore.png';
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

const desenharLosango = (ctx: CanvasRenderingContext2D, cx: number, cy: number, raio: number, cor: string) => {
  ctx.beginPath();
  ctx.moveTo(cx, cy - raio);
  ctx.lineTo(cx + raio, cy);
  ctx.lineTo(cx, cy + raio);
  ctx.lineTo(cx - raio, cy);
  ctx.closePath();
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

/** Nome do item em no máximo duas linhas: a fonte diminui até caber no palco. */
const ajustarNome = (ctx: CanvasRenderingContext2D, nome: string, larguraMaxima: number) => {
  const espaco = 5;
  for (let tamanho = 56; tamanho >= 28; tamanho -= 2) {
    ctx.font = `700 ${tamanho}px ${FONTE_TITULO}`;
    const linhas = quebrarLinhas(ctx, nome.toUpperCase(), larguraMaxima, espaco);
    if (linhas.length <= 2) return { tamanho, espaco, linhas };
  }
  ctx.font = `700 28px ${FONTE_TITULO}`;
  return { tamanho: 28, espaco, linhas: quebrarLinhas(ctx, nome.toUpperCase(), larguraMaxima, espaco) };
};

const desenharFundo = (ctx: CanvasRenderingContext2D, paleta: PaletaDoItem, largura: number, altura: number) => {
  const gradiente = ctx.createLinearGradient(0, 0, largura * 0.4, altura);
  gradiente.addColorStop(0, paleta.fundoAlto);
  gradiente.addColorStop(0.55, paleta.fundoBaixo);
  gradiente.addColorStop(1, '#05070a');
  ctx.fillStyle = gradiente;
  ctx.fillRect(0, 0, largura, altura);

  // Metal escovado: hairlines horizontais, como as placas do catálogo.
  ctx.save();
  ctx.globalAlpha = 0.16;
  ctx.strokeStyle = '#000000';
  ctx.lineWidth = 1;
  for (let y = 0; y < altura; y += 5) {
    ctx.beginPath();
    ctx.moveTo(0, y + 0.5);
    ctx.lineTo(largura, y + 0.5);
    ctx.stroke();
  }
  ctx.restore();

  const luz = ctx.createRadialGradient(largura / 2, altura * 0.36, 0, largura / 2, altura * 0.36, largura * 0.85);
  luz.addColorStop(0, paleta.halo);
  luz.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = luz;
  ctx.fillRect(0, 0, largura, altura);

  if (paleta.haloSecundario) {
    const luzSecundaria = ctx.createRadialGradient(
      largura * 0.84,
      altura * 0.74,
      0,
      largura * 0.84,
      altura * 0.74,
      largura * 0.6
    );
    luzSecundaria.addColorStop(0, paleta.haloSecundario);
    luzSecundaria.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = luzSecundaria;
    ctx.fillRect(0, 0, largura, altura);
  }

  const vinheta = ctx.createRadialGradient(
    largura / 2,
    altura / 2,
    Math.min(largura, altura) * 0.25,
    largura / 2,
    altura / 2,
    Math.max(largura, altura) * 0.72
  );
  vinheta.addColorStop(0, 'rgba(0, 0, 0, 0)');
  vinheta.addColorStop(1, 'rgba(0, 0, 0, 0.72)');
  ctx.fillStyle = vinheta;
  ctx.fillRect(0, 0, largura, altura);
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

const desenharMoldura = (
  ctx: CanvasRenderingContext2D,
  paleta: PaletaDoItem,
  largura: number,
  altura: number,
  margem: number
) => {
  ctx.save();
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
  ctx.lineWidth = 10;
  ctx.strokeRect(margem - 5, margem - 5, largura - 2 * (margem - 5), altura - 2 * (margem - 5));
  ctx.strokeStyle = paleta.bordaExterna;
  ctx.lineWidth = 5;
  ctx.strokeRect(margem, margem, largura - 2 * margem, altura - 2 * margem);
  ctx.globalAlpha = 0.9;
  ctx.strokeStyle = paleta.filete;
  ctx.lineWidth = 1.5;
  ctx.strokeRect(margem + 12, margem + 12, largura - 2 * (margem + 12), altura - 2 * (margem + 12));
  ctx.globalAlpha = 1;

  const esquerda = margem + 12;
  const topo = margem + 12;
  const direita = largura - margem - 12;
  const base = altura - margem - 12;
  desenharCantoneira(ctx, paleta, esquerda, topo, 1, 1);
  desenharCantoneira(ctx, paleta, direita, topo, -1, 1);
  desenharCantoneira(ctx, paleta, esquerda, base, 1, -1);
  desenharCantoneira(ctx, paleta, direita, base, -1, -1);
  desenharLosango(ctx, largura / 2, topo, 8, paleta.acento);
  desenharLosango(ctx, largura / 2, base, 8, paleta.acento);
  ctx.restore();
};

const desenharDivisor = (ctx: CanvasRenderingContext2D, paleta: PaletaDoItem, centroX: number, y: number, largura: number) => {
  ctx.save();
  ctx.strokeStyle = paleta.filete;
  ctx.lineWidth = 1.5;
  ctx.globalAlpha = 0.85;
  ctx.beginPath();
  ctx.moveTo(centroX - largura / 2, y);
  ctx.lineTo(centroX - 28, y);
  ctx.moveTo(centroX + 28, y);
  ctx.lineTo(centroX + largura / 2, y);
  ctx.stroke();
  ctx.globalAlpha = 1;
  desenharLosango(ctx, centroX, y, 10, paleta.acento);
  ctx.globalAlpha = 0.7;
  desenharLosango(ctx, centroX - 22, y, 4, paleta.filete);
  desenharLosango(ctx, centroX + 22, y, 4, paleta.filete);
  ctx.restore();
};

const desenharRuna = (ctx: CanvasRenderingContext2D, paleta: PaletaDoItem, cx: number, cy: number, lado: number) => {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(lado / 100, lado / 100);
  ctx.globalAlpha = 0.45;
  ctx.strokeStyle = paleta.acento;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.stroke(new Path2D(RUNA));
  ctx.restore();
};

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

  const luz = ctx.createRadialGradient(cx, cy, 0, cx, cy, lado * 0.85);
  luz.addColorStop(0, paleta.halo);
  luz.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = luz;
  ctx.fillRect(x - lado * 0.35, y - lado * 0.35, lado * 1.7, lado * 1.7);

  const chapa = ctx.createLinearGradient(x, y, x + lado, y + lado);
  chapa.addColorStop(0, '#3a4550');
  chapa.addColorStop(0.5, '#20272f');
  chapa.addColorStop(1, '#11151a');
  caminhoArredondado(ctx, x - 12, y - 12, lado + 24, lado + 24, 10);
  ctx.fillStyle = chapa;
  ctx.fill();
  ctx.strokeStyle = paleta.bordaExterna;
  ctx.lineWidth = 3;
  ctx.stroke();

  caminhoArredondado(ctx, x - 4, y - 4, lado + 8, lado + 8, 6);
  ctx.strokeStyle = paleta.filete;
  ctx.lineWidth = 1.5;
  ctx.stroke();

  ctx.save();
  caminhoArredondado(ctx, x, y, lado, lado, 4);
  ctx.clip();
  const fundo = ctx.createRadialGradient(cx, cy, 0, cx, cy, lado * 0.7);
  fundo.addColorStop(0, '#2a333d');
  fundo.addColorStop(1, '#0b0e12');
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
    const escala = Math.min((lado * 0.6) / larguraIcone, (lado * 0.6) / alturaIcone);
    const larguraFinal = larguraIcone * escala;
    const alturaFinal = alturaIcone * escala;
    ctx.save();
    ctx.shadowColor = paleta.acento;
    ctx.shadowBlur = 30;
    ctx.drawImage(icone, cx - larguraFinal / 2, cy - alturaFinal / 2, larguraFinal, alturaFinal);
    ctx.restore();
  } else {
    desenharRuna(ctx, paleta, cx, cy, lado * 0.5);
  }

  // Sombra interna da ranhura, para a arte parecer afundada na chapa.
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.8)';
  ctx.lineWidth = 26;
  ctx.strokeRect(x - 13, y - 13, lado + 26, lado + 26);
  ctx.restore();

  // Cantoneiras douradas sobre a arte (as mesmas da moldura do catálogo).
  const braco = 26;
  ctx.save();
  ctx.globalAlpha = 0.85;
  ctx.strokeStyle = paleta.acento;
  ctx.lineWidth = 2;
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

const desenharMedalhao = (ctx: CanvasRenderingContext2D, paleta: PaletaDoItem, x: number, y: number, raio: number) => {
  const gradiente = ctx.createLinearGradient(x, y - raio, x, y + raio);
  gradiente.addColorStop(0, paleta.medalhaoFundo);
  gradiente.addColorStop(1, '#0d0f12');
  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, raio, 0, Math.PI * 2);
  ctx.fillStyle = gradiente;
  ctx.fill();
  ctx.strokeStyle = paleta.medalhaoBorda;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.fillStyle = paleta.medalhaoTexto;
  ctx.font = `700 ${Math.round(raio * 1.05)}px ${FONTE_TITULO}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(paleta.simboloNivel, x, y + 1);
  ctx.restore();
};

/** Placa do nome: retorna a altura ocupada, para posicionar os ornamentos de baixo. */
const desenharPlacaDoNome = (
  ctx: CanvasRenderingContext2D,
  paleta: PaletaDoItem,
  nome: string,
  centroX: number,
  topoY: number,
  larguraMaxima: number
): number => {
  const { tamanho, espaco, linhas } = ajustarNome(ctx, nome, larguraMaxima - 120);
  const alturaLinha = tamanho * 1.35;
  const larguraTexto = Math.max(...linhas.map((linha) => medirEspacado(ctx, linha, espaco)));
  const largura = Math.min(larguraMaxima, larguraTexto + 130);
  const altura = linhas.length * alturaLinha + 46;
  const x = centroX - largura / 2;

  caminhoArredondado(ctx, x, topoY, largura, altura, 10);
  ctx.fillStyle = paleta.placaFundo;
  ctx.fill();
  ctx.strokeStyle = paleta.placaBorda;
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.save();
  ctx.globalAlpha = 0.75;
  caminhoArredondado(ctx, x + 7, topoY + 7, largura - 14, altura - 14, 6);
  ctx.strokeStyle = paleta.filete;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.restore();

  desenharLosango(ctx, x + 16, topoY + altura / 2, 6, paleta.acento);
  desenharLosango(ctx, x + largura - 16, topoY + altura / 2, 6, paleta.acento);

  ctx.save();
  ctx.fillStyle = paleta.titulo;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(0, 0, 0, 0.85)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  linhas.forEach((linha, indice) => {
    desenharEspacado(ctx, linha, centroX, topoY + 23 + alturaLinha * (indice + 0.5), espaco);
  });
  ctx.restore();

  return altura;
};

const caixasMedidas = new Map<string, { x: number; y: number; largura: number; altura: number } | null>();

/** Caixa realmente desenhada da arte, em pixels do arquivo (a marca vem com margem transparente). */
const medirCaixaVisivel = (imagem: HTMLImageElement) => {
  const chave = imagem.src;
  if (caixasMedidas.has(chave)) return caixasMedidas.get(chave) ?? null;
  const largura = imagem.naturalWidth || imagem.width;
  const altura = imagem.naturalHeight || imagem.height;
  if (!largura || !altura) return null;

  const reducao = Math.min(1, 400 / Math.max(largura, altura));
  const ladoLargura = Math.max(1, Math.round(largura * reducao));
  const ladoAltura = Math.max(1, Math.round(altura * reducao));
  const tela = document.createElement('canvas');
  tela.width = ladoLargura;
  tela.height = ladoAltura;
  const ctx = tela.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(imagem, 0, 0, ladoLargura, ladoAltura);
  const pixels = ctx.getImageData(0, 0, ladoLargura, ladoAltura).data;

  let minX = ladoLargura;
  let minY = ladoAltura;
  let maxX = -1;
  let maxY = -1;
  for (let y = 0; y < ladoAltura; y += 1) {
    for (let x = 0; x < ladoLargura; x += 1) {
      if (pixels[(y * ladoLargura + x) * 4 + 3] <= 8) continue;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }
  }
  tela.width = 0;
  tela.height = 0;

  if (maxX < 0) {
    caixasMedidas.set(chave, null);
    return null;
  }
  const escala = 1 / reducao;
  const caixa = {
    x: minX * escala,
    y: minY * escala,
    largura: (maxX - minX + 1) * escala,
    altura: (maxY - minY + 1) * escala,
  };
  caixasMedidas.set(chave, caixa);
  return caixa;
};

const desenharMarca = (
  ctx: CanvasRenderingContext2D,
  paleta: PaletaDoItem,
  marca: HTMLImageElement | null,
  centroX: number,
  baseY: number,
  alturaAlvo: number
) => {
  const caixa = marca ? medirCaixaVisivel(marca) : null;
  ctx.save();
  ctx.globalAlpha = 0.9;
  if (marca && caixa) {
    const escala = alturaAlvo / caixa.altura;
    const largura = caixa.largura * escala;
    ctx.drawImage(
      marca,
      caixa.x,
      caixa.y,
      caixa.largura,
      caixa.altura,
      centroX - largura / 2,
      baseY - alturaAlvo,
      largura,
      alturaAlvo
    );
  } else {
    ctx.fillStyle = paleta.acento;
    ctx.font = `700 34px ${FONTE_TITULO}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    desenharEspacado(ctx, 'ANGARDEN', centroX, baseY, 8);
  }
  ctx.restore();
};

const nomeDoArquivo = (nome: string, sufixo: string) => {
  const apelido = normalizarBusca(nome)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return `${sufixo}-${apelido || 'item'}.png`;
};

const baixarTela = (tela: HTMLCanvasElement, arquivo: string) =>
  new Promise<void>((resolver, rejeitar) => {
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
      resolver();
    }, 'image/png');
  });

const liberar = (...carregadas: (ImagemCarregada | null)[]) => {
  carregadas.forEach((carregada) => {
    if (carregada?.endereco) URL.revokeObjectURL(carregada.endereco);
  });
};

/**
 * Card de vitrine da mercadoria: arte grande, nome e os ornamentos do sistema.
 * Nenhum atributo entra no arquivo — os dados ficam na tela do item.
 */
export async function exportarCardDoItem(arte: ArteDoCard): Promise<ResultadoDaExportacao> {
  await aguardarFontes();
  const tela = document.createElement('canvas');
  tela.width = CARD_LARGURA;
  tela.height = CARD_ALTURA;
  const ctx = tela.getContext('2d');
  if (!ctx) throw new Error('Não foi possível preparar o desenho do card.');

  const [foto, icone, marca] = await Promise.all([
    carregarImagem(arte.imagemUrl),
    carregarIcone(arte.svgDoIcone),
    carregarImagem(MARCA),
  ]);

  try {
    const { paleta } = arte;
    const ladoArte = 780;
    const xArte = (CARD_LARGURA - ladoArte) / 2;
    const yArte = 138;

    desenharFundo(ctx, paleta, CARD_LARGURA, CARD_ALTURA);
    desenharMoldura(ctx, paleta, CARD_LARGURA, CARD_ALTURA, 38);
    desenharDivisor(ctx, paleta, CARD_LARGURA / 2, 100, 460);
    const usouArte = desenharPalcoDaArte(ctx, paleta, foto?.imagem ?? null, icone?.imagem ?? null, xArte, yArte, ladoArte);
    desenharMedalhao(ctx, paleta, xArte - 2, yArte - 2, 34);

    const topoPlaca = yArte + ladoArte + 52;
    const alturaPlaca = desenharPlacaDoNome(ctx, paleta, arte.nome, CARD_LARGURA / 2, topoPlaca, 880);
    desenharDivisor(ctx, paleta, CARD_LARGURA / 2, topoPlaca + alturaPlaca + 34, 300);
    desenharMarca(ctx, paleta, marca?.imagem ?? null, CARD_LARGURA / 2, 1280, 46);

    const arquivo = nomeDoArquivo(arte.nome, 'card');
    await baixarTela(tela, arquivo);
    return { arquivo, semArte: !usouArte };
  } finally {
    liberar(foto, icone, marca);
  }
}

/**
 * Apenas a arte do item dentro dos ornamentos do sistema, sem nome e sem
 * atributos: é a imagem para usar como estampa, capa ou referência de mesa.
 */
export async function exportarArteOrnamentada(arte: ArteDoCard): Promise<ResultadoDaExportacao> {
  await aguardarFontes();
  const tela = document.createElement('canvas');
  tela.width = ARTE_LADO;
  tela.height = ARTE_LADO;
  const ctx = tela.getContext('2d');
  if (!ctx) throw new Error('Não foi possível preparar o desenho da imagem.');

  const [foto, icone, marca] = await Promise.all([
    carregarImagem(arte.imagemUrl),
    carregarIcone(arte.svgDoIcone),
    carregarImagem(MARCA),
  ]);

  try {
    const { paleta } = arte;
    const ladoArte = 792;
    const xArte = (ARTE_LADO - ladoArte) / 2;
    const yArte = 74;

    desenharFundo(ctx, paleta, ARTE_LADO, ARTE_LADO);
    desenharMoldura(ctx, paleta, ARTE_LADO, ARTE_LADO, 30);
    const usouArte = desenharPalcoDaArte(ctx, paleta, foto?.imagem ?? null, icone?.imagem ?? null, xArte, yArte, ladoArte);
    desenharMedalhao(ctx, paleta, xArte - 2, yArte - 2, 34);
    desenharDivisor(ctx, paleta, ARTE_LADO / 2, yArte + ladoArte + 36, 300);
    desenharMarca(ctx, paleta, marca?.imagem ?? null, ARTE_LADO / 2, 962, 40);

    const arquivo = nomeDoArquivo(arte.nome, 'arte');
    await baixarTela(tela, arquivo);
    return { arquivo, semArte: !usouArte };
  } finally {
    liberar(foto, icone, marca);
  }
}
