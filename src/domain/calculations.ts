import {
  Curso,
  DiaSemana,
  Encontro,
  Materia,
  RegrasAprovacao,
  Semestre,
  SituacaoMateria,
} from './types';
import { calcularMediaFinalMateria } from './notas';

export {
  calcularCR,
  calcularMediaFinalMateria,
  calcularMediaParcialMateria,
  calcularNotaAvaliacao,
  calcularSomaTrabalhosVinculados,
  determinarSituacaoPorNotas,
  simularNotaNecessaria,
  simularNotaVS,
  type ResultadoSimuladorNota,
  type ResultadoSimuladorVS,
  type ResumoCR,
} from './notas';

const SITUACOES_QUE_SOMAM_HORAS: ReadonlySet<SituacaoMateria> = new Set([
  'Aprovado',
  'Aprovado via VS',
  'Dispensado',
]);

export interface ProgressoCurso {
  horasConcluidas: number;
  cargaHorariaTotal: number;
  horasFaltantes: number;
  percentualConcluido: number;
}

export interface AulaDeHoje {
  materia: Materia;
  encontro: Encontro;
  localExibicao: string;
}

export interface ResumoFaltas {
  limiteHoras: number;
  horasFaltadas: number;
  horasRestantes: number;
  encontrosRestantes: number;
  percentualConsumido: number;
  estourado: boolean;
}

function parseLocalDate(isoDate: string): Date {
  const [ano, mes, dia] = isoDate.split('-').map(Number);
  return new Date(ano, (mes || 1) - 1, dia || 1);
}

export function calcularProgressoCurso(
  curso: Curso | null,
  materias: Materia[],
): ProgressoCurso {
  const cargaHorariaTotal = curso?.cargaHorariaTotal ?? 0;
  const horasConcluidas = materias.reduce((total, materia) => {
    if (SITUACOES_QUE_SOMAM_HORAS.has(materia.situacao)) {
      return total + materia.cargaHoraria;
    }
    return total;
  }, 0);

  const horasFaltantes = Math.max(0, cargaHorariaTotal - horasConcluidas);
  const percentualConcluido =
    cargaHorariaTotal > 0
      ? Math.min(100, Math.max(0, Math.round((horasConcluidas / cargaHorariaTotal) * 100)))
      : 0;

  return {
    horasConcluidas,
    cargaHorariaTotal,
    horasFaltantes,
    percentualConcluido,
  };
}

export function calcularProgressoSemestre(
  semestre: Semestre | null,
  referencia: Date = new Date(),
): number {
  if (!semestre) return 0;

  const inicio = parseLocalDate(semestre.dataInicio).getTime();
  const fim = parseLocalDate(semestre.dataFim).getTime();
  const atual = new Date(
    referencia.getFullYear(),
    referencia.getMonth(),
    referencia.getDate(),
  ).getTime();

  if (Number.isNaN(inicio) || Number.isNaN(fim)) return 0;
  if (atual <= inicio) return 0;
  if (fim <= inicio) return 100;
  if (atual >= fim) return 100;

  const fracao = (atual - inicio) / (fim - inicio);
  return Math.min(100, Math.max(0, Math.round(fracao * 100)));
}

export function obterAulasDeHoje(
  materias: Materia[],
  semestreId: string | null | undefined,
  referencia: Date = new Date(),
): AulaDeHoje[] {
  if (!semestreId) return [];

  const jsDay = referencia.getDay(); // 0 = Dom, 1 = Seg .. 6 = Sáb
  if (jsDay === 0) return [];
  const diaHoje = jsDay as DiaSemana;

  const aulas: AulaDeHoje[] = [];

  for (const materia of materias) {
    if (materia.semestreId !== semestreId) continue;
    for (const encontro of materia.encontros) {
      if (encontro.diaSemana !== diaHoje) continue;
      aulas.push({
        materia,
        encontro,
        localExibicao: encontro.local?.trim() || materia.sala?.trim() || 'Local não definido',
      });
    }
  }

  return aulas.sort((a, b) => {
    const cmpHora = a.encontro.horarioInicio.localeCompare(b.encontro.horarioInicio);
    if (cmpHora !== 0) return cmpHora;
    return a.materia.nome.localeCompare(b.materia.nome, 'pt-BR');
  });
}

export function calcularResumoFaltas(materia: Materia): ResumoFaltas {
  const limiteHoras = (materia.cargaHoraria * materia.limiteFaltasPercentual) / 100;
  const horasFaltadas = materia.faltas.reduce((acc, falta) => acc + falta.horas, 0);
  const horasRestantes = Math.max(0, limiteHoras - horasFaltadas);
  const estourado = horasFaltadas > limiteHoras;
  const percentualConsumido =
    limiteHoras > 0 ? Math.round((horasFaltadas / limiteHoras) * 100) : 0;

  const duracaoReferencia =
    materia.encontros.length > 0
      ? Math.min(...materia.encontros.map((e) => e.duracaoHoras))
      : 2;

  const encontrosRestantes =
    duracaoReferencia > 0 ? Math.floor(horasRestantes / duracaoReferencia) : 0;

  return {
    limiteHoras,
    horasFaltadas,
    horasRestantes,
    encontrosRestantes,
    percentualConsumido,
    estourado,
  };
}

export function calcularMediaAtual(
  materia: Materia,
  regras?: RegrasAprovacao,
): number | null {
  return calcularMediaFinalMateria(materia, regras);
}
