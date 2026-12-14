import { DiaSemana, SituacaoMateria } from './types';

export const DIAS_SEMANA_OPTIONS: {
  id: DiaSemana;
  inicial: string;
  curto: string;
  completo: string;
}[] = [
  { id: 1, inicial: 'S', curto: 'Seg', completo: 'Segunda' },
  { id: 2, inicial: 'T', curto: 'Ter', completo: 'Terça' },
  { id: 3, inicial: 'Q', curto: 'Qua', completo: 'Quarta' },
  { id: 4, inicial: 'Q', curto: 'Qui', completo: 'Quinta' },
  { id: 5, inicial: 'S', curto: 'Sex', completo: 'Sexta' },
  { id: 6, inicial: 'S', curto: 'Sáb', completo: 'Sábado' },
];

export function nomeDiaSemana(dia: DiaSemana): string {
  return DIAS_SEMANA_OPTIONS.find((d) => d.id === dia)?.completo ?? '';
}

export function formatarNotaPtBr(valor: number, casasDecimais = 1): string {
  return valor.toFixed(casasDecimais).replace('.', ',');
}

export function formatarDataIsoLocal(data: Date): string {
  const ano = data.getFullYear();
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

export function parseIsoLocal(isoDate: string): Date | null {
  const partes = isoDate.split('-').map(Number);
  if (partes.length !== 3 || partes.some((n) => Number.isNaN(n))) {
    return null;
  }
  const [ano, mes, dia] = partes;
  return new Date(ano, mes - 1, dia);
}

export function formatarDataDDMM(isoDate?: string): string {
  if (!isoDate) return '';
  const partes = isoDate.split('-');
  if (partes.length !== 3) return isoDate;
  return `${partes[2]}/${partes[1]}`;
}

export function formatarDataDDMMYYYY(isoDate?: string): string {
  if (!isoDate) return '';
  const partes = isoDate.split('-');
  if (partes.length !== 3) return isoDate;
  return `${partes[2]}/${partes[1]}/${partes[0]}`;
}

export function formatarDataCompletaPtBr(data: Date): string {
  const dias = [
    'Domingo',
    'Segunda-feira',
    'Terça-feira',
    'Quarta-feira',
    'Quinta-feira',
    'Sexta-feira',
    'Sábado',
  ];
  const meses = [
    'Janeiro',
    'Fevereiro',
    'Março',
    'Abril',
    'Maio',
    'Junho',
    'Julho',
    'Agosto',
    'Setembro',
    'Outubro',
    'Novembro',
    'Dezembro',
  ];
  const diaSemana = dias[data.getDay()];
  const diaMes = String(data.getDate()).padStart(2, '0');
  const mes = meses[data.getMonth()];
  return `${diaSemana}, ${diaMes} de ${mes} de ${data.getFullYear()}`;
}

const FORMATADOR_HORAS_INTEIRO = new Intl.NumberFormat('pt-BR', {
  maximumFractionDigits: 0,
});

const FORMATADOR_HORAS_DECIMAL = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatarHoras(horas: number): string {
  const formatado = Number.isInteger(horas)
    ? FORMATADOR_HORAS_INTEIRO.format(horas)
    : FORMATADOR_HORAS_DECIMAL.format(horas);
  return `${formatado}h`;
}

export function classesBadgeSituacao(situacao: SituacaoMateria): string {
  switch (situacao) {
    case 'Aprovado':
    case 'Aprovado via VS':
    case 'Dispensado':
      return 'bg-light-success-container text-light-on-success-container dark:bg-dark-success-container dark:text-dark-on-success-container';
    case 'Em VS':
      return 'bg-light-warning-container text-light-on-warning-container dark:bg-dark-warning-container dark:text-dark-on-warning-container';
    case 'Reprovado por nota':
    case 'Reprovado por falta':
      return 'bg-light-error-container text-light-on-error-container dark:bg-dark-error-container dark:text-dark-on-error-container';
    case 'Em curso':
    case 'Trancado':
    default:
      return 'bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container';
  }
}
