import { ItemMatriz, MatrizCurricular } from './types';

export interface GrupoPeriodoOnboarding {
  numero: number;
  titulo: string;
  itens: ItemMatriz[];
}

export function agruparItensMatrizPorPeriodo(matriz: MatrizCurricular): {
  gruposPeriodos: GrupoPeriodoOnboarding[];
  itensOptativas: ItemMatriz[];
} {
  const periodosOrdenados = [...matriz.periodos].sort((a, b) => a.numero - b.numero);
  const gruposPeriodos = periodosOrdenados.map((periodo) => ({
    numero: periodo.numero,
    titulo: periodo.nome?.trim() || `${periodo.numero}º período`,
    itens: matriz.itens.filter((item) => !item.optativa && item.periodo === periodo.numero),
  }));
  const itensOptativas = matriz.itens.filter((item) => item.optativa || item.periodo === null);
  return { gruposPeriodos, itensOptativas };
}

export function calcularPeriodoReferenciaSelecionado(
  matriz: MatrizCurricular,
  selecionadosSet: ReadonlySet<string>,
): number | null {
  const contagemPorPeriodo = new Map<number, number>();
  for (const item of matriz.itens) {
    if (!selecionadosSet.has(item.id)) continue;
    if (item.optativa || item.periodo === null) continue;
    contagemPorPeriodo.set(item.periodo, (contagemPorPeriodo.get(item.periodo) ?? 0) + 1);
  }

  let periodoReferencia: number | null = null;
  let maiorFrequencia = 0;

  for (const [periodo, frequencia] of contagemPorPeriodo.entries()) {
    if (
      frequencia > maiorFrequencia ||
      (frequencia === maiorFrequencia &&
        (periodoReferencia === null || periodo > periodoReferencia))
    ) {
      maiorFrequencia = frequencia;
      periodoReferencia = periodo;
    }
  }

  return periodoReferencia;
}

export function obterItensPeriodosAnteriores(
  matriz: MatrizCurricular,
  selecionadosSet: ReadonlySet<string>,
  periodoReferencia: number | null,
): ItemMatriz[] {
  if (periodoReferencia === null) return [];
  return matriz.itens.filter(
    (item) =>
      !item.optativa &&
      item.periodo !== null &&
      item.periodo < periodoReferencia &&
      !selecionadosSet.has(item.id),
  );
}

export function formatarRotuloPeriodosAnteriores(periodoReferencia: number | null): string {
  if (periodoReferencia === null || periodoReferencia <= 1) return '';
  const ultimoAnterior = periodoReferencia - 1;
  return ultimoAnterior === 1 ? '1º período' : `1º ao ${ultimoAnterior}º período`;
}

export function calcularResumoSelecionados(
  matriz: MatrizCurricular,
  selecionadosSet: ReadonlySet<string>,
): { quantidade: number; horas: number } {
  let quantidade = 0;
  let horas = 0;
  for (const item of matriz.itens) {
    if (selecionadosSet.has(item.id)) {
      quantidade += 1;
      horas += item.cargaHoraria;
    }
  }
  return { quantidade, horas };
}
