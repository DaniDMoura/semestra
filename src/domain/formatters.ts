import { DiaSemana, Encontro, SituacaoMateria } from './types';
import { ROTULO_STATUS_ITEM_MATRIZ, StatusItemMatriz } from './matriz';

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
      return 'bg-blue-tint text-navy dark:bg-blue-deep dark:text-blue-light';
    case 'Em VS':
      return 'bg-light-warning-container text-light-on-warning-container dark:bg-dark-warning-container dark:text-dark-on-warning-container';
    case 'Reprovado por nota':
    case 'Reprovado por falta':
      return 'bg-light-error-container text-danger-light dark:bg-dark-error-container dark:text-danger';
    case 'Em curso':
    case 'Trancado':
    default:
      return 'bg-offwhite text-offwhite-muted dark:bg-charcoal-elevated dark:text-on-canvas-muted';
  }
}

export function formatarFaixaHorario(horarioInicio: string, duracaoHoras: number): string {
  const [hStr, mStr] = horarioInicio.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return horarioInicio;
  const totalMin = h * 60 + m + Math.max(1, duracaoHoras || 2) * 60;
  const fimH = String(Math.floor(totalMin / 60) % 24).padStart(2, '0');
  const fimM = String(totalMin % 60).padStart(2, '0');
  return `${horarioInicio} – ${fimH}:${fimM}`;
}

export function parseNumeroPtBr(valor: string, sufixoRegex?: RegExp): number {
  const semSufixo = (sufixoRegex ? valor.trim().replace(sufixoRegex, '') : valor).trim();
  if (!semSufixo) return Number.NaN;

  let normalizado: string;
  if (semSufixo.includes(',')) {
    normalizado = semSufixo.replace(/\./g, '').replace(',', '.');
  } else if (/^-?\d{1,3}(\.\d{3})+$/.test(semSufixo)) {
    normalizado = semSufixo.replace(/\./g, '');
  } else {
    normalizado = semSufixo;
  }

  return Number(normalizado);
}

export function rotuloBadgeStatusItemMatriz(
  status: StatusItemMatriz,
  semestrePlanejado?: string,
): string {
  if (status === 'planejada' && semestrePlanejado) {
    return `no rascunho ${semestrePlanejado}`;
  }
  return ROTULO_STATUS_ITEM_MATRIZ[status].singular.toLowerCase();
}

export function classesBadgeStatusItemMatriz(status: StatusItemMatriz): string {
  switch (status) {
    case 'concluida':
      return 'bg-offwhite text-navy dark:bg-blue-deep dark:text-blue-light';
    case 'em_curso':
      return 'bg-navy text-blue-tint';
    case 'planejada':
      return 'bg-blue-tint text-navy dark:bg-blue-deep dark:text-blue-tint';
    case 'disponivel':
      return 'bg-blue-tint text-navy';
    case 'bloqueada':
      return 'bg-offwhite text-offwhite-muted dark:bg-canvas dark:text-on-canvas-muted';
  }
}
