import { gerarMatrizCurricularAutomatica } from '@/domain/matriz-migration';
import { Materia, REGRAS_APROVACAO_PADRAO, SemestraState, Semestre } from '@/domain/types';

export function criarEstadoDemonstracao(): SemestraState {
  const sem20261Id = 'sem_demo_2026_1';
  const sem20262Id = 'sem_demo_2026_2';

  const semestres: Semestre[] = [
    {
      id: sem20261Id,
      nome: '2026.1',
      dataInicio: '2026-03-09',
      dataFim: '2026-07-17',
      ativo: false,
      arquivado: true,
      criadoEm: '2026-03-01T10:00:00.000Z',
    },
    {
      id: sem20262Id,
      nome: '2026.2',
      dataInicio: '2026-08-10',
      dataFim: '2026-12-18',
      ativo: true,
      arquivado: false,
      criadoEm: '2026-08-01T10:00:00.000Z',
    },
  ];

  const materiasBase: Materia[] = [
      {
        id: 'mat_demo_ed2',
        semestreId: sem20262Id,
        nome: 'Estruturas de Dados II',
        icone: 'account_tree',
        cargaHoraria: 60,
        limiteFaltasPercentual: 25,
        modoMedia: 'ponderada',
        professor: 'Prof. Ricardo Mendes',
        sala: 'Bloco B, Sala 304',
        linkRapido: 'https://classroom.google.com',
        situacao: 'Em VS',
        encontros: [
          {
            id: 'enc_ed2_1',
            diaSemana: 1,
            horarioInicio: '08:00',
            duracaoHoras: 2,
            local: 'Bloco B, Sala 304',
          },
          {
            id: 'enc_ed2_2',
            diaSemana: 3,
            horarioInicio: '08:00',
            duracaoHoras: 2,
            local: 'Bloco B, Sala 304',
          },
        ],
        avaliacoes: [
          {
            id: 'av_ed2_p1',
            titulo: 'P1',
            data: '2026-10-05',
            peso: 40,
            notaMax: 10,
            nota: 5.4,
          },
          {
            id: 'av_ed2_p2',
            titulo: 'P2',
            data: '2026-12-08',
            peso: 60,
            notaMax: 10,
            nota: null,
          },
        ],
        trabalhos: [],
        faltas: [
          { id: 'falta_ed2_1', data: '2026-09-14', horas: 2, encontroId: 'enc_ed2_1' },
          { id: 'falta_ed2_2', data: '2026-10-21', horas: 2, encontroId: 'enc_ed2_2' },
          { id: 'falta_ed2_3', data: '2026-11-11', horas: 4, encontroId: 'enc_ed2_2' },
        ],
        tarefas: [
          {
            id: 'tar_ed2_1',
            titulo: 'Lista de árvores balanceadas (AVL e Rubro-Negra)',
            data: '2026-12-06',
            concluida: false,
          },
        ],
      },
      {
        id: 'mat_demo_bd',
        semestreId: sem20262Id,
        nome: 'Banco de Dados',
        icone: 'database',
        cargaHoraria: 60,
        limiteFaltasPercentual: 25,
        modoMedia: 'simples',
        professor: 'Profa. Carla Nogueira',
        sala: 'Bloco C, Lab 102',
        situacao: 'Em curso',
        encontros: [
          {
            id: 'enc_bd_1',
            diaSemana: 2,
            horarioInicio: '10:00',
            duracaoHoras: 2,
            local: 'Bloco C, Lab 102',
          },
          {
            id: 'enc_bd_2',
            diaSemana: 4,
            horarioInicio: '10:00',
            duracaoHoras: 2,
            local: 'Bloco C, Lab 102',
          },
        ],
        avaliacoes: [
          { id: 'av_bd_p1', titulo: 'P1', data: '2026-10-08', notaMax: 10, nota: 8.5 },
          { id: 'av_bd_p2', titulo: 'P2', data: '2026-12-10', notaMax: 10, nota: null },
        ],
        trabalhos: [
          {
            id: 'trab_bd_1',
            titulo: 'Modelagem ER & SQL',
            data: '2026-12-04',
            notaMax: 10,
            nota: 9.0,
          },
        ],
        faltas: [{ id: 'falta_bd_1', data: '2026-09-22', horas: 2, encontroId: 'enc_bd_1' }],
        tarefas: [
          {
            id: 'tar_bd_1',
            titulo: 'Revisar índices B-Tree e normalização',
            data: '2026-12-09',
            concluida: true,
          },
        ],
      },
      {
        id: 'mat_demo_redes',
        semestreId: sem20262Id,
        nome: 'Redes de Computadores',
        icone: 'lan',
        cargaHoraria: 60,
        limiteFaltasPercentual: 25,
        modoMedia: 'simples',
        professor: 'Prof. Marcos Tavares',
        sala: 'Bloco A, Sala 201',
        situacao: 'Em curso',
        encontros: [
          {
            id: 'enc_redes_1',
            diaSemana: 3,
            horarioInicio: '14:00',
            duracaoHoras: 4,
            local: 'Bloco A, Sala 201',
          },
        ],
        avaliacoes: [
          { id: 'av_redes_p1', titulo: 'P1', data: '2026-10-14', notaMax: 10, nota: 7.8 },
        ],
        trabalhos: [],
        faltas: [],
        tarefas: [],
      },
      {
        id: 'mat_demo_calc2',
        semestreId: sem20261Id,
        nome: 'Cálculo II',
        icone: 'functions',
        cargaHoraria: 60,
        limiteFaltasPercentual: 25,
        modoMedia: 'simples',
        situacao: 'Aprovado',
        notaFinal: 8.2,
        encontros: [],
        avaliacoes: [],
        trabalhos: [],
        faltas: [],
        tarefas: [],
      },
      {
        id: 'mat_demo_poo',
        semestreId: sem20261Id,
        nome: 'Programação Orientada a Objetos',
        icone: 'code',
        cargaHoraria: 60,
        limiteFaltasPercentual: 25,
        modoMedia: 'simples',
        situacao: 'Aprovado',
        notaFinal: 8.8,
        encontros: [],
        avaliacoes: [],
        trabalhos: [],
        faltas: [],
        tarefas: [],
      },
  ];

  const { matrizCurricular, materias } = gerarMatrizCurricularAutomatica(
    semestres,
    materiasBase,
    '2026-08-01T10:00:00.000Z',
  );

  return {
    curso: {
      faculdade: 'Universidade Federal Fluminense',
      nome: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      metaHorasComplementares: 200,
      inicioCurso: '2024-03-04',
      previsaoTermino: '2028-12-15',
      limiteFaltasPercentual: 25,
      regrasAprovacao: { ...REGRAS_APROVACAO_PADRAO },
    },
    preferencias: {
      tema: 'system',
      onboardingConcluido: true,
    },
    semestres,
    materias,
    matrizCurricular,
    atividadesComplementares: [],
  };
}
