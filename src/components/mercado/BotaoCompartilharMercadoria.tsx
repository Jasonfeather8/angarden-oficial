import React, { useEffect, useRef, useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import { clsx } from 'clsx';
import { compartilharMercadoria } from '../../utils/linkDaMercadoria';
import type { MercadoItem } from '../../types';

interface BotaoCompartilharMercadoriaProps {
  item: MercadoItem;
  /** `detalhes` = 30px no rodapé do modal; `linha` = 28px na linha do catálogo. */
  tamanho?: 'detalhes' | 'linha';
  id?: string;
  className?: string;
}

export const BotaoCompartilharMercadoria: React.FC<BotaoCompartilharMercadoriaProps> = ({
  item,
  tamanho = 'detalhes',
  id,
  className,
}) => {
  const [estado, setEstado] = useState<'idle' | 'copiado' | 'erro'>('idle');
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const dimensao = tamanho === 'linha' ? 'w-7 h-7' : 'w-[30px] h-[30px]';
  const tamanhoIcone = tamanho === 'linha' ? 13 : 14;
  const rotulo = estado === 'copiado'
    ? 'Link copiado!'
    : estado === 'erro'
      ? 'Não foi possível copiar o link'
      : 'Copiar link da mercadoria';

  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const compartilhar = async () => {
    if (timer.current) clearTimeout(timer.current);
    try {
      const resultado = await compartilharMercadoria(item.id, item.nome);
      setEstado(resultado === 'copiado' ? 'copiado' : 'idle');
      if (resultado === 'copiado') {
        timer.current = setTimeout(() => setEstado('idle'), 1800);
      }
    } catch {
      setEstado('erro');
      timer.current = setTimeout(() => setEstado('idle'), 1800);
    }
  };

  return (
    <>
      <button
        id={id}
        type="button"
        onClick={(e) => { e.stopPropagation(); void compartilhar(); }}
        className={clsx(
          dimensao,
          'rounded-full flex items-center justify-center shrink-0 transition-all hover:scale-105 hover:brightness-125 active:scale-95',
          className
        )}
        style={{
          background: 'linear-gradient(180deg, #303942 0%, #191f25 50%, #0c0e11 100%)',
          border: '1px solid #4a5866',
          boxShadow: 'inset 0 1.5px 2px rgba(0,0,0,0.95), 0 1px 2px rgba(0,0,0,0.6)',
        }}
        title={rotulo}
        aria-label={rotulo}
      >
        {estado === 'copiado'
          ? <Check size={tamanhoIcone} className="text-[#86efac]" />
          : <Share2 size={tamanhoIcone} className="text-[#c5a059]" />}
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {estado === 'copiado' ? 'Link copiado!' : estado === 'erro' ? 'Não foi possível copiar o link' : ''}
      </span>
    </>
  );
};
