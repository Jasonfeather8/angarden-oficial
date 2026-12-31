import React from 'react';

/**
 * Vitrine do item carregada sob demanda: o desenho em canvas do card só é
 * baixado quando o jogador abre a informação ou passa o mouse sobre a linha.
 */
export const ModalInfoDoItemLazy = React.lazy(() =>
  import('./ModalInfoDoItem').then((m) => ({ default: m.ModalInfoDoItem }))
);

export const preloadModalInfoDoItem = () => {
  void import('./ModalInfoDoItem');
};
