/**
 * Fonte única das chaves do cache de tela (`useAsyncData`).
 * Não importa nada: telas, serviços e o pré-aquecimento precisam usar exatamente
 * a mesma chave, e serviços não podem depender do módulo de pré-aquecimento.
 */
export const cacheKeys = {
  acervoPersonagens: (tenantId?: string | null) => `acervo-personagens:${tenantId ?? ''}`,
  limiteFichasDoJogador: (userId?: string | null) => `limite-fichas-jogador:${userId ?? ''}`,
  personagensResumo: (tenantId?: string | null) => `personagens-resumo:${tenantId ?? ''}`,
  mestreFichas: (tenantId?: string | null) => `mestre-fichas:${tenantId ?? ''}`,
  mestreResumo: (tenantId?: string | null) => `mestre-fichas:resumo:${tenantId ?? ''}`,
  grimorioBloqueios: (tenantId?: string | null) => `grimorio-bloqueios:${tenantId ?? ''}`,
  limitesDeFichas: (tenantId?: string | null) => `limites-fichas:${tenantId ?? ''}`,
  perfisDoCliente: (tenantId?: string | null) => `perfis-cliente:${tenantId ?? ''}`,
  cliente: (tenantId?: string | null) => `cliente:${tenantId ?? ''}`,
  proximaSessao: (tenantId?: string | null) => `proxima-sessao:${tenantId ?? ''}`,
  presencasDaSessao: (sessionId?: string | null) => `presencas:${sessionId ?? ''}`,
  historicoSessoes: (tenantId?: string | null) => `historico-sessoes:${tenantId ?? ''}`,
  cronicas: (tenantId?: string | null) => `cronicas:${tenantId ?? ''}`,
  cronicasRecentes: (tenantId?: string | null) => `cronicas-recentes:${tenantId ?? ''}`,
  cronicaCategorias: (tenantId?: string | null) => `cronicas:categorias:${tenantId ?? ''}`,
  cronicaObjetivos: (cronicaId?: string | null) => `cronicas:objetivos:${cronicaId ?? ''}`,
  cronicaNotas: (cronicaId?: string | null) => `cronicas:notas:${cronicaId ?? ''}`,
  cronicaRecompensas: (cronicaId?: string | null) => `cronicas:recompensas:${cronicaId ?? ''}`,
  cronicaParticipantes: (cronicaId?: string | null) => `cronicas:participantes:${cronicaId ?? ''}`,
  cronicaCompanhia: (cronicaId?: string | null) => `cronicas:companhia:${cronicaId ?? ''}`,
  catalogoDoReino: (escopo?: string | null) => `catalogo-reino:${escopo ?? ''}`,
  mercadoNovidades: () => 'mercado-novidades',
  historicoXp: (escopo?: string | null) => `historico-xp:${escopo ?? ''}`,
  progressoArcano: (escopo?: string | null) => `progresso-arcano:${escopo ?? ''}`,
  amigos: (userId?: string | null) => `amigos:${userId ?? ''}`,
  pedidosDeAmizade: (userId?: string | null) => `amigos:pedidos:${userId ?? ''}`,
  pendenciasSociais: (userId?: string | null) => `amigos:pendencias:${userId ?? ''}`,
  itensNegociaveis: (characterId?: string | null) => `trocas:itens:${characterId ?? ''}`,
  propostasDeTroca: (characterId?: string | null) => `trocas:propostas:${characterId ?? ''}`,
  propostasDaMesa: (tenantId?: string | null) => `trocas:mesa:${tenantId ?? ''}`,
  /** O acervo é global, mas o Administrador enxerga também o que está oculto. */
  biblioteca: (papel?: string | null) => `biblioteca:${papel ?? ''}`,
};

/** Prefixos para descartar de uma vez todas as entradas de uma família de chaves. */
export const cacheKeyPrefixes = {
  acervoPersonagens: 'acervo-personagens',
  mestreFichas: 'mestre-fichas:',
  amigos: 'amigos:',
  trocas: 'trocas:',
  grimorioBloqueios: 'grimorio-bloqueios:',
  proximaSessao: 'proxima-sessao:',
  presencas: 'presencas:',
  historicoSessoes: 'historico-sessoes:',
  cronicas: 'cronicas',
  catalogoDoReino: 'catalogo-reino:',
  mercadoNovidades: 'mercado-novidades',
  historicoXp: 'historico-xp:',
  progressoArcano: 'progresso-arcano:',
  biblioteca: 'biblioteca:',
};
