import React, { useState } from 'react';
import { Search, Send, UserPlus, Users } from 'lucide-react';
import { PainelSecao } from '@/components/ui/PainelSecao';
import { PlacaMetrica } from '@/components/ui/PlacaMetrica';
import { ToolbarButton } from '@/components/ui/ToolbarButton';
import { BuscaDeJogadores } from './BuscaDeJogadores';
import { ListaDeAmigos } from './ListaDeAmigos';
import { ListaDePedidos } from './ListaDePedidos';
import { useAmigos } from './useAmigos';

export const PainelDeAmigos: React.FC = () => {
  const estado = useAmigos();
  const [vista, setVista] = useState<'amigos' | 'pedidos' | 'busca'>('amigos');

  return (
    <PainelSecao icon={<Users className="h-4 w-4" />} title="Amigos" contentClassName="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <PlacaMetrica
          icon={<Users size={18} />}
          valor={estado.amigos.isLoading ? '—' : estado.amigos.data?.length ?? 0}
          rotulo="Amigos"
        />
        <PlacaMetrica
          icon={<UserPlus size={18} />}
          valor={estado.pedidos.isLoading ? '—' : estado.pedidosRecebidos.length}
          rotulo="Pedidos recebidos"
        />
        <PlacaMetrica
          icon={<Send size={18} />}
          valor={estado.pedidos.isLoading ? '—' : estado.pedidosEnviados.length}
          rotulo="Pedidos enviados"
        />
      </div>

      <div className="flex flex-wrap gap-2">
        <ToolbarButton
          icon={<Search size={14} />}
          variant={vista === 'busca' ? 'primary' : 'secondary'}
          aria-pressed={vista === 'busca'}
          onClick={() => setVista('busca')}
        >
          Buscar jogador
        </ToolbarButton>
        <ToolbarButton
          icon={<UserPlus size={14} />}
          variant={vista === 'pedidos' ? 'primary' : 'secondary'}
          aria-pressed={vista === 'pedidos'}
          onClick={() => setVista('pedidos')}
        >
          Pedidos
          {estado.pedidosRecebidos.length > 0 && (
            <span className="rounded-xs border border-[#8c6b41]/60 bg-[#2a1d10]/80 px-1.5 py-0.5 font-cinzel text-[9px] text-[#d4af37]">
              {estado.pedidosRecebidos.length}
            </span>
          )}
        </ToolbarButton>
        <ToolbarButton
          icon={<Users size={14} />}
          variant={vista === 'amigos' ? 'primary' : 'secondary'}
          aria-pressed={vista === 'amigos'}
          onClick={() => setVista('amigos')}
        >
          Meus amigos
        </ToolbarButton>
      </div>

      {estado.erro && <p role="alert" className="font-serif text-sm text-red-300">{estado.erro}</p>}
      {estado.mensagem && <p role="status" className="font-serif text-sm text-[#c5a059]">{estado.mensagem}</p>}

      {vista === 'busca' ? (
        <BuscaDeJogadores estado={estado} />
      ) : vista === 'pedidos' ? (
        <ListaDePedidos estado={estado} />
      ) : (
        <ListaDeAmigos estado={estado} />
      )}
    </PainelSecao>
  );
};

export default PainelDeAmigos;
