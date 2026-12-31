import React from 'react';
import { BuscaDeJogadores } from './BuscaDeJogadores';
import { ListaDeAmigos } from './ListaDeAmigos';
import { ListaDePedidos } from './ListaDePedidos';
import { useAmigos } from './useAmigos';

export const PainelDeAmigos: React.FC = () => {
  const estado = useAmigos();

  return (
    <section aria-label="Amigos" className="space-y-6">
      <BuscaDeJogadores estado={estado} />
      {estado.erro && <p role="alert" className="font-serif text-sm text-red-300">{estado.erro}</p>}
      {estado.mensagem && <p role="status" className="font-serif text-sm text-[#c5a059]">{estado.mensagem}</p>}
      <ListaDePedidos estado={estado} />
      <ListaDeAmigos estado={estado} />
    </section>
  );
};

export default PainelDeAmigos;
