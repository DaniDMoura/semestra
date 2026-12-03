import { DIAS_SEMANA_OPTIONS } from './formatters';
import { DiaSemana, Encontro, IconeMateria, Materia, Semestre } from './types';

export interface BlocoGrade {
  materia: Materia;
  encontro: Encontro;
  localExibicao: string;
}

export interface DiaGradeSemanal {
  diaSemana: DiaSemana;
  nomeDia: string;
  nomeCurto: string;
  dataISO: string;
  ehHoje: boolean;
  totalHoras: number;
  blocos: BlocoGrade[];
}

export interface ProximaAvaliacao {
  id: string;
  tipo: 'avaliacao' | 'trabalho';
  titulo: string;
  data: string; // YYYY-MM-DD
  materiaId: string;
  materiaNome: string;
  materiaIcone: IconeMateria;
  detalhe: string;
  peso?: number;
  nota?: number | null;
}

export type TipoItemAgenda = 'avaliacao' | 'trabalho' | 'tarefa';

export interface ItemAgenda {
  id: string;
  entidadeId: string;
  tipo: TipoItemAgenda;
  titulo: string;
  data?: string; // YYYY-MM-DD
  materiaId: string;
  materiaNome: string;
  materiaIcone: IconeMateria;
  detalhe: string;
  concluida?: boolean;
}

export interface GruposAgenda {
  estaSemana: ItemAgenda[];
  proximaSemana: ItemAgenda[];
  depois: ItemAgenda[];
}

export interface DiaCalendarioMensal {
  dataISO: string;
  dia: number;
  pertenceAoMes: boolean;
  ehHoje: boolean;
  temEncontro: boolean;
  temAvaliacao: boolean;
  temTrabalho: boolean;
  temTarefa: boolean;
  encontrosDoDia: BlocoGrade[];
}

export const NOMES_MESES_PT_BR = [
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
] as const;

export function toLocalDateISO(date: Date): string {
  const ano = date.getFullYear();
  const mes = String(date.getMonth() + 1).padStart(2, '0');
  const dia = String(date.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

function addDays(base: Date, days: number): Date {
  return new Date(base.getFullYear(), base.getMonth(), base.getDate() + days);
}

function getMondayOfWeek(referencia: Date): Date {
  const jsDay = referencia.getDay(); // 0 = Dom, 1 = Seg .. 6 = Sáb
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  return addDays(referencia, diffToMonday);
}

function ordenarBlocos(blocos: BlocoGrade[]): BlocoGrade[] {
  return [...blocos].sort((a, b) => {
    const cmpHora = a.encontro.horarioInicio.localeCompare(b.encontro.horarioInicio);
    if (cmpHora !== 0) return cmpHora;
    return a.materia.nome.localeCompare(b.materia.nome, 'pt-BR');
  });
}

function ordenarItensAgenda(itens: ItemAgenda[]): ItemAgenda[] {
  return [...itens].sort((a, b) => {
    if (a.data && b.data) {
      const cmpData = a.data.localeCompare(b.data);
      if (cmpData !== 0) return cmpData;
    } else if (a.data && !b.data) {
      return -1;
    } else if (!a.data && b.data) {
      return 1;
    }
    const cmpTitulo = a.titulo.localeCompare(b.titulo, 'pt-BR');
    if (cmpTitulo !== 0) return cmpTitulo;
    return a.materiaNome.localeCompare(b.materiaNome, 'pt-BR');
  });
}

export function construirGradeSemanal(
  materias: Materia[],
  semestreId: string | null | undefined,
  referencia: Date = new Date(),
): DiaGradeSemanal[] {
  const materiasSemestre = semestreId
    ? materias.filter((m) => m.semestreId === semestreId)
    : [];
  const segunda = getMondayOfWeek(referencia);
  const hojeISO = toLocalDateISO(referencia);

  return DIAS_SEMANA_OPTIONS.map((diaOpt) => {
    const dataDia = addDays(segunda, diaOpt.id - 1);
    const dataISO = toLocalDateISO(dataDia);
    const blocosDia: BlocoGrade[] = [];

    for (const materia of materiasSemestre) {
      for (const encontro of materia.encontros) {
        if (encontro.diaSemana !== diaOpt.id) continue;
        blocosDia.push({
          materia,
          encontro,
          localExibicao: encontro.local?.trim() || materia.sala?.trim() || 'Local não definido',
        });
      }
    }

    const ordenados = ordenarBlocos(blocosDia);
    const totalHoras = ordenados.reduce((acc, b) => acc + b.encontro.duracaoHoras, 0);

    return {
      diaSemana: diaOpt.id,
      nomeDia: diaOpt.completo,
      nomeCurto: diaOpt.curto,
      dataISO,
      ehHoje: dataISO === hojeISO,
      totalHoras,
      blocos: ordenados,
    };
  });
}

export function obterProximasAvaliacoes(
  materias: Materia[],
  semestreId: string | null | undefined,
  referencia: Date = new Date(),
): ProximaAvaliacao[] {
  if (!semestreId) return [];

  const hojeISO = toLocalDateISO(referencia);
  const proximas: ProximaAvaliacao[] = [];

  for (const materia of materias) {
    if (materia.semestreId !== semestreId) continue;

    for (const avaliacao of materia.avaliacoes) {
      if (!avaliacao.data || avaliacao.data < hojeISO) continue;
      const detalhe =
        materia.modoMedia === 'ponderada' && avaliacao.peso != null
          ? `Avaliação · Peso ${avaliacao.peso}%`
          : 'Avaliação';
      proximas.push({
        id: `av_${materia.id}_${avaliacao.id}`,
        tipo: 'avaliacao',
        titulo: avaliacao.titulo,
        data: avaliacao.data,
        materiaId: materia.id,
        materiaNome: materia.nome,
        materiaIcone: materia.icone,
        detalhe,
        peso: avaliacao.peso,
        nota: avaliacao.nota,
      });
    }

    for (const trabalho of materia.trabalhos) {
      if (!trabalho.data || trabalho.data < hojeISO) continue;
      const detalhe =
        materia.modoMedia === 'ponderada' && trabalho.peso != null
          ? `Trabalho · Peso ${trabalho.peso}%`
          : 'Trabalho';
      proximas.push({
        id: `trab_${materia.id}_${trabalho.id}`,
        tipo: 'trabalho',
        titulo: trabalho.titulo,
        data: trabalho.data,
        materiaId: materia.id,
        materiaNome: materia.nome,
        materiaIcone: materia.icone,
        detalhe,
        peso: trabalho.peso,
        nota: trabalho.nota,
      });
    }
  }

  return proximas.sort((a, b) => {
    const cmpData = a.data.localeCompare(b.data);
    if (cmpData !== 0) return cmpData;
    const cmpMateria = a.materiaNome.localeCompare(b.materiaNome, 'pt-BR');
    if (cmpMateria !== 0) return cmpMateria;
    return a.titulo.localeCompare(b.titulo, 'pt-BR');
  });
}

export function construirItensAgenda(
  materias: Materia[],
  semestreId: string | null | undefined,
): ItemAgenda[] {
  if (!semestreId) return [];

  const itens: ItemAgenda[] = [];

  for (const materia of materias) {
    if (materia.semestreId !== semestreId) continue;

    for (const avaliacao of materia.avaliacoes) {
      const detalhe =
        materia.modoMedia === 'ponderada' && avaliacao.peso != null
          ? `Avaliação · Peso ${avaliacao.peso}%`
          : 'Avaliação';
      itens.push({
        id: `agenda_av_${materia.id}_${avaliacao.id}`,
        entidadeId: avaliacao.id,
        tipo: 'avaliacao',
        titulo: avaliacao.titulo,
        data: avaliacao.data,
        materiaId: materia.id,
        materiaNome: materia.nome,
        materiaIcone: materia.icone,
        detalhe,
      });
    }

    for (const trabalho of materia.trabalhos) {
      const detalhe =
        materia.modoMedia === 'ponderada' && trabalho.peso != null
          ? `Trabalho · Peso ${trabalho.peso}%`
          : 'Trabalho';
      itens.push({
        id: `agenda_trab_${materia.id}_${trabalho.id}`,
        entidadeId: trabalho.id,
        tipo: 'trabalho',
        titulo: trabalho.titulo,
        data: trabalho.data,
        materiaId: materia.id,
        materiaNome: materia.nome,
        materiaIcone: materia.icone,
        detalhe,
      });
    }

    for (const tarefa of materia.tarefas) {
      itens.push({
        id: `agenda_tar_${materia.id}_${tarefa.id}`,
        entidadeId: tarefa.id,
        tipo: 'tarefa',
        titulo: tarefa.titulo,
        data: tarefa.data,
        materiaId: materia.id,
        materiaNome: materia.nome,
        materiaIcone: materia.icone,
        detalhe: 'Tarefa',
        concluida: tarefa.concluida,
      });
    }
  }

  return ordenarItensAgenda(itens);
}

export function agruparItensAgenda(
  itens: ItemAgenda[],
  referencia: Date = new Date(),
): GruposAgenda {
  const hojeISO = toLocalDateISO(referencia);
  const segundaAtual = getMondayOfWeek(referencia);
  const fimEstaSemanaISO = toLocalDateISO(addDays(segundaAtual, 6));
  const inicioProximaSemanaISO = toLocalDateISO(addDays(segundaAtual, 7));
  const fimProximaSemanaISO = toLocalDateISO(addDays(segundaAtual, 13));

  const estaSemana: ItemAgenda[] = [];
  const proximaSemana: ItemAgenda[] = [];
  const depois: ItemAgenda[] = [];

  for (const item of itens) {
    if (!item.data) {
      if (item.tipo === 'tarefa') {
        depois.push(item);
      }
      continue;
    }

    if (item.data < hojeISO) {
      continue;
    }

    if (item.data <= fimEstaSemanaISO) {
      estaSemana.push(item);
    } else if (item.data >= inicioProximaSemanaISO && item.data <= fimProximaSemanaISO) {
      proximaSemana.push(item);
    } else {
      depois.push(item);
    }
  }

  return {
    estaSemana: ordenarItensAgenda(estaSemana),
    proximaSemana: ordenarItensAgenda(proximaSemana),
    depois: ordenarItensAgenda(depois),
  };
}

export function construirCalendarioMensal(
  ano: number,
  mes: number,
  materias: Materia[],
  semestreAtivo: Semestre | null,
  referencia: Date = new Date(),
): DiaCalendarioMensal[] {
  const materiasSemestre = semestreAtivo
    ? materias.filter((m) => m.semestreId === semestreAtivo.id)
    : [];

  const hojeISO = toLocalDateISO(referencia);
  const primeiroDiaMes = new Date(ano, mes, 1);
  const ultimoDiaMes = new Date(ano, mes + 1, 0);

  // Grid inicia no Domingo da semana do dia 1 e termina no Sábado da semana do último dia
  const inicioGrid = addDays(primeiroDiaMes, -primeiroDiaMes.getDay());
  const fimGrid = addDays(ultimoDiaMes, 6 - ultimoDiaMes.getDay());

  // Pré-indexa datas de avaliações, trabalhos e tarefas
  const datasAvaliacao = new Set<string>();
  const datasTrabalho = new Set<string>();
  const datasTarefa = new Set<string>();
  const encontrosPorDia = new Map<DiaSemana, BlocoGrade[]>();

  for (const materia of materiasSemestre) {
    for (const av of materia.avaliacoes) {
      if (av.data) datasAvaliacao.add(av.data);
    }
    for (const trab of materia.trabalhos) {
      if (trab.data) datasTrabalho.add(trab.data);
    }
    for (const tar of materia.tarefas) {
      if (tar.data) datasTarefa.add(tar.data);
    }
    for (const enc of materia.encontros) {
      const lista = encontrosPorDia.get(enc.diaSemana) ?? [];
      lista.push({
        materia,
        encontro: enc,
        localExibicao: enc.local?.trim() || materia.sala?.trim() || 'Local não definido',
      });
      encontrosPorDia.set(enc.diaSemana, lista);
    }
  }

  for (const [dia, blocos] of encontrosPorDia.entries()) {
    encontrosPorDia.set(dia, ordenarBlocos(blocos));
  }

  const celulas: DiaCalendarioMensal[] = [];
  let cursor = inicioGrid;

  while (cursor <= fimGrid) {
    const dataISO = toLocalDateISO(cursor);
    const jsDay = cursor.getDay();
    const dentroDoSemestre =
      !semestreAtivo ||
      ((!semestreAtivo.dataInicio || dataISO >= semestreAtivo.dataInicio) &&
        (!semestreAtivo.dataFim || dataISO <= semestreAtivo.dataFim));

    const encontrosDoDia =
      jsDay >= 1 && jsDay <= 6 && dentroDoSemestre
        ? (encontrosPorDia.get(jsDay as DiaSemana) ?? [])
        : [];

    celulas.push({
      dataISO,
      dia: cursor.getDate(),
      pertenceAoMes: cursor.getMonth() === mes && cursor.getFullYear() === ano,
      ehHoje: dataISO === hojeISO,
      temEncontro: encontrosDoDia.length > 0,
      temAvaliacao: datasAvaliacao.has(dataISO),
      temTrabalho: datasTrabalho.has(dataISO),
      temTarefa: datasTarefa.has(dataISO),
      encontrosDoDia,
    });

    cursor = addDays(cursor, 1);
  }

  return celulas;
}
