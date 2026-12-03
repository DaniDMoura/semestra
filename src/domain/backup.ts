import { calcularProgressoCurso } from './calculations';
import {
  Curso,
  Materia,
  PREFERENCIAS_PADRAO,
  REGRAS_APROVACAO_PADRAO,
  SemestraBackup,
  SemestraState,
  Semestre,
  SituacaoMateria,
  TemaPreferencia,
} from './types';

export interface ResumoBackup {
  faculdade: string | null;
  nomeCurso: string | null;
  totalSemestres: number;
  totalMaterias: number;
  horasConcluidas: number;
  exportedAt: string | null;
}

export interface ResumoArmazenamento {
  totalSemestres: number;
  totalMaterias: number;
  horasConcluidas: number;
  totalAvaliacoes: number;
  totalFaltas: number;
  totalTarefas: number;
  tamanhoEstimadoBytes: number;
}

const SITUACOES_VALIDAS: ReadonlySet<string> = new Set<SituacaoMateria>([
  'Em curso',
  'Em VS',
  'Aprovado',
  'Aprovado via VS',
  'Dispensado',
  'Reprovado por nota',
  'Reprovado por falta',
  'Trancado',
]);

const TEMAS_VALIDOS: ReadonlySet<string> = new Set<TemaPreferencia>(['light', 'dark', 'system']);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function validarCurso(curso: unknown): Curso | null {
  if (curso === null || curso === undefined) return null;
  if (!isRecord(curso)) {
    throw new Error('Curso inválido no arquivo de backup.');
  }
  if (!isNonEmptyString(curso.faculdade) || !isNonEmptyString(curso.nome)) {
    throw new Error('Curso inválido: nome da faculdade e nome do curso são obrigatórios.');
  }
  if (typeof curso.cargaHorariaTotal !== 'number' || !Number.isFinite(curso.cargaHorariaTotal) || curso.cargaHorariaTotal <= 0) {
    throw new Error('Curso inválido: carga horária total deve ser maior que zero.');
  }
  const limiteFaltas =
    typeof curso.limiteFaltasPercentual === 'number' &&
    Number.isFinite(curso.limiteFaltasPercentual) &&
    curso.limiteFaltasPercentual >= 0 &&
    curso.limiteFaltasPercentual <= 100
      ? curso.limiteFaltasPercentual
      : 25;

  const regrasRaw = isRecord(curso.regrasAprovacao) ? curso.regrasAprovacao : null;
  const mediaDireta =
    typeof regrasRaw?.mediaDireta === 'number' && Number.isFinite(regrasRaw.mediaDireta)
      ? regrasRaw.mediaDireta
      : REGRAS_APROVACAO_PADRAO.mediaDireta;
  const faixaVsMin =
    typeof regrasRaw?.faixaVsMin === 'number' && Number.isFinite(regrasRaw.faixaVsMin)
      ? regrasRaw.faixaVsMin
      : REGRAS_APROVACAO_PADRAO.faixaVsMin;
  const notaMinimaVs =
    typeof regrasRaw?.notaMinimaVs === 'number' && Number.isFinite(regrasRaw.notaMinimaVs)
      ? regrasRaw.notaMinimaVs
      : REGRAS_APROVACAO_PADRAO.notaMinimaVs;

  return {
    faculdade: curso.faculdade.trim(),
    nome: curso.nome.trim(),
    cargaHorariaTotal: curso.cargaHorariaTotal,
    ...(typeof curso.inicioCurso === 'string' && curso.inicioCurso.trim()
      ? { inicioCurso: curso.inicioCurso.trim() }
      : {}),
    ...(typeof curso.previsaoTermino === 'string' && curso.previsaoTermino.trim()
      ? { previsaoTermino: curso.previsaoTermino.trim() }
      : {}),
    limiteFaltasPercentual: limiteFaltas,
    regrasAprovacao: {
      mediaDireta,
      faixaVsMin,
      notaMinimaVs,
    },
  };
}

function validarSemestre(item: unknown, index: number): Semestre {
  if (!isRecord(item)) {
    throw new Error(`Semestre inválido na posição ${index + 1}.`);
  }
  if (
    !isNonEmptyString(item.id) ||
    !isNonEmptyString(item.nome) ||
    !isNonEmptyString(item.dataInicio) ||
    !isNonEmptyString(item.dataFim)
  ) {
    throw new Error(`Semestre inválido na posição ${index + 1}: campos obrigatórios ausentes.`);
  }

  return {
    id: item.id,
    nome: item.nome.trim(),
    dataInicio: item.dataInicio,
    dataFim: item.dataFim,
    ativo: Boolean(item.ativo),
    arquivado: Boolean(item.arquivado),
    criadoEm: typeof item.criadoEm === 'string' ? item.criadoEm : new Date().toISOString(),
  };
}

function validarMateria(item: unknown, index: number): Materia {
  if (!isRecord(item)) {
    throw new Error(`Matéria inválida na posição ${index + 1}.`);
  }
  if (
    !isNonEmptyString(item.id) ||
    !isNonEmptyString(item.semestreId) ||
    !isNonEmptyString(item.nome)
  ) {
    throw new Error(`Matéria inválida na posição ${index + 1}: identificação ou nome ausentes.`);
  }
  if (
    typeof item.cargaHoraria !== 'number' ||
    !Number.isFinite(item.cargaHoraria) ||
    item.cargaHoraria <= 0
  ) {
    throw new Error(`Matéria inválida (${item.nome}): carga horária deve ser maior que zero.`);
  }
  if (typeof item.situacao !== 'string' || !SITUACOES_VALIDAS.has(item.situacao)) {
    throw new Error(`Matéria inválida (${item.nome}): Situação da Matéria desconhecida.`);
  }

  const base = item as unknown as Materia;
  return {
    ...base,
    nome: item.nome.trim(),
    encontros: Array.isArray(item.encontros) ? base.encontros : [],
    avaliacoes: Array.isArray(item.avaliacoes) ? base.avaliacoes : [],
    trabalhos: Array.isArray(item.trabalhos) ? base.trabalhos : [],
    faltas: Array.isArray(item.faltas) ? base.faltas : [],
    tarefas: Array.isArray(item.tarefas) ? base.tarefas : [],
  };
}

export function validarBackupJson(payload: unknown): SemestraBackup {
  if (!isRecord(payload)) {
    throw new Error('Arquivo JSON inválido. Selecione um backup exportado pelo Semestra.');
  }

  if (payload.schemaVersion !== 1) {
    throw new Error(
      'Versão de backup não suportada. Este arquivo não é compatível com o esquema v1 do Semestra.',
    );
  }

  if (!isRecord(payload.data)) {
    throw new Error('Estrutura de backup inválida: campo "data" ausente.');
  }

  const { data } = payload;
  if (!Array.isArray(data.semestres) || !Array.isArray(data.materias)) {
    throw new Error('Backup incompleto: listas de semestres ou matérias ausentes.');
  }

  const curso = validarCurso(data.curso);
  const semestres = data.semestres.map((s, idx) => validarSemestre(s, idx));
  const materias = data.materias.map((m, idx) => validarMateria(m, idx));

  const prefRaw = isRecord(data.preferencias) ? data.preferencias : {};
  const tema: TemaPreferencia =
    typeof prefRaw.tema === 'string' && TEMAS_VALIDOS.has(prefRaw.tema)
      ? (prefRaw.tema as TemaPreferencia)
      : PREFERENCIAS_PADRAO.tema;

  return {
    schemaVersion: 1,
    exportedAt:
      typeof payload.exportedAt === 'string' ? payload.exportedAt : new Date().toISOString(),
    data: {
      curso,
      preferencias: {
        tema,
        onboardingConcluido: true,
      },
      semestres,
      materias,
    },
  };
}

export function resumirBackup(backup: SemestraBackup): ResumoBackup {
  const progresso = calcularProgressoCurso(backup.data.curso, backup.data.materias);
  return {
    faculdade: backup.data.curso?.faculdade ?? null,
    nomeCurso: backup.data.curso?.nome ?? null,
    totalSemestres: backup.data.semestres.length,
    totalMaterias: backup.data.materias.length,
    horasConcluidas: progresso.horasConcluidas,
    exportedAt: backup.exportedAt ?? null,
  };
}

export function calcularResumoArmazenamento(state: SemestraState): ResumoArmazenamento {
  const progresso = calcularProgressoCurso(state.curso, state.materias);
  let totalAvaliacoes = 0;
  let totalFaltas = 0;
  let totalTarefas = 0;

  for (const materia of state.materias) {
    totalAvaliacoes += materia.avaliacoes.length + materia.trabalhos.length;
    totalFaltas += materia.faltas.length;
    totalTarefas += materia.tarefas.length;
  }

  const serializado = JSON.stringify(state);
  const tamanhoEstimadoBytes =
    typeof TextEncoder !== 'undefined'
      ? new TextEncoder().encode(serializado).length
      : serializado.length;

  return {
    totalSemestres: state.semestres.length,
    totalMaterias: state.materias.length,
    horasConcluidas: progresso.horasConcluidas,
    totalAvaliacoes,
    totalFaltas,
    totalTarefas,
    tamanhoEstimadoBytes,
  };
}
