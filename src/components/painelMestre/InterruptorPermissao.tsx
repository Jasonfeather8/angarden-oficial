import React from 'react';
import { clsx } from 'clsx';

export interface InterruptorPermissaoProps {
  rotulo: string;
  icon: React.ReactNode;
  ativo: boolean;
  disabled: boolean;
  onToggle: (valor: boolean) => void;
  hint?: string;
}

export const InterruptorPermissao: React.FC<InterruptorPermissaoProps> = ({
  rotulo,
  icon,
  ativo,
  disabled,
  onToggle,
  hint,
}) => (
  <button
    type="button"
    role="switch"
    aria-checked={ativo}
    disabled={disabled}
    onClick={() => onToggle(!ativo)}
    className={clsx(
      'flex w-full items-center justify-between gap-3 rounded-xs border px-3 py-2.5 text-left font-serif text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d1a85a] disabled:cursor-not-allowed disabled:opacity-60',
      ativo
        ? 'border-[#3e2d1d] bg-[#181008] text-[#dcd1ba] hover:border-[#80652e]'
        : 'border-[#332619] bg-[#140d08] text-[#9b8370] hover:border-[#5a4225]'
    )}
  >
    <span className="flex min-w-0 items-center gap-2">
      <span aria-hidden="true" className={clsx('shrink-0', ativo ? 'text-[#d1a85a]' : 'text-[#7d6a56]')}>{icon}</span>
      <span className="min-w-0">
        <span className="block truncate">{rotulo}</span>
        {hint && <span className="block font-serif text-[11px] text-[#8f795e]">{hint}</span>}
      </span>
    </span>
    <span
      aria-hidden="true"
      className={clsx(
        'relative h-5 w-9 shrink-0 rounded-full border transition-colors',
        ativo ? 'border-[#a88d61] bg-[#5a3d16]' : 'border-[#3e2d1d] bg-[#1b120b]'
      )}
    >
      <span
        className={clsx(
          'absolute top-[3px] h-3 w-3 rounded-full transition-all',
          ativo ? 'left-[19px] bg-[#f3dfaa]' : 'left-[3px] bg-[#7d6a56]'
        )}
      />
    </span>
  </button>
);

export default InterruptorPermissao;
