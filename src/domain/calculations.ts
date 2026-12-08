import {
  AtividadeComplementar,
  Curso,
  DiaSemana,
  Encontro,
  Materia,
  RegrasAprovacao,
  Semestre,
  SITUACOES_QUE_SOMAM_HORAS,
} from './types';
import { parseIsoLocal } from './formatters';
import { calcularMediaFinalMateria } from './notas';

export { calcularResumoFaltas, type ResumoFaltas } from './faltas';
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

export interface ProgressoCurso {
  horasMaterias: number;
  horasComplementaresBrutas: number;
  horasComplementaresContabilizadas: number;
  horasConcluidas: number;
  cargaHorariaTotal: number;
  horasFaltantes: number;
  percentualConcluido: number;
}

export interface ProgressoComplementares {
  horasRegistradas: number;
  metaHoras: number;
  horasContabilizadas: number;
  horasFaltantes: number;
  horasExcedentes: number;
  percentualConcluido: number;
  metaAtingida: boolean;
}

export interface AulaDeHoje {
  materia: Materia;
  encontro: Encontro;
  localExibicao: string;
}

export function calcularProgressoComplementares(
  curso: Curso | null,
  atividadesComplementares: AtividadeComplementar[] = [],
): ProgressoComplementares {
  const metaHoras = Math.max(0, curso?.metaHorasComplementares ?? 0);
  const horasRegistradas = atividadesComplementares.reduce(
    (total, atividade) => total + (Number.isFinite(atividade.horas) ? Math.max(0, atividade.horas) : 0),
    0,
  );
  const horasContabilizadas = metaHoras > 0 ? Math.min(horasRegistradas, metaHoras) : 0;
  const horasFaltantes = metaHoras > 0 ? Math.max(0, metaHoras - horasRegistradas) : 0;
  const horasExcedentes = metaHoras > 0 ? Math.max(0, horasRegistradas - metaHoras) : 0;
  const percentualConcluido =
    metaHoras > 0
      ? Math.min(100, Math.max(0, Math.round((horasRegistradas / metaHoras) * 100)))
      : 0;
  const metaAtingida = metaHoras > 0 && horasRegistradas >= metaHoras;

  return {
    horasRegistradas,
    metaHoras,
    horasContabilizadas,
    horasFaltantes,
    horasExcedentes,
    percentualConcluido,
    metaAtingida,
  };
}

export function calcularProgressoCurso(
  curso: Curso | null,
  materias: Materia[],
  atividadesComplementares: AtividadeComplementar[] = [],
): ProgressoCurso {
  const cargaHorariaTotal = curso?.cargaHorariaTotal ?? 0;
  const horasMaterias = materias.reduce((total, materia) => {
    if (SITUACOES_QUE_SOMAM_HORAS.has(materia.situacao)) {
      return total + materia.cargaHoraria;
    }
    return total;
  }, 0);

  const complementares = calcularProgressoComplementares(curso, atividadesComplementares);
  const horasConcluidas = horasMaterias + complementares.horasContabilizadas;
  const horasFaltantes = Math.max(0, cargaHorariaTotal - horasConcluidas);
  const percentualConcluido =
    cargaHorariaTotal > 0
      ? Math.min(100, Math.max(0, Math.round((horasConcluidas / cargaHorariaTotal) * 100)))
      : 0;

  return {
    horasMaterias,
    horasComplementaresBrutas: complementares.horasRegistradas,
    horasComplementaresContabilizadas: complementares.horasContabilizadas,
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

  const inicioDate = parseIsoLocal(semestre.dataInicio);
  const fimDate = parseIsoLocal(semestre.dataFim);
  if (!inicioDate || !fimDate) return 0;

  const inicio = inicioDate.getTime();
  const fim = fimDate.getTime();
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

export function calcularMediaAtual(
  materia: Materia,
  regras?: RegrasAprovacao,
): number | null {
  return calcularMediaFinalMateria(materia, regras);
}
