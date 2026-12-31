import { buscarJogadores } from './friendService';
import { withTimeout } from '@/utils/withTimeout';

export const TERMO_MINIMO_BUSCA_JOGADOR = 3;

export const chaveBuscaDeJogadores = (termo: string) => ['amigos', 'busca', termo];

export const carregarBuscaDeJogadores = (termo: string) => withTimeout(buscarJogadores(termo));
