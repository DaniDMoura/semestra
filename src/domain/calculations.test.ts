import { describe, it, expect } from 'vitest';
import {
  AtividadeComplementar,
  Curso,
  Materia,
  REGRAS_APROVACAO_PADRAO,
  Semestre,
} from './types';
import {
  calcularMediaAtual,
  calcularProgressoComplementares,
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
      horasMaterias: 350,
      horasComplementaresBrutas: 0,
      horasComplementaresContabilizadas: 0,
      horasConcluidas: 350,
      cargaHorariaTotal: 1000,
      horasFaltantes: 650,
      percentualConcluido: 35,
    });
  });

  it('combina horas de Matérias com Atividades Complementares respeitando o teto de metaHorasComplementares e meta zero', () => {
    const materias: Materia[] = [
      criarMateria({ id: 'm1', cargaHoraria: 300, situacao: 'Aprovado' }),
      criarMateria({ id: 'm2', cargaHoraria: 60, situacao: 'Em curso' }),
    ];
    const atividades: AtividadeComplementar[] = [
      {
        id: 'ac_1',
        titulo: 'Monitoria de ED',
        categoria: 'Ensino',
        horas: 60,
        criadoEm: '2026-05-01T10:00:00.000Z',
      },
      {
        id: 'ac_2',
        titulo: 'Curso de TypeScript',
        categoria: 'Curso',
        horas: 80,
        criadoEm: '2026-05-02T10:00:00.000Z',
      },
    ];

    // Abaixo da meta (140h de 200h): soma integralmente (300 + 140 = 440h / 1000h = 44%)
    const cursoComMetaAlta: Curso = { ...cursoBase, metaHorasComplementares: 200 };
    expect(calcularProgressoCurso(cursoComMetaAlta, materias, atividades)).toEqual({
      horasMaterias: 300,
      horasComplementaresBrutas: 140,
      horasComplementaresContabilizadas: 140,
      horasConcluidas: 440,
      cargaHorariaTotal: 1000,
      horasFaltantes: 560,
      percentualConcluido: 44,
    });

    // Acima da meta (140h registradas, meta 100h): aplica teto de 100h (300 + 100 = 400h / 1000h = 40%)
    const cursoComMetaMenor: Curso = { ...cursoBase, metaHorasComplementares: 100 };
    expect(calcularProgressoCurso(cursoComMetaMenor, materias, atividades)).toEqual({
      horasMaterias: 300,
      horasComplementaresBrutas: 140,
      horasComplementaresContabilizadas: 100,
      horasConcluidas: 400,
      cargaHorariaTotal: 1000,
      horasFaltantes: 600,
      percentualConcluido: 40,
    });

    // Meta 0: atividades complementares registradas contribuem 0h para o total do curso
    const cursoMetaZero: Curso = { ...cursoBase, metaHorasComplementares: 0 };
    expect(calcularProgressoCurso(cursoMetaZero, materias, atividades)).toEqual({
      horasMaterias: 300,
      horasComplementaresBrutas: 140,
      horasComplementaresContabilizadas: 0,
      horasConcluidas: 300,
      cargaHorariaTotal: 1000,
      horasFaltantes: 700,
      percentualConcluido: 30,
    });
  });

  it('calcula progresso de Horas Complementares com percentual, horas faltantes, excedente e meta zero', () => {
    const atividades: AtividadeComplementar[] = [
      {
        id: 'ac_1',
        titulo: 'Semana da Computação',
        categoria: 'Evento',
        horas: 40,
        criadoEm: '2026-05-01T10:00:00.000Z',
      },
      {
        id: 'ac_2',
        titulo: 'Projeto de Extensão',
        categoria: 'Extensão',
        horas: 80,
        criadoEm: '2026-05-02T10:00:00.000Z',
      },
    ];

    expect(
      calcularProgressoComplementares({ ...cursoBase, metaHorasComplementares: 200 }, atividades),
    ).toEqual({
      horasRegistradas: 120,
      metaHoras: 200,
      horasContabilizadas: 120,
      horasFaltantes: 80,
      horasExcedentes: 0,
      percentualConcluido: 60,
      metaAtingida: false,
    });

    expect(
      calcularProgressoComplementares({ ...cursoBase, metaHorasComplementares: 100 }, atividades),
    ).toEqual({
      horasRegistradas: 120,
      metaHoras: 100,
      horasContabilizadas: 100,
      horasFaltantes: 0,
      horasExcedentes: 20,
      percentualConcluido: 100,
      metaAtingida: true,
    });

    expect(
      calcularProgressoComplementares({ ...cursoBase, metaHorasComplementares: 0 }, atividades),
    ).toEqual({
      horasRegistradas: 120,
      metaHoras: 0,
      horasContabilizadas: 0,
      horasFaltantes: 0,
      horasExcedentes: 0,
      percentualConcluido: 0,
      metaAtingida: false,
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
