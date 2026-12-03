import {
  Avaliacao,
  Materia,
  REGRAS_APROVACAO_PADRAO,
  RegrasAprovacao,
  SituacaoMateria,
  Trabalho,
} from './types';

const SITUACOES_CONCLUIDAS_COM_CR: ReadonlySet<SituacaoMateria> = new Set([
  'Aprovado',
  'Aprovado via VS',
  'Reprovado por nota',
  'Reprovado por falta',
]);

const SITUACOES_PRESERVADAS: ReadonlySet<SituacaoMateria> = new Set([
  'Reprovado por falta',
  'Dispensado',
  'Trancado',
]);

export interface ResultadoSimuladorNota {
  disponivel: boolean;
  avaliacaoAlvoId?: string;
  avaliacaoAlvoTitulo?: string;
  notaNecessaria?: number;
  notaMaxAlvo?: number;
  jaGarantido?: boolean;
  impossivel?: boolean;
  pendentesCount: number;
}

export interface ResultadoSimuladorVS {
  aprovado: boolean;
  notaFinal: number;
  situacao: 'Aprovado via VS' | 'Reprovado por nota';
}

export interface ResumoCR {
  crAtual: number | null;
  crProjetado: number | null;
  variacao: number | null;
  totalConcluidasComNota: number;
  totalAtivasComNota: number;
}

interface ComponenteAvaliativo {
  id: string;
  titulo: string;
  tipo: 'avaliacao' | 'trabalho';
  peso: number;
  notaMax: number;
  notaEfetiva: number | null;
  somaTrabalhosVinculados: number;
  pendente: boolean;
  data?: string;
}

export function calcularSomaTrabalhosVinculados(
  avaliacaoId: string,
  trabalhos: Trabalho[],
): { soma: number; quantidadeComNota: number } {
  let soma = 0;
  let quantidadeComNota = 0;
  for (const trabalho of trabalhos) {
    if (trabalho.avaliacaoVinculadaId === avaliacaoId && trabalho.nota != null) {
      soma += trabalho.nota;
      quantidadeComNota += 1;
    }
  }
  return { soma, quantidadeComNota };
}

export function calcularNotaAvaliacao(avaliacao: Avaliacao, materia: Materia): number | null {
  const substituidaPorVR = materia.vr?.avaliacaoSubstituidaId === avaliacao.id;
  const notaBase = substituidaPorVR ? (materia.vr?.nota ?? null) : (avaliacao.nota ?? null);
  const { soma: somaTrabalhos, quantidadeComNota } = calcularSomaTrabalhosVinculados(
    avaliacao.id,
    materia.trabalhos,
  );

  if (notaBase === null && quantidadeComNota === 0) {
    return null;
  }

  return Math.min(avaliacao.notaMax, (notaBase ?? 0) + somaTrabalhos);
}

function montarComponentes(materia: Materia): ComponenteAvaliativo[] {
  const componentes: ComponenteAvaliativo[] = [];

  for (const avaliacao of materia.avaliacoes) {
    const substituidaPorVR = materia.vr?.avaliacaoSubstituidaId === avaliacao.id;
    const notaBase = substituidaPorVR ? (materia.vr?.nota ?? null) : (avaliacao.nota ?? null);
    const { soma: somaTrabalhos, quantidadeComNota } = calcularSomaTrabalhosVinculados(
      avaliacao.id,
      materia.trabalhos,
    );

    const pendente = notaBase === null;
    const notaEfetiva =
      notaBase === null && quantidadeComNota === 0
        ? null
        : Math.min(avaliacao.notaMax, (notaBase ?? 0) + somaTrabalhos);

    componentes.push({
      id: avaliacao.id,
      titulo: substituidaPorVR ? `VR (${avaliacao.titulo})` : avaliacao.titulo,
      tipo: 'avaliacao',
      peso: avaliacao.peso ?? 1,
      notaMax: avaliacao.notaMax,
      notaEfetiva,
      somaTrabalhosVinculados: somaTrabalhos,
      pendente,
      data: substituidaPorVR ? (materia.vr?.data ?? avaliacao.data) : avaliacao.data,
    });
  }

  for (const trabalho of materia.trabalhos) {
    if (trabalho.avaliacaoVinculadaId) continue;
    const pendente = trabalho.nota === undefined || trabalho.nota === null;
    componentes.push({
      id: trabalho.id,
      titulo: trabalho.titulo,
      tipo: 'trabalho',
      peso: trabalho.peso ?? 1,
      notaMax: trabalho.notaMax,
      notaEfetiva: pendente ? null : (trabalho.nota ?? 0),
      somaTrabalhosVinculados: 0,
      pendente,
      data: trabalho.data,
    });
  }

  return componentes;
}

export function calcularMediaParcialMateria(materia: Materia): number | null {
  const componentes = montarComponentes(materia).filter((c) => c.notaEfetiva !== null);
  if (componentes.length === 0) return null;

  if (materia.modoMedia === 'ponderada') {
    const somaPesos = componentes.reduce((acc, item) => acc + item.peso, 0);
    if (somaPesos <= 0) return null;
    const somaPonderada = componentes.reduce(
      (acc, item) => acc + (item.notaEfetiva ?? 0) * item.peso,
      0,
    );
    return somaPonderada / somaPesos;
  }

  const soma = componentes.reduce((acc, item) => acc + (item.notaEfetiva ?? 0), 0);
  return soma / componentes.length;
}

export function calcularMediaFinalMateria(
  materia: Materia,
  regras: RegrasAprovacao = REGRAS_APROVACAO_PADRAO,
): number | null {
  if (materia.notaFinal !== undefined && materia.notaFinal !== null) {
    return materia.notaFinal;
  }

  if (materia.vs && materia.vs.nota !== undefined && materia.vs.nota !== null) {
    if (materia.vs.nota >= regras.notaMinimaVs) {
      return regras.notaMinimaVs;
    }
    return calcularMediaParcialMateria(materia) ?? materia.vs.nota;
  }

  return calcularMediaParcialMateria(materia);
}

export function determinarSituacaoPorNotas(
  materia: Materia,
  regras: RegrasAprovacao = REGRAS_APROVACAO_PADRAO,
): SituacaoMateria {
  if (SITUACOES_PRESERVADAS.has(materia.situacao)) {
    return materia.situacao;
  }

  if (materia.vs && materia.vs.nota !== undefined && materia.vs.nota !== null) {
    return materia.vs.nota >= regras.notaMinimaVs ? 'Aprovado via VS' : 'Reprovado por nota';
  }

  const componentes = montarComponentes(materia);
  if (componentes.length === 0) {
    return 'Em curso';
  }

  const possuiPendente = componentes.some((c) => c.pendente);
  if (possuiPendente) {
    return 'Em curso';
  }

  const media = calcularMediaParcialMateria(materia);
  if (media === null) {
    return 'Em curso';
  }

  if (media >= regras.mediaDireta) {
    return 'Aprovado';
  }
  if (media >= regras.faixaVsMin) {
    return 'Em VS';
  }
  return 'Reprovado por nota';
}

export function simularNotaNecessaria(
  materia: Materia,
  regras: RegrasAprovacao = REGRAS_APROVACAO_PADRAO,
): ResultadoSimuladorNota {
  const componentes = montarComponentes(materia);
  const pendentes = componentes.filter((c) => c.pendente);

  if (pendentes.length === 0) {
    return { disponivel: false, pendentesCount: 0 };
  }

  // Prioriza Avaliação principal pendente (e mais próxima por data, se houver)
  const pendentesOrdenados = [...pendentes].sort((a, b) => {
    if (a.tipo !== b.tipo) return a.tipo === 'avaliacao' ? -1 : 1;
    if (a.data && b.data) return a.data.localeCompare(b.data);
    if (a.data) return -1;
    if (b.data) return 1;
    return 0;
  });

  const alvo = pendentesOrdenados[0];
  const concluidos = componentes.filter((c) => !c.pendente);

  let notaCompostaNecessaria: number;

  if (materia.modoMedia === 'ponderada') {
    const pesoTotal = componentes.reduce((acc, c) => acc + c.peso, 0);
    const pesoPendentes = pendentes.reduce((acc, c) => acc + c.peso, 0);
    if (pesoTotal <= 0 || pesoPendentes <= 0) {
      return { disponivel: false, pendentesCount: pendentes.length };
    }
    const somaConcluidos = concluidos.reduce(
      (acc, c) => acc + (c.notaEfetiva ?? 0) * c.peso,
      0,
    );
    notaCompostaNecessaria = (regras.mediaDireta * pesoTotal - somaConcluidos) / pesoPendentes;
  } else {
    const totalComponentes = componentes.length;
    const somaConcluidos = concluidos.reduce((acc, c) => acc + (c.notaEfetiva ?? 0), 0);
    notaCompostaNecessaria =
      (regras.mediaDireta * totalComponentes - somaConcluidos) / pendentes.length;
  }

  const notaNecessariaNaProva = notaCompostaNecessaria - alvo.somaTrabalhosVinculados;
  const jaGarantido = notaNecessariaNaProva <= 0;
  const notaFinalNecessaria = jaGarantido ? 0 : notaNecessariaNaProva;
  const maxProvaRestante = Math.max(0, alvo.notaMax - alvo.somaTrabalhosVinculados);
  const impossivel = notaFinalNecessaria > maxProvaRestante;

  return {
    disponivel: true,
    avaliacaoAlvoId: alvo.id,
    avaliacaoAlvoTitulo: alvo.titulo,
    notaNecessaria: Number(notaFinalNecessaria.toFixed(2)),
    notaMaxAlvo: maxProvaRestante,
    jaGarantido,
    impossivel,
    pendentesCount: pendentes.length,
  };
}

export function simularNotaVS(
  notaVs: number,
  regras: RegrasAprovacao = REGRAS_APROVACAO_PADRAO,
): ResultadoSimuladorVS {
  if (notaVs >= regras.notaMinimaVs) {
    return {
      aprovado: true,
      notaFinal: regras.notaMinimaVs,
      situacao: 'Aprovado via VS',
    };
  }

  return {
    aprovado: false,
    notaFinal: notaVs,
    situacao: 'Reprovado por nota',
  };
}

export function calcularCR(
  materias: Materia[],
  semestreAtivoId?: string | null,
  regras: RegrasAprovacao = REGRAS_APROVACAO_PADRAO,
): ResumoCR {
  const notasConcluidas: number[] = [];
  const notasAtivas: number[] = [];

  for (const materia of materias) {
    if (materia.situacao === 'Trancado' || materia.situacao === 'Dispensado') {
      continue;
    }

    const pertenceAoSemestreAtivo =
      semestreAtivoId != null && materia.semestreId === semestreAtivoId;

    if (pertenceAoSemestreAtivo) {
      const mediaAtiva = calcularMediaFinalMateria(materia, regras);
      if (mediaAtiva !== null) {
        notasAtivas.push(mediaAtiva);
      }
      continue;
    }

    if (SITUACOES_CONCLUIDAS_COM_CR.has(materia.situacao)) {
      const notaConcluida =
        materia.notaFinal !== undefined && materia.notaFinal !== null
          ? materia.notaFinal
          : calcularMediaFinalMateria(materia, regras);
      if (notaConcluida !== null) {
        notasConcluidas.push(notaConcluida);
      }
    }
  }

  const crAtual =
    notasConcluidas.length > 0
      ? notasConcluidas.reduce((acc, n) => acc + n, 0) / notasConcluidas.length
      : null;

  const todasNotas = [...notasConcluidas, ...notasAtivas];
  const crProjetado =
    todasNotas.length > 0
      ? todasNotas.reduce((acc, n) => acc + n, 0) / todasNotas.length
      : null;

  const variacao = crAtual !== null && crProjetado !== null ? crProjetado - crAtual : null;

  return {
    crAtual,
    crProjetado,
    variacao,
    totalConcluidasComNota: notasConcluidas.length,
    totalAtivasComNota: notasAtivas.length,
  };
}
