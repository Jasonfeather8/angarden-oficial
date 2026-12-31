import React from 'react';
import { X } from 'lucide-react';
import { MedievalFrame } from '@/components/MedievalFrame';
import { Portal } from '@/components/ui/Portal';
import type { useTrocas } from './useTrocas';
import { PainelDeVendaAoMercado } from './PainelDeVendaAoMercado';

type EstadoTrocas = ReturnType<typeof useTrocas>;

interface ModalDeVendaAoMercadoProps {
  trocas: EstadoTrocas;
  saldo: number;
  onClose: () => void;
}

export const ModalDeVendaAoMercado: React.FC<ModalDeVendaAoMercadoProps> = ({ trocas, saldo, onClose }) => (
  <Portal>
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/85 backdrop-blur-xs overflow-y-auto" onClick={onClose}>
      <div className="my-auto w-full max-w-3xl" onClick={(event) => event.stopPropagation()}>
        <MedievalFrame title="Vender ao mercado" subtitle="Venda imediata por 50% do valor de catálogo" headerRight={<button type="button" onClick={onClose} title="Fechar" aria-label="Fechar" className="rounded-xs p-1 text-[#8c6b41] transition-colors hover:text-[#f2dfa8] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a]"><X size={18} /></button>}>
          <div className="max-h-[80vh] overflow-y-auto p-2 sm:p-3.5 custom-scrollbar"><PainelDeVendaAoMercado trocas={trocas} saldo={saldo} /></div>
        </MedievalFrame>
      </div>
    </div>
  </Portal>
);

export default ModalDeVendaAoMercado;
