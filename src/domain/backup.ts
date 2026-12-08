import { calcularProgressoCurso } from './calculations';
import { gerarMatrizCurricularAutomatica } from './matriz-migration';
import {
  AtividadeComplementar,
  Avaliacao,
  CATEGORIAS_ATIVIDADE_COMPLEMENTAR,
  CategoriaAtividadeComplementar,
  Curso,
  DiaSemana,
  Encontro,
  Falta,
  ICONES_MATERIA,
  IconeMateria,
  ItemMatriz,
  Materia,
  MatrizCurricular,
  ModoMedia,
  OrigemMatrizCurricular,
  PREFERENCIAS_PADRAO,
  PeriodoMatriz,
  REGRAS_APROVACAO_PADRAO,
  RegistroVR,
  RegistroVS,
  SemestraBackup,
  SemestraState,
  Semestre,
  SituacaoMateria,
  Tarefa,
  TemaPreferencia,
  Trabalho,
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

const MODOS_MEDIA_VALIDOS: ReadonlySet<string> = new Set<ModoMedia>(['simples', 'ponderada']);

const ICONES_VALIDOS: ReadonlySet<string> = new Set<IconeMateria>(
  ICONES_MATERIA.map((item) => item.id),
);

const CATEGORIAS_ATIVIDADE_VALIDAS: ReadonlySet<string> = new Set<CategoriaAtividadeComplementar>(
  CATEGORIAS_ATIVIDADE_COMPLEMENTAR,
);

const ORIGENS_MATRIZ_VALIDAS: ReadonlySet<string> = new Set<OrigemMatrizCurricular>([
  'auto',
  'importada',
  'manual',
]);

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isOptionalNota(value: unknown): value is number | null | undefined {
  return value === undefined || value === null || (isFiniteNumber(value) && value >= 0);
}

function validarEncontros(raw: unknown, nomeMateria: string): Encontro[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    throw new Error(`Matéria inválida (${nomeMateria}): encontros deve ser uma lista.`);
  }
  return raw.map((enc, idx) => {
    if (!isRecord(enc)) {
      throw new Error(`Matéria inválida (${nomeMateria}): encontro inválido na posição ${idx + 1}.`);
    }
    if (
      !isNonEmptyString(enc.id) ||
      !isFiniteNumber(enc.diaSemana) ||
      !Number.isInteger(enc.diaSemana) ||
      enc.diaSemana < 1 ||
      enc.diaSemana > 6 ||
      !isNonEmptyString(enc.horarioInicio) ||
      !isFiniteNumber(enc.duracaoHoras) ||
      enc.duracaoHoras <= 0
    ) {
      throw new Error(`Matéria inválida (${nomeMateria}): encontro inválido na posição ${idx + 1}.`);
    }
    const local = typeof enc.local === 'string' && enc.local.trim() ? enc.local.trim() : undefined;
    return {
      id: enc.id,
      diaSemana: enc.diaSemana as DiaSemana,
      horarioInicio: enc.horarioInicio.trim(),
      duracaoHoras: enc.duracaoHoras,
      ...(local ? { local } : {}),
    };
  });
}

function validarAvaliacoes(raw: unknown, nomeMateria: string): Avaliacao[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    throw new Error(`Matéria inválida (${nomeMateria}): avaliações deve ser uma lista.`);
  }
  return raw.map((av, idx) => {
    if (!isRecord(av)) {
      throw new Error(`Matéria inválida (${nomeMateria}): avaliação inválida na posição ${idx + 1}.`);
    }
    if (
      !isNonEmptyString(av.id) ||
      !isNonEmptyString(av.titulo) ||
      !isFiniteNumber(av.notaMax) ||
      av.notaMax <= 0 ||
      !isOptionalNota(av.nota) ||
      (av.peso !== undefined && (!isFiniteNumber(av.peso) || av.peso <= 0))
    ) {
      throw new Error(`Matéria inválida (${nomeMateria}): avaliação inválida na posição ${idx + 1}.`);
    }
    const data = typeof av.data === 'string' && av.data.trim() ? av.data.trim() : undefined;
    return {
      id: av.id,
      titulo: av.titulo.trim(),
      ...(data ? { data } : {}),
      ...(av.peso !== undefined ? { peso: av.peso } : {}),
      notaMax: av.notaMax,
      ...(av.nota !== undefined ? { nota: av.nota } : {}),
      ...(typeof av.faltou === 'boolean' ? { faltou: av.faltou } : {}),
    };
  });
}

function validarTrabalhos(raw: unknown, nomeMateria: string): Trabalho[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    throw new Error(`Matéria inválida (${nomeMateria}): trabalhos deve ser uma lista.`);
  }
  return raw.map((trab, idx) => {
    if (!isRecord(trab)) {
      throw new Error(`Matéria inválida (${nomeMateria}): trabalho inválido na posição ${idx + 1}.`);
    }
    if (
      !isNonEmptyString(trab.id) ||
      !isNonEmptyString(trab.titulo) ||
      !isFiniteNumber(trab.notaMax) ||
      trab.notaMax <= 0 ||
      !isOptionalNota(trab.nota) ||
      (trab.peso !== undefined && (!isFiniteNumber(trab.peso) || trab.peso <= 0)) ||
      (trab.avaliacaoVinculadaId !== undefined &&
        trab.avaliacaoVinculadaId !== null &&
        typeof trab.avaliacaoVinculadaId !== 'string')
    ) {
      throw new Error(`Matéria inválida (${nomeMateria}): trabalho inválido na posição ${idx + 1}.`);
    }
    const data = typeof trab.data === 'string' && trab.data.trim() ? trab.data.trim() : undefined;
    return {
      id: trab.id,
      titulo: trab.titulo.trim(),
      ...(data ? { data } : {}),
      ...(trab.avaliacaoVinculadaId !== undefined
        ? { avaliacaoVinculadaId: trab.avaliacaoVinculadaId }
        : {}),
      ...(trab.peso !== undefined ? { peso: trab.peso } : {}),
      notaMax: trab.notaMax,
      ...(trab.nota !== undefined ? { nota: trab.nota } : {}),
    };
  });
}

function validarFaltas(raw: unknown, nomeMateria: string): Falta[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    throw new Error(`Matéria inválida (${nomeMateria}): faltas deve ser uma lista.`);
  }
  return raw.map((falta, idx) => {
    if (!isRecord(falta)) {
      throw new Error(`Matéria inválida (${nomeMateria}): falta inválida na posição ${idx + 1}.`);
    }
    if (
      !isNonEmptyString(falta.id) ||
      !isNonEmptyString(falta.data) ||
      !isFiniteNumber(falta.horas) ||
      falta.horas <= 0
    ) {
      throw new Error(`Matéria inválida (${nomeMateria}): falta inválida na posição ${idx + 1}.`);
    }
    const encontroId =
      typeof falta.encontroId === 'string' && falta.encontroId.trim()
        ? falta.encontroId.trim()
        : undefined;
    const observacao =
      typeof falta.observacao === 'string' && falta.observacao.trim()
        ? falta.observacao.trim()
        : undefined;
    return {
      id: falta.id,
      data: falta.data.trim(),
      horas: falta.horas,
      ...(encontroId ? { encontroId } : {}),
      ...(observacao ? { observacao } : {}),
    };
  });
}

function validarTarefas(raw: unknown, nomeMateria: string): Tarefa[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) {
    throw new Error(`Matéria inválida (${nomeMateria}): tarefas deve ser uma lista.`);
  }
  return raw.map((tar, idx) => {
    if (!isRecord(tar) || !isNonEmptyString(tar.id) || !isNonEmptyString(tar.titulo)) {
      throw new Error(`Matéria inválida (${nomeMateria}): tarefa inválida na posição ${idx + 1}.`);
    }
    const data = typeof tar.data === 'string' && tar.data.trim() ? tar.data.trim() : undefined;
    return {
      id: tar.id,
      titulo: tar.titulo.trim(),
      ...(data ? { data } : {}),
      concluida: Boolean(tar.concluida),
    };
  });
}

function validarVR(raw: unknown, nomeMateria: string): RegistroVR | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  if (
    !isRecord(raw) ||
    !isNonEmptyString(raw.avaliacaoSubstituidaId) ||
    (raw.nota !== null && (!isFiniteNumber(raw.nota) || raw.nota < 0))
  ) {
    throw new Error(`Matéria inválida (${nomeMateria}): registro de VR inválido.`);
  }
  const data = typeof raw.data === 'string' && raw.data.trim() ? raw.data.trim() : undefined;
  return {
    avaliacaoSubstituidaId: raw.avaliacaoSubstituidaId,
    nota: raw.nota,
    ...(data ? { data } : {}),
  };
}

function validarVS(raw: unknown, nomeMateria: string): RegistroVS | null | undefined {
  if (raw === undefined) return undefined;
  if (raw === null) return null;
  if (!isRecord(raw) || (raw.nota !== null && (!isFiniteNumber(raw.nota) || raw.nota < 0))) {
    throw new Error(`Matéria inválida (${nomeMateria}): registro de VS inválido.`);
  }
  const data = typeof raw.data === 'string' && raw.data.trim() ? raw.data.trim() : undefined;
  return {
    nota: raw.nota,
    ...(data ? { data } : {}),
  };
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
  let metaHorasComplementares = 0;
  if (curso.metaHorasComplementares !== undefined) {
    if (
      typeof curso.metaHorasComplementares !== 'number' ||
      !Number.isFinite(curso.metaHorasComplementares) ||
      curso.metaHorasComplementares < 0
    ) {
      throw new Error(
        'Curso inválido: meta de horas complementares deve ser maior ou igual a zero.',
      );
    }
    metaHorasComplementares = curso.metaHorasComplementares;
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
    metaHorasComplementares,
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
  const nome = item.nome.trim();
  if (!isFiniteNumber(item.cargaHoraria) || item.cargaHoraria <= 0) {
    throw new Error(`Matéria inválida (${nome}): carga horária deve ser maior que zero.`);
  }
  if (
    !isFiniteNumber(item.limiteFaltasPercentual) ||
    item.limiteFaltasPercentual < 0 ||
    item.limiteFaltasPercentual > 100
  ) {
    throw new Error(`Matéria inválida (${nome}): limite de faltas percentual deve estar entre 0 e 100.`);
  }
  if (typeof item.modoMedia !== 'string' || !MODOS_MEDIA_VALIDOS.has(item.modoMedia)) {
    throw new Error(`Matéria inválida (${nome}): modo de média inválido.`);
  }
  if (!isNonEmptyString(item.icone) || !ICONES_VALIDOS.has(item.icone)) {
    throw new Error(`Matéria inválida (${nome}): ícone inválido.`);
  }
  if (typeof item.situacao !== 'string' || !SITUACOES_VALIDAS.has(item.situacao)) {
    throw new Error(`Matéria inválida (${nome}): Situação da Matéria desconhecida.`);
  }
  if (!isOptionalNota(item.notaFinal)) {
    throw new Error(`Matéria inválida (${nome}): nota final inválida.`);
  }

  const encontros = validarEncontros(item.encontros, nome);
  const avaliacoes = validarAvaliacoes(item.avaliacoes, nome);
  const trabalhos = validarTrabalhos(item.trabalhos, nome);
  const faltas = validarFaltas(item.faltas, nome);
  const tarefas = validarTarefas(item.tarefas, nome);
  const vr = validarVR(item.vr, nome);
  const vs = validarVS(item.vs, nome);

  const professor =
    typeof item.professor === 'string' && item.professor.trim() ? item.professor.trim() : undefined;
  const sala = typeof item.sala === 'string' && item.sala.trim() ? item.sala.trim() : undefined;
  const linkRapido =
    typeof item.linkRapido === 'string' && item.linkRapido.trim()
      ? item.linkRapido.trim()
      : undefined;

  if (
    item.itemMatrizId !== undefined &&
    item.itemMatrizId !== null &&
    typeof item.itemMatrizId !== 'string'
  ) {
    throw new Error(`Matéria inválida (${nome}): vínculo com Item da Matriz inválido.`);
  }
  const itemMatrizId =
    typeof item.itemMatrizId === 'string' && item.itemMatrizId.trim()
      ? item.itemMatrizId.trim()
      : item.itemMatrizId === null
        ? null
        : undefined;

  return {
    id: item.id,
    semestreId: item.semestreId,
    ...(itemMatrizId !== undefined ? { itemMatrizId } : {}),
    nome,
    icone: item.icone as IconeMateria,
    cargaHoraria: item.cargaHoraria,
    limiteFaltasPercentual: item.limiteFaltasPercentual,
    modoMedia: item.modoMedia as ModoMedia,
    ...(professor ? { professor } : {}),
    ...(sala ? { sala } : {}),
    ...(linkRapido ? { linkRapido } : {}),
    situacao: item.situacao as SituacaoMateria,
    ...(item.notaFinal !== undefined ? { notaFinal: item.notaFinal } : {}),
    encontros,
    avaliacoes,
    trabalhos,
    ...(vr !== undefined ? { vr } : {}),
    ...(vs !== undefined ? { vs } : {}),
    faltas,
    tarefas,
  };
}

function validarMatrizCurricular(raw: unknown): MatrizCurricular | null {
  if (raw === null || raw === undefined) return null;
  if (!isRecord(raw)) {
    throw new Error('Matriz Curricular inválida no arquivo de backup.');
  }
  if (typeof raw.origem !== 'string' || !ORIGENS_MATRIZ_VALIDAS.has(raw.origem)) {
    throw new Error('Matriz Curricular inválida: origem desconhecida.');
  }
  if (!Array.isArray(raw.periodos) || !Array.isArray(raw.itens)) {
    throw new Error('Matriz Curricular inválida: listas de períodos ou itens ausentes.');
  }

  const periodos: PeriodoMatriz[] = raw.periodos.map((p, idx) => {
    if (
      !isRecord(p) ||
      !isFiniteNumber(p.numero) ||
      !Number.isInteger(p.numero) ||
      p.numero < 1
    ) {
      throw new Error(`Matriz Curricular inválida: período inválido na posição ${idx + 1}.`);
    }
    const nome = typeof p.nome === 'string' && p.nome.trim() ? p.nome.trim() : undefined;
    return {
      numero: p.numero,
      ...(nome ? { nome } : {}),
    };
  });

  const itens: ItemMatriz[] = raw.itens.map((item, idx) => {
    if (
      !isRecord(item) ||
      !isNonEmptyString(item.id) ||
      !isNonEmptyString(item.nome) ||
      !isFiniteNumber(item.cargaHoraria) ||
      item.cargaHoraria <= 0 ||
      typeof item.optativa !== 'boolean'
    ) {
      throw new Error(`Item da Matriz inválido na posição ${idx + 1}.`);
    }

    let periodo: number | null;
    if (item.optativa) {
      if (item.periodo !== null && item.periodo !== undefined) {
        throw new Error(`Item da Matriz inválido (${item.nome.trim()}): optativa não deve ter período.`);
      }
      periodo = null;
    } else {
      if (
        !isFiniteNumber(item.periodo) ||
        !Number.isInteger(item.periodo) ||
        item.periodo < 1
      ) {
        throw new Error(`Item da Matriz inválido (${item.nome.trim()}): período obrigatório inválido.`);
      }
      periodo = item.periodo;
    }

    if (
      item.preRequisitos !== undefined &&
      (!Array.isArray(item.preRequisitos) ||
        item.preRequisitos.some((pre) => !isNonEmptyString(pre)))
    ) {
      throw new Error(`Item da Matriz inválido (${item.nome.trim()}): pré-requisitos inválidos.`);
    }

    const semestrePlanejado =
      typeof item.semestrePlanejado === 'string' && item.semestrePlanejado.trim()
        ? item.semestrePlanejado.trim()
        : undefined;

    return {
      id: item.id,
      nome: item.nome.trim(),
      cargaHoraria: item.cargaHoraria,
      periodo,
      optativa: item.optativa,
      preRequisitos: Array.isArray(item.preRequisitos)
        ? (item.preRequisitos as string[]).map((pre) => pre.trim())
        : [],
      planejada: Boolean(item.planejada),
      ...(semestrePlanejado ? { semestrePlanejado } : {}),
    };
  });

  return {
    origem: raw.origem as OrigemMatrizCurricular,
    periodos,
    itens,
    atualizadaEm:
      typeof raw.atualizadaEm === 'string' && raw.atualizadaEm.trim()
        ? raw.atualizadaEm.trim()
        : new Date().toISOString(),
  };
}

function validarAtividadesComplementares(raw: unknown): AtividadeComplementar[] {
  if (raw === undefined || raw === null) return [];
  if (!Array.isArray(raw)) {
    throw new Error('Atividades Complementares inválidas: deve ser uma lista.');
  }
  return raw.map((ativ, idx) => {
    if (
      !isRecord(ativ) ||
      !isNonEmptyString(ativ.id) ||
      !isNonEmptyString(ativ.titulo) ||
      typeof ativ.categoria !== 'string' ||
      !CATEGORIAS_ATIVIDADE_VALIDAS.has(ativ.categoria) ||
      !isFiniteNumber(ativ.horas) ||
      ativ.horas <= 0
    ) {
      throw new Error(`Atividade Complementar inválida na posição ${idx + 1}.`);
    }
    const data = typeof ativ.data === 'string' && ativ.data.trim() ? ativ.data.trim() : undefined;
    const linkCertificado =
      typeof ativ.linkCertificado === 'string' && ativ.linkCertificado.trim()
        ? ativ.linkCertificado.trim()
        : undefined;
    const observacao =
      typeof ativ.observacao === 'string' && ativ.observacao.trim()
        ? ativ.observacao.trim()
        : undefined;
    return {
      id: ativ.id,
      titulo: ativ.titulo.trim(),
      categoria: ativ.categoria as CategoriaAtividadeComplementar,
      horas: ativ.horas,
      ...(data ? { data } : {}),
      ...(linkCertificado ? { linkCertificado } : {}),
      ...(observacao ? { observacao } : {}),
      criadoEm:
        typeof ativ.criadoEm === 'string' && ativ.criadoEm.trim()
          ? ativ.criadoEm.trim()
          : new Date().toISOString(),
    };
  });
}

export function validarBackupJson(payload: unknown): SemestraBackup {
  if (!isRecord(payload)) {
    throw new Error('Arquivo JSON inválido. Selecione um backup exportado pelo Semestra.');
  }

  const schemaVersion = payload.schemaVersion;
  if (schemaVersion !== 1 && schemaVersion !== 2) {
    throw new Error(
      'Versão de backup não suportada. Este arquivo não é compatível com o esquema do Semestra.',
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
  let materias = data.materias.map((m, idx) => validarMateria(m, idx));

  const prefRaw = isRecord(data.preferencias) ? data.preferencias : {};
  const tema: TemaPreferencia =
    typeof prefRaw.tema === 'string' && TEMAS_VALIDOS.has(prefRaw.tema)
      ? (prefRaw.tema as TemaPreferencia)
      : PREFERENCIAS_PADRAO.tema;
  const onboardingConcluido =
    typeof prefRaw.onboardingConcluido === 'boolean'
      ? prefRaw.onboardingConcluido
      : curso !== null;

  let matrizCurricular: MatrizCurricular | null = null;
  let atividadesComplementares: AtividadeComplementar[] = [];

  if (schemaVersion === 1) {
    const autoGerada = gerarMatrizCurricularAutomatica(semestres, materias);
    matrizCurricular = autoGerada.matrizCurricular;
    materias = autoGerada.materias;
    atividadesComplementares = [];
  } else {
    matrizCurricular = validarMatrizCurricular(data.matrizCurricular);
    atividadesComplementares = validarAtividadesComplementares(data.atividadesComplementares);
  }

  return {
    schemaVersion: 2,
    exportedAt:
      typeof payload.exportedAt === 'string' ? payload.exportedAt : new Date().toISOString(),
    data: {
      curso,
      preferencias: {
        tema,
        onboardingConcluido,
      },
      semestres,
      materias,
      matrizCurricular,
      atividadesComplementares,
    },
  };
}

export function resumirBackup(backup: SemestraBackup): ResumoBackup {
  const progresso = calcularProgressoCurso(
    backup.data.curso,
    backup.data.materias,
    backup.data.atividadesComplementares,
  );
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
  const progresso = calcularProgressoCurso(
    state.curso,
    state.materias,
    state.atividadesComplementares,
  );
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
