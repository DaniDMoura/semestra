import { describe, it, expect } from 'vitest';
import { MatrizCurricular } from './types';
import {
  agruparItensMatrizPorPeriodo,
  calcularPeriodoReferenciaSelecionado,
  calcularResumoSelecionados,
  formatarRotuloPeriodosAnteriores,
  obterItensPeriodosAnteriores,
} from './onboarding-matriz';

const MATRIZ_EXEMPLO: MatrizCurricular = {
  origem: 'importada',
  periodos: [{ numero: 4 }, { numero: 1 }, { numero: 3 }, { numero: 2 }],
  itens: [
    {
      id: 'p1_a',
      nome: 'Programação I',
      cargaHoraria: 60,
      periodo: 1,
      optativa: false,
      preRequisitos: [],
      planejada: false,
    },
    {
      id: 'p2_a',
      nome: 'Cálculo II',
      cargaHoraria: 60,
      periodo: 2,
      optativa: false,
      preRequisitos: [],
      planejada: false,
    },
    {
      id: 'p2_b',
      nome: 'Álgebra Linear',
      cargaHoraria: 60,
      periodo: 2,
      optativa: false,
      preRequisitos: [],
      planejada: false,
    },
    {
      id: 'p3_a',
      nome: 'Estruturas de Dados',
      cargaHoraria: 60,
      periodo: 3,
      optativa: false,
      preRequisitos: [],
      planejada: false,
    },
    {
      id: 'p4_a',
      nome: 'Banco de Dados',
      cargaHoraria: 60,
      periodo: 4,
      optativa: false,
      preRequisitos: [],
      planejada: false,
    },
    {
      id: 'p4_b',
      nome: 'Sistemas Operacionais',
      cargaHoraria: 60,
      periodo: 4,
      optativa: false,
      preRequisitos: [],
      planejada: false,
    },
    {
      id: 'opt_1',
      nome: 'Tópicos em IA',
      cargaHoraria: 40,
      periodo: null,
      optativa: true,
      preRequisitos: [],
      planejada: false,
    },
  ],
  atualizadaEm: '2026-01-01T00:00:00.000Z',
};

describe('onboarding-matriz', () => {
  it('agrupa períodos em ordem crescente e separa optativas', () => {
    const { gruposPeriodos, itensOptativas } = agruparItensMatrizPorPeriodo(MATRIZ_EXEMPLO);
    expect(gruposPeriodos.map((g) => g.numero)).toEqual([1, 2, 3, 4]);
    expect(gruposPeriodos[0]?.titulo).toBe('1º período');
    expect(itensOptativas.map((i) => i.id)).toEqual(['opt_1']);
  });

  it('calcula período de referência pela moda, desempatando para o período maior e ignorando optativas', () => {
    // 2 itens do 4º período + 1 dependência do 2º período -> referência = 4
    const comDependencia = new Set(['p4_a', 'p4_b', 'p2_a', 'opt_1']);
    expect(calcularPeriodoReferenciaSelecionado(MATRIZ_EXEMPLO, comDependencia)).toBe(4);

    // Empate (1 do 2º, 1 do 4º) -> desempata para o maior (4)
    const empate = new Set(['p2_a', 'p4_a']);
    expect(calcularPeriodoReferenciaSelecionado(MATRIZ_EXEMPLO, empate)).toBe(4);

    // Apenas optativas -> null
    expect(calcularPeriodoReferenciaSelecionado(MATRIZ_EXEMPLO, new Set(['opt_1']))).toBeNull();
  });

  it('retorna apenas itens não selecionados de períodos anteriores ao período de referência', () => {
    const selecionados = new Set(['p4_a', 'p4_b', 'p2_a']);
    const ref = calcularPeriodoReferenciaSelecionado(MATRIZ_EXEMPLO, selecionados);
    const anteriores = obterItensPeriodosAnteriores(MATRIZ_EXEMPLO, selecionados, ref);

    expect(anteriores.map((i) => i.id)).toEqual(['p1_a', 'p2_b', 'p3_a']);
    expect(formatarRotuloPeriodosAnteriores(ref)).toBe('1º ao 3º período');
    expect(formatarRotuloPeriodosAnteriores(2)).toBe('1º período');
    expect(formatarRotuloPeriodosAnteriores(1)).toBe('');
    expect(calcularResumoSelecionados(MATRIZ_EXEMPLO, selecionados)).toEqual({
      quantidade: 3,
      horas: 180,
    });
  });
});
