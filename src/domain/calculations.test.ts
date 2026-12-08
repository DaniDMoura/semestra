import { describe, it, expect } from 'vitest';
import { Curso, Materia, REGRAS_APROVACAO_PADRAO, Semestre } from './types';
import {
  calcularMediaAtual,
  calcularProgressoCurso,
  calcularProgressoSemestre,
  calcularResumoFaltas,
  obterAulasDeHoje,
} from './calculations';

const cursoBase: Curso = {
  faculdade: 'Universidade Federal Fluminense',
  nome: 'Engenharia de Software',
  cargaHorariaTotal: 1000,
  metaHorasComplementares: 0,
  limiteFaltasPercentual: 25,
  regrasAprovacao: { ...REGRAS_APROVACAO_PADRAO },
};

function criarMateria(overrides: Partial<Materia>): Materia {
  return {
    id: 'mat_1',
    semestreId: 'sem_1',
    nome: 'Matéria Teste',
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

describe('Cálculos de domínio — Progresso do Curso, Semestre e Aulas de Hoje', () => {
  it('calcula Progresso do Curso somando apenas Aprovado, Aprovado via VS e Dispensado', () => {
    const materias: Materia[] = [
      criarMateria({ id: 'm1', cargaHoraria: 200, situacao: 'Aprovado' }),
      criarMateria({ id: 'm2', cargaHoraria: 100, situacao: 'Aprovado via VS' }),
      criarMateria({ id: 'm3', cargaHoraria: 50, situacao: 'Dispensado' }),
      criarMateria({ id: 'm4', cargaHoraria: 60, situacao: 'Em curso' }),
      criarMateria({ id: 'm5', cargaHoraria: 60, situacao: 'Em VS' }),
      criarMateria({ id: 'm6', cargaHoraria: 60, situacao: 'Reprovado por nota' }),
      criarMateria({ id: 'm7', cargaHoraria: 60, situacao: 'Reprovado por falta' }),
      criarMateria({ id: 'm8', cargaHoraria: 60, situacao: 'Trancado' }),
    ];

    const progresso = calcularProgressoCurso(cursoBase, materias);

    expect(progresso).toEqual({
      horasConcluidas: 350,
      cargaHorariaTotal: 1000,
      horasFaltantes: 650,
      percentualConcluido: 35,
    });
  });

  it('calcula percentual decorrido entre início e fim do Semestre ativo com limites 0% e 100%', () => {
    const semestre: Semestre = {
      id: 'sem_2026_2',
      nome: '2026.2',
      dataInicio: '2026-08-01',
      dataFim: '2026-08-21',
      ativo: true,
      arquivado: false,
      criadoEm: '2026-08-01T00:00:00.000Z',
    };

    expect(calcularProgressoSemestre(semestre, new Date(2026, 6, 30))).toBe(0);
    expect(calcularProgressoSemestre(semestre, new Date(2026, 7, 1))).toBe(0);
    expect(calcularProgressoSemestre(semestre, new Date(2026, 7, 11))).toBe(50);
    expect(calcularProgressoSemestre(semestre, new Date(2026, 7, 21))).toBe(100);
    expect(calcularProgressoSemestre(semestre, new Date(2026, 8, 5))).toBe(100);
  });

  it('filtra Aulas de Hoje pelo dia da semana do Semestre ativo e ordena por horário', () => {
    const materias: Materia[] = [
      criarMateria({
        id: 'm_redes',
        semestreId: 'sem_ativo',
        nome: 'Redes de Computadores',
        sala: 'Bloco A, Sala 201',
        encontros: [
          { id: 'e1', diaSemana: 3, horarioInicio: '14:00', duracaoHoras: 4, local: 'Lab Redes' },
        ],
      }),
      criarMateria({
        id: 'm_ed2',
        semestreId: 'sem_ativo',
        nome: 'Estruturas de Dados II',
        sala: 'Bloco B, Sala 304',
        encontros: [
          { id: 'e2', diaSemana: 3, horarioInicio: '08:00', duracaoHoras: 2 },
          { id: 'e3', diaSemana: 3, horarioInicio: '16:00', duracaoHoras: 2, local: 'Lab 101' },
          { id: 'e4', diaSemana: 1, horarioInicio: '08:00', duracaoHoras: 2 },
        ],
      }),
      criarMateria({
        id: 'm_antiga',
        semestreId: 'sem_arquivado',
        nome: 'Cálculo II',
        encontros: [{ id: 'e5', diaSemana: 3, horarioInicio: '07:00', duracaoHoras: 2 }],
      }),
    ];

    // 2026-12-02 é Quarta-feira (diaSemana = 3)
    const quarta = new Date(2026, 11, 2, 9, 0);
    const aulasQuarta = obterAulasDeHoje(materias, 'sem_ativo', quarta);

    expect(aulasQuarta.map((a) => `${a.encontro.horarioInicio} ${a.materia.nome}`)).toEqual([
      '08:00 Estruturas de Dados II',
      '14:00 Redes de Computadores',
      '16:00 Estruturas de Dados II',
    ]);
    expect(aulasQuarta[0].localExibicao).toBe('Bloco B, Sala 304');
    expect(aulasQuarta[1].localExibicao).toBe('Lab Redes');

    // 2026-12-06 é Domingo (sem aulas)
    const domingo = new Date(2026, 11, 6, 9, 0);
    expect(obterAulasDeHoje(materias, 'sem_ativo', domingo)).toEqual([]);
  });

  it('calcula resumo de faltas em horas/encontros e média atual simples ou ponderada', () => {
    const materiaPonderada = criarMateria({
      cargaHoraria: 60,
      limiteFaltasPercentual: 25, // limite 15h
      modoMedia: 'ponderada',
      encontros: [{ id: 'e1', diaSemana: 1, horarioInicio: '08:00', duracaoHoras: 2 }],
      faltas: [
        { id: 'f1', data: '2026-09-14', horas: 2 },
        { id: 'f2', data: '2026-10-12', horas: 4 },
      ],
      avaliacoes: [
        { id: 'p1', titulo: 'P1', peso: 40, notaMax: 10, nota: 5.0 },
        { id: 'p2', titulo: 'P2', peso: 60, notaMax: 10, nota: 8.0 },
      ],
    });

    const faltas = calcularResumoFaltas(materiaPonderada);
    expect(faltas).toEqual({
      limiteHoras: 15,
      horasFaltadas: 6,
      horasRestantes: 9,
      encontrosRestantes: 4,
      percentualConsumido: 40,
      estourado: false,
    });
    expect(calcularMediaAtual(materiaPonderada)).toBeCloseTo(6.8, 2);

    const materiaSemNotas = criarMateria({});
    expect(calcularMediaAtual(materiaSemNotas)).toBeNull();
  });
});
