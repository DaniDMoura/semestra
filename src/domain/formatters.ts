import { DiaSemana, Encontro, SituacaoMateria } from './types';

export const DIAS_SEMANA_OPTIONS: { id: DiaSemana; curto: string; completo: string }[] = [
  { id: 1, curto: 'Seg', completo: 'Segunda' },
  { id: 2, curto: 'Ter', completo: 'Terça' },
  { id: 3, curto: 'Qua', completo: 'Quarta' },
  { id: 4, curto: 'Qui', completo: 'Quinta' },
  { id: 5, curto: 'Sex', completo: 'Sexta' },
  { id: 6, curto: 'Sáb', completo: 'Sábado' },
];

export function nomeDiaSemana(dia: DiaSemana): string {
  return DIAS_SEMANA_OPTIONS.find((d) => d.id === dia)?.completo ?? '';
}

export function nomeDiaSemanaCurto(dia: DiaSemana): string {
  return DIAS_SEMANA_OPTIONS.find((d) => d.id === dia)?.curto ?? '';
}

export function formatarResumoEncontros(encontros: Encontro[]): string | null {
  if (encontros.length === 0) return null;

  const ordenados = [...encontros].sort((a, b) => {
    if (a.diaSemana !== b.diaSemana) return a.diaSemana - b.diaSemana;
    return a.horarioInicio.localeCompare(b.horarioInicio);
  });

  const horariosUnicos = new Set(ordenados.map((e) => e.horarioInicio));
  if (horariosUnicos.size === 1) {
    const horario = ordenados[0].horarioInicio;
    const dias = Array.from(new Set(ordenados.map((e) => nomeDiaSemanaCurto(e.diaSemana)))).filter(
      Boolean,
    );
    const diasFormatados =
      dias.length === 1
        ? dias[0]
        : dias.length === 2
          ? `${dias[0]} e ${dias[1]}`
          : `${dias.slice(0, -1).join(', ')} e ${dias[dias.length - 1]}`;
    return `${diasFormatados} · ${horario}`;
  }

  return ordenados
    .map((e) => `${nomeDiaSemanaCurto(e.diaSemana)} ${e.horarioInicio}`)
    .join(' · ');
}

export function formatarPrazoRelativo(
  isoDate: string | undefined,
  referencia: Date = new Date(),
): string | null {
  if (!isoDate) return null;
  const alvo = parseIsoLocal(isoDate);
  if (!alvo) return null;
  const hoje = new Date(referencia.getFullYear(), referencia.getMonth(), referencia.getDate());
  const diffDias = Math.round((alvo.getTime() - hoje.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDias < 0) return null;
  if (diffDias === 0) return 'hoje';
  if (diffDias === 1) return 'amanhã';
  return `em ${diffDias} dias`;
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

export function formatarHoras(horas: number): string {
  const arredondado = Number.isInteger(horas) ? String(horas) : horas.toFixed(1).replace('.', ',');
  return `${arredondado}h`;
}

export function classesTextoSituacao(situacao: SituacaoMateria): string {
  switch (situacao) {
    case 'Aprovado':
    case 'Aprovado via VS':
    case 'Dispensado':
      return 'text-light-success dark:text-blue-light';
    case 'Em VS':
    case 'Reprovado por nota':
    case 'Reprovado por falta':
      return 'text-danger-light dark:text-danger';
    case 'Em curso':
    case 'Trancado':
    default:
      return 'text-offwhite-muted dark:text-on-canvas-muted';
  }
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
