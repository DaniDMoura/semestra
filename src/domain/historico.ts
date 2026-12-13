import {
  AtividadeComplementar,
  Curso,
  FecharSemestreMateriaInput,
  Materia,
  MatrizCurricular,
  REGRAS_APROVACAO_PADRAO,
  RegrasAprovacao,
  Semestre,
  SITUACOES_QUE_ENTRAM_NO_CR,
  SITUACOES_QUE_SOMAM_HORAS,
  SituacaoHistorico,
  SituacaoMateria,
} from './types';
import {
  calcularProgressoComplementares,
  calcularProgressoCurso,
  ProgressoCurso,
} from './calculations';
import { calcularCR, calcularMediaFinalMateria } from './notas';

const SITUACOES_SEM_NOTA: ReadonlySet<SituacaoMateria> = new Set(['Trancado', 'Dispensado']);

export interface PontoEvolucaoCR {
  semestreId: string;
  semestreNome: string;
  crSemestre: number | null;
  crAcumulado: number;
  totalComNota: number;
}

export interface ResumoSemestreArquivado {
  semestre: Semestre;
  materias: Materia[];
  crSemestre: number | null;
  horasConcluidas: number;
  totalMaterias: number;
}

export interface CategoriaIntegralizacao {
  concluidas: number;
  meta: number;
}

export interface IntegralizacaoCurso {
  modo: 'detalhada' | 'consolidada';
  horasConcluidas: number;
  cargaHorariaTotal: number;
  horasFaltantes: number;
  percentualConcluido: number;
  horasMaterias: number;
  obrigatorias: CategoriaIntegralizacao | null;
  optativas: CategoriaIntegralizacao | null;
  complementares: CategoriaIntegralizacao | null;
}

export interface ResumoHistorico {
  crGeral: number | null;
  variacaoCrAnterior: number | null;
  semestreAnteriorNome: string | null;
  totalMateriasConcluidas: number;
  progressoCurso: ProgressoCurso;
  integralizacao: IntegralizacaoCurso;
  evolucaoCr: PontoEvolucaoCR[];
  semestresArquivados: ResumoSemestreArquivado[];
}

export interface ImpactoFechamentoSemestre {
  crAntes: number | null;
  crDepois: number | null;
  variacaoCr: number | null;
  horasAntes: number;
  horasDepois: number;
  horasGanhas: number;
  cargaHorariaTotal: number;
  percentualAntes: number;
  percentualDepois: number;
}

export function situacaoAceitaNotaFinal(situacao: SituacaoMateria): boolean {
  return !SITUACOES_SEM_NOTA.has(situacao);
}

export function inferirDatasPorNomeSemestre(nomeSemestre: string): {
  dataInicio: string;
  dataFim: string;
} {
  const match = nomeSemestre.trim().match(/^(\d{4})\.([12])$/);
  if (match) {
    const ano = match[1];
    const numeroSemestre = match[2];
    if (numeroSemestre === '1') {
      return { dataInicio: `${ano}-03-01`, dataFim: `${ano}-07-15` };
    }
    return { dataInicio: `${ano}-08-01`, dataFim: `${ano}-12-18` };
  }

  const anoAtual = new Date().getFullYear();
  return {
    dataInicio: `${anoAtual}-03-01`,
    dataFim: `${anoAtual}-07-15`,
  };
}

function compararSemestresCronologicamente(a: Semestre, b: Semestre): number {
  const cmpInicio = a.dataInicio.localeCompare(b.dataInicio);
  if (cmpInicio !== 0) return cmpInicio;
  const cmpNome = a.nome.localeCompare(b.nome, 'pt-BR');
  if (cmpNome !== 0) return cmpNome;
  return a.criadoEm.localeCompare(b.criadoEm);
}

function obterNotaParaCR(materia: Materia, regras: RegrasAprovacao): number | null {
  if (!SITUACOES_QUE_ENTRAM_NO_CR.has(materia.situacao)) {
    return null;
  }
  if (materia.notaFinal !== undefined && materia.notaFinal !== null) {
    return materia.notaFinal;
  }
  return calcularMediaFinalMateria(materia, regras);
}

export function calcularIntegralizacaoCurso(
  curso: Curso | null,
  materias: Materia[],
  matrizCurricular: MatrizCurricular | null = null,
  atividadesComplementares: AtividadeComplementar[] = [],
): IntegralizacaoCurso {
  const progresso = calcularProgressoCurso(curso, materias, atividadesComplementares);
  const progressoComp = calcularProgressoComplementares(curso, atividadesComplementares);

  const complementares: CategoriaIntegralizacao | null =
    progressoComp.metaHoras > 0 || progressoComp.horasContabilizadas > 0
      ? {
          concluidas: progressoComp.horasContabilizadas,
          meta: progressoComp.metaHoras,
        }
      : null;

  if (
    !matrizCurricular ||
    matrizCurricular.origem === 'auto' ||
    matrizCurricular.itens.length === 0
  ) {
    return {
      modo: 'consolidada',
      horasConcluidas: progresso.horasConcluidas,
      cargaHorariaTotal: progresso.cargaHorariaTotal,
      horasFaltantes: progresso.horasFaltantes,
      percentualConcluido: progresso.percentualConcluido,
      horasMaterias: progresso.horasMaterias,
      obrigatorias: null,
      optativas: null,
      complementares,
    };
  }

  const itensPorId = new Map(matrizCurricular.itens.map((item) => [item.id, item]));
  const metaObrigatorias = matrizCurricular.itens
    .filter((item) => !item.optativa)
    .reduce((acc, item) => acc + Math.max(0, item.cargaHoraria), 0);

  const metaOptativasRestante = Math.max(
    0,
    progresso.cargaHorariaTotal - metaObrigatorias - progressoComp.metaHoras,
  );
  const somaOptativasMatriz = matrizCurricular.itens
    .filter((item) => item.optativa)
    .reduce((acc, item) => acc + Math.max(0, item.cargaHoraria), 0);
  const metaOptativas =
    progresso.cargaHorariaTotal > 0 ? metaOptativasRestante : somaOptativasMatriz;

  let concluidasObrigatorias = 0;
  let concluidasOptativas = 0;

  for (const materia of materias) {
    if (!SITUACOES_QUE_SOMAM_HORAS.has(materia.situacao)) continue;
    const item = materia.itemMatrizId ? itensPorId.get(materia.itemMatrizId) : undefined;
    if (!item || item.optativa) {
      concluidasOptativas += materia.cargaHoraria;
    } else {
      concluidasObrigatorias += materia.cargaHoraria;
    }
  }

  const obrigatorias: CategoriaIntegralizacao | null =
    metaObrigatorias > 0 || concluidasObrigatorias > 0
      ? { concluidas: concluidasObrigatorias, meta: metaObrigatorias }
      : null;

  const optativas: CategoriaIntegralizacao | null =
    metaOptativas > 0 || concluidasOptativas > 0
      ? { concluidas: concluidasOptativas, meta: metaOptativas }
      : null;

  const temDetalhes = obrigatorias !== null || optativas !== null || complementares !== null;

  return {
    modo: temDetalhes ? 'detalhada' : 'consolidada',
    horasConcluidas: progresso.horasConcluidas,
    cargaHorariaTotal: progresso.cargaHorariaTotal,
    horasFaltantes: progresso.horasFaltantes,
    percentualConcluido: progresso.percentualConcluido,
    horasMaterias: progresso.horasMaterias,
    obrigatorias,
    optativas,
    complementares,
  };
}

export function calcularResumoHistorico(
  curso: Curso | null,
  semestres: Semestre[],
  materias: Materia[],
  regras: RegrasAprovacao = curso?.regrasAprovacao ?? REGRAS_APROVACAO_PADRAO,
  atividadesComplementares: AtividadeComplementar[] = [],
  matrizCurricular: MatrizCurricular | null = null,
): ResumoHistorico {
  const semestreAtivo = semestres.find((s) => s.ativo) ?? null;
  const arquivadosCronologicos = semestres
    .filter((s) => s.arquivado)
    .sort(compararSemestresCronologicamente);

  const materiasPorSemestre = new Map<string, Materia[]>();
  for (const materia of materias) {
    const lista = materiasPorSemestre.get(materia.semestreId) ?? [];
    lista.push(materia);
    materiasPorSemestre.set(materia.semestreId, lista);
  }

  const evolucaoCr: PontoEvolucaoCR[] = [];
  const resumosCronologicos: ResumoSemestreArquivado[] = [];
  const notasAcumuladas: number[] = [];

  for (const semestre of arquivadosCronologicos) {
    const materiasDoSemestre = [...(materiasPorSemestre.get(semestre.id) ?? [])].sort((a, b) =>
      a.nome.localeCompare(b.nome, 'pt-BR'),
    );

    const notasDoSemestre: number[] = [];
    let horasConcluidas = 0;

    for (const materia of materiasDoSemestre) {
      if (SITUACOES_QUE_SOMAM_HORAS.has(materia.situacao)) {
        horasConcluidas += materia.cargaHoraria;
      }
      const notaCr = obterNotaParaCR(materia, regras);
      if (notaCr !== null) {
        notasDoSemestre.push(notaCr);
        notasAcumuladas.push(notaCr);
      }
    }

    const crSemestre =
      notasDoSemestre.length > 0
        ? notasDoSemestre.reduce((acc, n) => acc + n, 0) / notasDoSemestre.length
        : null;

    if (notasAcumuladas.length > 0) {
      const crAcumulado =
        notasAcumuladas.reduce((acc, n) => acc + n, 0) / notasAcumuladas.length;
      evolucaoCr.push({
        semestreId: semestre.id,
        semestreNome: semestre.nome,
        crSemestre,
        crAcumulado,
        totalComNota: notasDoSemestre.length,
      });
    }

    resumosCronologicos.push({
      semestre,
      materias: materiasDoSemestre,
      crSemestre,
      horasConcluidas,
      totalMaterias: materiasDoSemestre.length,
    });
  }

  const resumoCr = calcularCR(materias, semestreAtivo?.id ?? null, regras);
  const crGeral = resumoCr.crAtual;

  let variacaoCrAnterior: number | null = null;
  let semestreAnteriorNome: string | null = null;
  if (evolucaoCr.length >= 2) {
    const ultimo = evolucaoCr[evolucaoCr.length - 1];
    const penultimo = evolucaoCr[evolucaoCr.length - 2];
    variacaoCrAnterior = ultimo.crAcumulado - penultimo.crAcumulado;
    semestreAnteriorNome = penultimo.semestreNome;
  }

  const totalMateriasConcluidas = materias.reduce((acc, materia) => {
    if (SITUACOES_QUE_SOMAM_HORAS.has(materia.situacao)) {
      return acc + 1;
    }
    return acc;
  }, 0);

  const progressoCurso = calcularProgressoCurso(curso, materias, atividadesComplementares);
  const integralizacao = calcularIntegralizacaoCurso(
    curso,
    materias,
    matrizCurricular,
    atividadesComplementares,
  );

  return {
    crGeral,
    variacaoCrAnterior,
    semestreAnteriorNome,
    totalMateriasConcluidas,
    progressoCurso,
    integralizacao,
    evolucaoCr,
    semestresArquivados: [...resumosCronologicos].reverse(),
  };
}

export function prepararItensFechamentoSemestre(
  materiasAtivas: Materia[],
  regras: RegrasAprovacao = REGRAS_APROVACAO_PADRAO,
): FecharSemestreMateriaInput[] {
  return materiasAtivas.map((materia) => {
    const mediaCalculada = calcularMediaFinalMateria(materia, regras);
    const notaSugerida =
      mediaCalculada !== null ? Number(mediaCalculada.toFixed(1)) : null;

    let situacaoSugerida: SituacaoHistorico;
    if (
      materia.situacao === 'Aprovado' ||
      materia.situacao === 'Aprovado via VS' ||
      materia.situacao === 'Dispensado' ||
      materia.situacao === 'Reprovado por nota' ||
      materia.situacao === 'Reprovado por falta' ||
      materia.situacao === 'Trancado'
    ) {
      situacaoSugerida = materia.situacao;
    } else if (materia.vs?.nota !== undefined && materia.vs?.nota !== null) {
      situacaoSugerida =
        materia.vs.nota >= regras.notaMinimaVs ? 'Aprovado via VS' : 'Reprovado por nota';
    } else if (notaSugerida !== null) {
      situacaoSugerida =
        notaSugerida >= regras.mediaDireta ? 'Aprovado' : 'Reprovado por nota';
    } else {
      situacaoSugerida = 'Aprovado';
    }

    return {
      materiaId: materia.id,
      situacao: situacaoSugerida,
      notaFinal: situacaoAceitaNotaFinal(situacaoSugerida) ? notaSugerida : null,
    };
  });
}

export function calcularImpactoFechamentoSemestre(
  curso: Curso | null,
  materias: Materia[],
  semestreAtivoId: string,
  confirmacoes: FecharSemestreMateriaInput[],
  regras: RegrasAprovacao = curso?.regrasAprovacao ?? REGRAS_APROVACAO_PADRAO,
  atividadesComplementares: AtividadeComplementar[] = [],
): ImpactoFechamentoSemestre {
  const crAntes = calcularCR(materias, semestreAtivoId, regras).crAtual;
  const progressoAntes = calcularProgressoCurso(curso, materias, atividadesComplementares);

  const confirmacoesPorId = new Map(confirmacoes.map((c) => [c.materiaId, c]));
  const materiasSimuladas = materias.map((materia) => {
    const conf = confirmacoesPorId.get(materia.id);
    if (!conf) return materia;
    return {
      ...materia,
      situacao: conf.situacao,
      notaFinal: situacaoAceitaNotaFinal(conf.situacao) ? conf.notaFinal : null,
    };
  });

  // Após fechar o semestre, o semestre fechado não é mais ativo (semestreAtivoId = null)
  const crDepois = calcularCR(materiasSimuladas, null, regras).crAtual;
  const progressoDepois = calcularProgressoCurso(
    curso,
    materiasSimuladas,
    atividadesComplementares,
  );

  const variacaoCr = crAntes !== null && crDepois !== null ? crDepois - crAntes : null;

  return {
    crAntes,
    crDepois,
    variacaoCr,
    horasAntes: progressoAntes.horasConcluidas,
    horasDepois: progressoDepois.horasConcluidas,
    horasGanhas: progressoDepois.horasConcluidas - progressoAntes.horasConcluidas,
    cargaHorariaTotal: progressoDepois.cargaHorariaTotal,
    percentualAntes: progressoAntes.percentualConcluido,
    percentualDepois: progressoDepois.percentualConcluido,
  };
}

export function sugerirProximoSemestre(semestreAtual: Semestre | null): {
  nome: string;
  dataInicio: string;
  dataFim: string;
} {
  if (semestreAtual) {
    const match = semestreAtual.nome.trim().match(/^(\d{4})\.([12])$/);
    if (match) {
      const ano = Number(match[1]);
      const numeroSemestre = Number(match[2]);
      if (numeroSemestre === 1) {
        return {
          nome: `${ano}.2`,
          dataInicio: `${ano}-08-01`,
          dataFim: `${ano}-12-18`,
        };
      }
      return {
        nome: `${ano + 1}.1`,
        dataInicio: `${ano + 1}-03-01`,
        dataFim: `${ano + 1}-07-15`,
      };
    }
  }

  const proximoAno = new Date().getFullYear() + 1;
  return {
    nome: `${proximoAno}.1`,
    dataInicio: `${proximoAno}-03-01`,
    dataFim: `${proximoAno}-07-15`,
  };
}
