import type { PropostaDeTroca } from '@/types/social';

export function rotuloDoTipo(tipo: PropostaDeTroca['tipo']): string {
  return tipo === 'venda' ? 'Venda' : tipo === 'troca' ? 'Troca' : 'Doação';
}

export function rotuloDoStatus(status: PropostaDeTroca['status']): string {
  const rotulos: Record<PropostaDeTroca['status'], string> = {
    pendente: 'Pendente', aceita: 'Aceita', recusada: 'Recusada', cancelada: 'Cancelada', expirada: 'Expirada',
  };
  return rotulos[status];
}

export function formatarMoedas(valor: number): string {
  return `${Number(valor).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 })} moedas`;
}

export function formatarExpiracao(expiraEm: string): string {
  const expiracao = new Date(expiraEm);
  if (Number.isNaN(expiracao.getTime()) || expiracao.getTime() < Date.now()) return 'Expirada';
  const hoje = new Date();
  const inicioHoje = new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate());
  const inicioExpiracao = new Date(expiracao.getFullYear(), expiracao.getMonth(), expiracao.getDate());
  const diferenca = inicioExpiracao.getTime() - inicioHoje.getTime();
  if (diferenca < 0) return 'Expirada';
  if (diferenca === 0) return 'Expira hoje';
  const dias = Math.ceil(diferenca / 86_400_000);
  return `Expira em ${dias} ${dias === 1 ? 'dia' : 'dias'}`;
}
