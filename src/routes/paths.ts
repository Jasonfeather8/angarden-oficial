/** Fonte única das URLs navegáveis do sistema. */
export const ROUTES = {
  login: '/login',
  cadastro: '/cadastro',
  recuperarSenha: '/recuperar-senha',
  redefinirSenha: '/reset-password',
  authCallback: '/auth/callback',
  dashboard: '/dashboard',
  personagens: '/personagens',
  ficha: '/ficha/:characterId',
  mercado: '/mercado',
  mercadoEstoque: '/mercado/estoque',
  grimorio: '/grimorio',
  biblioteca: '/biblioteca',
  cronicas: '/cronicas',
  cronicaDetalhe: '/cronicas/:cronicaId',
  conviteCronica: '/cronicas/convite/:token',
  conviteAmizade: '/convites/amizade/:token',
  painelMestre: '/painel-mestre',
  perfil: '/perfil',
  acessoNegado: '/acesso-negado',
  admin: {
    root: '/admin',
    solicitacoes: '/admin/solicitacoes',
    clientes: '/admin/clientes',
    campanhas: '/admin/campanhas',
    midia: '/admin/midia',
    importarMagias: '/admin/importar-magias',
    biblioteca: '/admin/biblioteca',
  },
} as const;

/** Monta a URL dedicada de uma ficha técnica. */
export const fichaPath = (characterId: string): string =>
  `/ficha/${encodeURIComponent(characterId)}`;

/** Monta a URL dedicada da crônica aberta, que agora tem rota própria. */
export const cronicaPath = (cronicaId: string): string =>
  `/cronicas/${encodeURIComponent(cronicaId)}`;

export const conviteCronicaPath = (token: string): string =>
  `/cronicas/convite/${encodeURIComponent(token)}`;

export const conviteAmizadePath = (token: string): string =>
  `/convites/amizade/${encodeURIComponent(token)}`;

/** Parâmetro de URL que abre uma mercadoria compartilhada do Mercado. */
export const MERCADO_ITEM_PARAM = 'item';

/** URL dedicada de uma mercadoria do Mercado (link compartilhável). */
export const mercadoItemPath = (itemId: string): string =>
  `${ROUTES.mercado}?${MERCADO_ITEM_PARAM}=${encodeURIComponent(itemId)}`;

export const isCronicaRoute = (pathname: string): boolean => pathname.startsWith('/cronicas/');

/** O menu "Personagens" permanece ativo enquanto uma ficha estiver aberta. */
export const isFichaRoute = (pathname: string): boolean => pathname.startsWith('/ficha/');
