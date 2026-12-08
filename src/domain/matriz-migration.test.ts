import { describe, it, expect } from 'vitest';
import { Materia, Semestre } from './types';
import { gerarMatrizCurricularAutomatica } from './matriz-migration';

function criarSemestre(overrides: Partial<Semestre> & { id: string; nome: string }): Semestre {
  return {
    dataInicio: '2026-03-01',
    dataFim: '2026-07-15',
    ativo: false,
    arquivado: false,
    criadoEm: '2026-03-01T00:00:00.000Z',
    ...overrides,
  };
}

function criarMateria(
  overrides: Partial<Materia> & { id: string; semestreId: string; nome: string },
): Materia {
  return {
    icone: 'code',
    cargaHoraria: 60,
    limiteFaltasPercentual: 25,
    modoMedia: 'simples',
    situacao: 'Em curso',
    encontros: [],
    avaliacoes: [],
    trabalhos: [],
    faltas: [],
    tarefas: [],
    ...overrides,
  };
}

describe('gerarMatrizCurricularAutomatica', () => {
  it('retorna matrizCurricular null quando não há matérias cadastradas', () => {
    const semestres = [criarSemestre({ id: 'sem_1', nome: '2026.1', ativo: true })];

    const resultado = gerarMatrizCurricularAutomatica(semestres, []);

    expect(resultado.matrizCurricular).toBeNull();
    expect(resultado.materias).toEqual([]);
  });

  it('gera Matriz Curricular em ordem cronológica dos Semestres e vincula cada Matéria ao seu Item da Matriz', () => {
    // Semestres propositalmente fora de ordem cronológica no array
    const semestres = [
      criarSemestre({
        id: 'sem_2',
        nome: '2026.2',
        dataInicio: '2026-08-10',
        dataFim: '2026-12-18',
        ativo: true,
      }),
      criarSemestre({
        id: 'sem_1',
        nome: '2026.1',
        dataInicio: '2026-03-09',
        dataFim: '2026-07-17',
        arquivado: true,
      }),
      criarSemestre({
        id: 'sem_vazio',
        nome: '2027.1',
        dataInicio: '2027-03-01',
        dataFim: '2027-07-15',
      }),
    ];

    const materias = [
      criarMateria({
        id: 'mat_ed2',
        semestreId: 'sem_2',
        nome: 'Estruturas de Dados II',
        cargaHoraria: 60,
      }),
      criarMateria({
        id: 'mat_calc1',
        semestreId: 'sem_1',
        nome: 'Cálculo I',
        cargaHoraria: 80,
        situacao: 'Aprovado',
        notaFinal: 8.5,
      }),
      criarMateria({
        id: 'mat_poo',
        semestreId: 'sem_1',
        nome: 'Programação Orientada a Objetos',
        cargaHoraria: 60,
        situacao: 'Aprovado',
        notaFinal: 9.0,
      }),
    ];

    const { matrizCurricular, materias: materiasVinculadas } = gerarMatrizCurricularAutomatica(
      semestres,
      materias,
    );

    expect(matrizCurricular).not.toBeNull();
    expect(matrizCurricular!.origem).toBe('auto');
    expect(matrizCurricular!.periodos).toEqual([{ numero: 1 }, { numero: 2 }]);
    expect(matrizCurricular!.itens).toHaveLength(3);

    const itemCalc1 = matrizCurricular!.itens.find((i) => i.nome === 'Cálculo I');
    const itemPoo = matrizCurricular!.itens.find(
      (i) => i.nome === 'Programação Orientada a Objetos',
    );
    const itemEd2 = matrizCurricular!.itens.find((i) => i.nome === 'Estruturas de Dados II');

    expect(itemCalc1).toMatchObject({
      nome: 'Cálculo I',
      cargaHoraria: 80,
      periodo: 1,
      optativa: false,
      preRequisitos: [],
      planejada: false,
    });
    expect(itemPoo).toMatchObject({
      nome: 'Programação Orientada a Objetos',
      cargaHoraria: 60,
      periodo: 1,
      optativa: false,
      preRequisitos: [],
      planejada: false,
    });
    expect(itemEd2).toMatchObject({
      nome: 'Estruturas de Dados II',
      cargaHoraria: 60,
      periodo: 2,
      optativa: false,
      preRequisitos: [],
      planejada: false,
    });

    expect(materiasVinculadas.find((m) => m.id === 'mat_calc1')?.itemMatrizId).toBe(itemCalc1!.id);
    expect(materiasVinculadas.find((m) => m.id === 'mat_poo')?.itemMatrizId).toBe(itemPoo!.id);
    expect(materiasVinculadas.find((m) => m.id === 'mat_ed2')?.itemMatrizId).toBe(itemEd2!.id);
  });

  it('vincula reprovações e novas matrículas da mesma matéria ao mesmo Item da Matriz do período mais antigo', () => {
    const semestres = [
      criarSemestre({
        id: 'sem_1',
        nome: '2026.1',
        dataInicio: '2026-03-09',
        dataFim: '2026-07-17',
        arquivado: true,
      }),
      criarSemestre({
        id: 'sem_2',
        nome: '2026.2',
        dataInicio: '2026-08-10',
        dataFim: '2026-12-18',
        ativo: true,
      }),
    ];

    const materias = [
      criarMateria({
        id: 'mat_1',
        semestreId: 'sem_1',
        nome: 'Cálculo I',
        cargaHoraria: 60,
        situacao: 'Reprovado por nota',
        notaFinal: 3.5,
      }),
      criarMateria({
        id: 'mat_2',
        semestreId: 'sem_2',
        nome: '  calculo i ',
        cargaHoraria: 60,
        situacao: 'Em curso',
      }),
    ];

    const { matrizCurricular, materias: materiasVinculadas } = gerarMatrizCurricularAutomatica(
      semestres,
      materias,
    );

    expect(matrizCurricular!.periodos).toEqual([{ numero: 1 }]);
    expect(matrizCurricular!.itens).toHaveLength(1);
    expect(matrizCurricular!.itens[0]).toMatchObject({
      nome: 'Cálculo I',
      periodo: 1,
      optativa: false,
    });
    expect(materiasVinculadas[0].itemMatrizId).toBe(matrizCurricular!.itens[0].id);
    expect(materiasVinculadas[1].itemMatrizId).toBe(matrizCurricular!.itens[0].id);
  });

  it('coloca matérias sem semestre correspondente em Optativas sem perder o vínculo', () => {
    const semestres = [
      criarSemestre({
        id: 'sem_1',
        nome: '2026.1',
        dataInicio: '2026-03-09',
        dataFim: '2026-07-17',
      }),
    ];
    const materias = [
      criarMateria({ id: 'mat_1', semestreId: 'sem_1', nome: 'Algoritmos', cargaHoraria: 60 }),
      criarMateria({
        id: 'mat_orfa',
        semestreId: 'sem_inexistente',
        nome: 'Tópicos Especiais',
        cargaHoraria: 40,
      }),
    ];

    const { matrizCurricular, materias: materiasVinculadas } = gerarMatrizCurricularAutomatica(
      semestres,
      materias,
    );

    expect(matrizCurricular!.periodos).toEqual([{ numero: 1 }]);
    const itemOrfa = matrizCurricular!.itens.find((i) => i.nome === 'Tópicos Especiais');
    expect(itemOrfa).toMatchObject({
      periodo: null,
      optativa: true,
      cargaHoraria: 40,
      preRequisitos: [],
      planejada: false,
    });
    expect(materiasVinculadas.find((m) => m.id === 'mat_orfa')?.itemMatrizId).toBe(itemOrfa!.id);
  });
});
