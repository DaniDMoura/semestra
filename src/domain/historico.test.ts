import { describe, it, expect } from 'vitest';
import {
  calcularImpactoFechamentoSemestre,
  calcularIntegralizacaoCurso,
  calcularResumoHistorico,
  prepararItensFechamentoSemestre,
  sugerirProximoSemestre,
} from './historico';
import { Curso, Materia, MatrizCurricular, REGRAS_APROVACAO_PADRAO, Semestre } from './types';

function criarCurso(cargaHorariaTotal = 1000): Curso {
  return {
    faculdade: 'UFF',
    nome: 'Engenharia de Software',
    cargaHorariaTotal,
    metaHorasComplementares: 0,
    limiteFaltasPercentual: 25,
    regrasAprovacao: { ...REGRAS_APROVACAO_PADRAO },
  };
}

function criarSemestre(overrides: Partial<Semestre> & { id: string; nome: string }): Semestre {
  return {
    dataInicio: '2025-03-01',
    dataFim: '2025-07-15',
    ativo: false,
    arquivado: true,
    criadoEm: '2025-03-01T00:00:00.000Z',
    ...overrides,
  };
}

function criarMateria(
  overrides: Partial<Materia> & { id: string; semestreId: string; nome: string },
): Materia {
  return {
    icone: 'menu_book',
    cargaHoraria: 60,
    limiteFaltasPercentual: 25,
    modoMedia: 'simples',
    situacao: 'Aprovado',
    notaFinal: 8.0,
    encontros: [],
    avaliacoes: [],
    trabalhos: [],
    faltas: [],
    tarefas: [],
    ...overrides,
  };
}

describe('historico — CR acumulado, evolução semestre a semestre e impacto de fechamento', () => {
  it('calcula CR geral acumulado, CR individual por semestre, variação vs anterior e horas concluídas para todas as Situações da Matéria', () => {
    const curso = criarCurso(1000);
    const sem1 = criarSemestre({
      id: 'sem_2025_1',
      nome: '2025.1',
      dataInicio: '2025-03-03',
      dataFim: '2025-07-15',
    });
    const sem2 = criarSemestre({
      id: 'sem_2025_2',
      nome: '2025.2',
      dataInicio: '2025-08-04',
      dataFim: '2025-12-18',
    });
    const semAtivo = criarSemestre({
      id: 'sem_2026_1',
      nome: '2026.1',
      dataInicio: '2026-03-02',
      dataFim: '2026-07-15',
      ativo: true,
      arquivado: false,
    });

    // 2025.1:
    // - Aprovado 8.0 (60h) -> entra CR, soma horas
    // - Reprovado por nota 3.0 (60h) -> entra CR, NÃO soma horas
    // - Dispensado null (60h) -> NÃO entra CR, soma horas
    // - Trancado null (60h) -> NÃO entra CR, NÃO soma horas
    // CR 2025.1 = (8.0 + 3.0) / 2 = 5.50
    // Acumulado após 2025.1 = 5.50
    // Horas concluídas 2025.1 = 120h (2 matérias concluídas)
    //
    // 2025.2:
    // - Aprovado via VS 6.0 (80h) -> entra CR, soma horas
    // - Reprovado por falta 5.0 (60h) -> entra CR (tem nota), NÃO soma horas
    // - Aprovado 9.0 (40h) -> entra CR, soma horas
    // CR 2025.2 = (6.0 + 5.0 + 9.0) / 3 = 6.6666...
    // Acumulado após 2025.2 = (8.0 + 3.0 + 6.0 + 5.0 + 9.0) / 5 = 31.0 / 5 = 6.20
    // Variação vs 2025.1 = 6.20 - 5.50 = +0.70
    // Horas concluídas totais = 60 + 60 + 80 + 40 = 240h (4 matérias concluídas)
    //
    // 2026.1 (ativo):
    // - Em curso (não deve entrar no CR geral nem nas horas concluídas)
    const materias: Materia[] = [
      criarMateria({
        id: 'm1',
        semestreId: sem1.id,
        nome: 'Cálculo I',
        cargaHoraria: 60,
        situacao: 'Aprovado',
        notaFinal: 8.0,
      }),
      criarMateria({
        id: 'm2',
        semestreId: sem1.id,
        nome: 'Álgebra Linear',
        cargaHoraria: 60,
        situacao: 'Reprovado por nota',
        notaFinal: 3.0,
      }),
      criarMateria({
        id: 'm3',
        semestreId: sem1.id,
        nome: 'Inglês Instrumental',
        cargaHoraria: 60,
        situacao: 'Dispensado',
        notaFinal: null,
      }),
      criarMateria({
        id: 'm4',
        semestreId: sem1.id,
        nome: 'Física I',
        cargaHoraria: 60,
        situacao: 'Trancado',
        notaFinal: null,
      }),
      criarMateria({
        id: 'm5',
        semestreId: sem2.id,
        nome: 'Estruturas de Dados I',
        cargaHoraria: 80,
        situacao: 'Aprovado via VS',
        notaFinal: 6.0,
      }),
      criarMateria({
        id: 'm6',
        semestreId: sem2.id,
        nome: 'Arquitetura',
        cargaHoraria: 60,
        situacao: 'Reprovado por falta',
        notaFinal: 5.0,
      }),
      criarMateria({
        id: 'm7',
        semestreId: sem2.id,
        nome: 'Engenharia de Requisitos',
        cargaHoraria: 40,
        situacao: 'Aprovado',
        notaFinal: 9.0,
      }),
      criarMateria({
        id: 'm8',
        semestreId: semAtivo.id,
        nome: 'Sistemas Operacionais',
        cargaHoraria: 60,
        situacao: 'Em curso',
        notaFinal: null,
        avaliacoes: [{ id: 'av1', titulo: 'P1', notaMax: 10, nota: 9.5 }],
      }),
    ];

    const resumo = calcularResumoHistorico(curso, [sem2, semAtivo, sem1], materias);

    expect(resumo.crGeral).toBeCloseTo(6.2, 4);
    expect(resumo.variacaoCrAnterior).toBeCloseTo(0.7, 4);
    expect(resumo.semestreAnteriorNome).toBe('2025.1');
    expect(resumo.totalMateriasConcluidas).toBe(4);
    expect(resumo.progressoCurso.horasConcluidas).toBe(240);
    expect(resumo.progressoCurso.percentualConcluido).toBe(24);

    // Evolução em ordem cronológica (2025.1 -> 2025.2)
    expect(resumo.evolucaoCr).toHaveLength(2);
    expect(resumo.evolucaoCr[0]).toMatchObject({
      semestreId: 'sem_2025_1',
      semestreNome: '2025.1',
    });
    expect(resumo.evolucaoCr[0].crSemestre).toBeCloseTo(5.5, 4);
    expect(resumo.evolucaoCr[0].crAcumulado).toBeCloseTo(5.5, 4);

    expect(resumo.evolucaoCr[1]).toMatchObject({
      semestreId: 'sem_2025_2',
      semestreNome: '2025.2',
    });
    expect(resumo.evolucaoCr[1].crSemestre).toBeCloseTo(20 / 3, 4);
    expect(resumo.evolucaoCr[1].crAcumulado).toBeCloseTo(6.2, 4);

    // Semestres arquivados ordenados do mais recente para o mais antigo para o acordeão
    expect(resumo.semestresArquivados.map((s) => s.semestre.nome)).toEqual(['2025.2', '2025.1']);
    expect(resumo.semestresArquivados[0].horasConcluidas).toBe(120);
    expect(resumo.semestresArquivados[1].horasConcluidas).toBe(120);
  });

  it('calcula impacto do fechamento de semestre no CR geral e no percentual de conclusão do Curso', () => {
    const curso = criarCurso(1000);
    const sem1 = criarSemestre({ id: 'sem_1', nome: '2025.2' });
    const semAtivo = criarSemestre({
      id: 'sem_2',
      nome: '2026.1',
      ativo: true,
      arquivado: false,
    });

    const materias: Materia[] = [
      criarMateria({
        id: 'm_hist_1',
        semestreId: sem1.id,
        nome: 'Cálculo I',
        cargaHoraria: 100,
        situacao: 'Aprovado',
        notaFinal: 7.0,
      }),
      criarMateria({
        id: 'm_ativa_1',
        semestreId: semAtivo.id,
        nome: 'BD',
        cargaHoraria: 60,
        situacao: 'Em curso',
        notaFinal: null,
      }),
      criarMateria({
        id: 'm_ativa_2',
        semestreId: semAtivo.id,
        nome: 'Redes',
        cargaHoraria: 60,
        situacao: 'Em VS',
        notaFinal: null,
      }),
      criarMateria({
        id: 'm_ativa_3',
        semestreId: semAtivo.id,
        nome: 'Optativa',
        cargaHoraria: 40,
        situacao: 'Em curso',
        notaFinal: null,
      }),
    ];

    // Confirmando:
    // - BD: Aprovado com 9.0 (+60h)
    // - Redes: Aprovado via VS com 6.0 (+60h)
    // - Optativa: Trancado (0h, fora do CR)
    // CR antes = 7.0; CR depois = (7.0 + 9.0 + 6.0) / 3 = 7.3333... (+0.3333)
    // Horas antes = 100h (10%); Horas depois = 220h (22%, +120h)
    const impacto = calcularImpactoFechamentoSemestre(curso, materias, semAtivo.id, [
      { materiaId: 'm_ativa_1', situacao: 'Aprovado', notaFinal: 9.0 },
      { materiaId: 'm_ativa_2', situacao: 'Aprovado via VS', notaFinal: 6.0 },
      { materiaId: 'm_ativa_3', situacao: 'Trancado', notaFinal: null },
    ]);

    expect(impacto.crAntes).toBeCloseTo(7.0, 4);
    expect(impacto.crDepois).toBeCloseTo(22 / 3, 4);
    expect(impacto.variacaoCr).toBeCloseTo(1 / 3, 4);
    expect(impacto.horasAntes).toBe(100);
    expect(impacto.horasDepois).toBe(220);
    expect(impacto.horasGanhas).toBe(120);
    expect(impacto.percentualAntes).toBe(10);
    expect(impacto.percentualDepois).toBe(22);
  });

  it('prepara itens padrão para fechamento e sugere nome e datas do próximo semestre', () => {
    const materiasAtivas: Materia[] = [
      criarMateria({
        id: 'm1',
        semestreId: 'sem_2026_2',
        nome: 'Banco de Dados',
        situacao: 'Em curso',
        notaFinal: null,
        avaliacoes: [
          { id: 'a1', titulo: 'P1', notaMax: 10, nota: 8.0 },
          { id: 'a2', titulo: 'P2', notaMax: 10, nota: 9.0 },
        ],
      }),
      criarMateria({
        id: 'm2',
        semestreId: 'sem_2026_2',
        nome: 'ED II',
        situacao: 'Em VS',
        notaFinal: null,
        avaliacoes: [{ id: 'a3', titulo: 'P1', notaMax: 10, nota: 5.0 }],
        vs: { nota: 7.0 },
      }),
      criarMateria({
        id: 'm3',
        semestreId: 'sem_2026_2',
        nome: 'Física',
        situacao: 'Reprovado por falta',
        notaFinal: null,
        avaliacoes: [{ id: 'a4', titulo: 'P1', notaMax: 10, nota: 6.5 }],
      }),
    ];

    const itens = prepararItensFechamentoSemestre(materiasAtivas, REGRAS_APROVACAO_PADRAO);
    expect(itens[0]).toEqual({ materiaId: 'm1', situacao: 'Aprovado', notaFinal: 8.5 });
    expect(itens[1]).toEqual({ materiaId: 'm2', situacao: 'Aprovado via VS', notaFinal: 6.0 });
    expect(itens[2]).toEqual({
      materiaId: 'm3',
      situacao: 'Reprovado por falta',
      notaFinal: 6.5,
    });

    const prox1 = sugerirProximoSemestre(
      criarSemestre({ id: 's1', nome: '2026.2', ativo: true, arquivado: false }),
    );
    expect(prox1).toEqual({
      nome: '2027.1',
      dataInicio: '2027-03-01',
      dataFim: '2027-07-15',
    });

    const prox2 = sugerirProximoSemestre(
      criarSemestre({ id: 's2', nome: '2027.1', ativo: true, arquivado: false }),
    );
    expect(prox2).toEqual({
      nome: '2027.2',
      dataInicio: '2027-08-01',
      dataFim: '2027-12-18',
    });
  });

  it('inclui atividades complementares (limitadas à meta) no progresso de calcularResumoHistorico e calcularImpactoFechamentoSemestre', () => {
    const cursoComMeta: Curso = {
      faculdade: 'UFF',
      nome: 'Engenharia de Software',
      cargaHorariaTotal: 1000,
      metaHorasComplementares: 100,
      limiteFaltasPercentual: 25,
      regrasAprovacao: REGRAS_APROVACAO_PADRAO,
    };
    const sem1 = criarSemestre({
      id: 'sem_1',
      nome: '2025.2',
      dataInicio: '2025-08-01',
      dataFim: '2025-12-15',
      ativo: false,
      arquivado: true,
    });
    const semAtivo = criarSemestre({
      id: 'sem_2',
      nome: '2026.1',
      dataInicio: '2026-03-01',
      dataFim: '2026-07-15',
      ativo: true,
      arquivado: false,
    });
    const materias: Materia[] = [
      criarMateria({
        id: 'm1',
        semestreId: sem1.id,
        nome: 'Cálculo I',
        cargaHoraria: 100,
        situacao: 'Aprovado',
        notaFinal: 8.0,
      }),
      criarMateria({
        id: 'm2',
        semestreId: semAtivo.id,
        nome: 'Banco de Dados',
        cargaHoraria: 60,
        situacao: 'Em curso',
        notaFinal: null,
      }),
    ];
    const atividades = [
      {
        id: 'ac_1',
        titulo: 'Iniciação Científica',
        categoria: 'Pesquisa' as const,
        horas: 80,
        criadoEm: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'ac_2',
        titulo: 'Semana Acadêmica',
        categoria: 'Evento' as const,
        horas: 50,
        criadoEm: '2026-02-01T00:00:00.000Z',
      },
    ];

    // 100h de matérias + min(130h, 100h meta) = 200h (20%)
    const resumo = calcularResumoHistorico(
      cursoComMeta,
      [sem1, semAtivo],
      materias,
      undefined,
      atividades,
    );
    expect(resumo.progressoCurso.horasConcluidas).toBe(200);
    expect(resumo.progressoCurso.horasComplementaresContabilizadas).toBe(100);
    expect(resumo.progressoCurso.percentualConcluido).toBe(20);

    // Fechamento: antes 200h (20%), depois 260h (26%), ganho +60h
    const impacto = calcularImpactoFechamentoSemestre(
      cursoComMeta,
      materias,
      semAtivo.id,
      [{ materiaId: 'm2', situacao: 'Aprovado', notaFinal: 9.0 }],
      undefined,
      atividades,
    );
    expect(impacto.horasAntes).toBe(200);
    expect(impacto.horasDepois).toBe(260);
    expect(impacto.horasGanhas).toBe(60);
    expect(impacto.percentualAntes).toBe(20);
    expect(impacto.percentualDepois).toBe(26);
  });

  it('deriva quebra de integralização (obrigatórias, optativas e complementares) quando há Matriz Curricular e evita linhas 0h / 0h', () => {
    const curso: Curso = {
      faculdade: 'UFF',
      nome: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      metaHorasComplementares: 200,
      limiteFaltasPercentual: 25,
      regrasAprovacao: { ...REGRAS_APROVACAO_PADRAO },
    };

    const matriz: MatrizCurricular = {
      origem: 'importada',
      periodos: [{ numero: 1 }, { numero: 2 }],
      itens: [
        {
          id: 'item_obg_1',
          nome: 'Cálculo I',
          cargaHoraria: 1200,
          periodo: 1,
          optativa: false,
          preRequisitos: [],
          planejada: false,
        },
        {
          id: 'item_obg_2',
          nome: 'Engenharia de Software',
          cargaHoraria: 1200,
          periodo: 2,
          optativa: false,
          preRequisitos: [],
          planejada: false,
        },
        {
          id: 'item_opt_1',
          nome: 'Tópicos em IA',
          cargaHoraria: 60,
          periodo: null,
          optativa: true,
          preRequisitos: [],
          planejada: false,
        },
      ],
      atualizadaEm: '2026-01-01T00:00:00.000Z',
    };

    const materias: Materia[] = [
      criarMateria({
        id: 'm1',
        semestreId: 'sem_1',
        itemMatrizId: 'item_obg_1',
        nome: 'Cálculo I',
        cargaHoraria: 1200,
        situacao: 'Aprovado',
      }),
      criarMateria({
        id: 'm2',
        semestreId: 'sem_1',
        itemMatrizId: 'item_opt_1',
        nome: 'Tópicos em IA',
        cargaHoraria: 60,
        situacao: 'Aprovado',
      }),
      criarMateria({
        id: 'm3',
        semestreId: 'sem_1',
        itemMatrizId: 'item_obg_2',
        nome: 'Engenharia de Software',
        cargaHoraria: 60,
        situacao: 'Reprovado por nota',
      }),
    ];

    const atividades = [
      {
        id: 'ac_1',
        titulo: 'Monitoria',
        categoria: 'Ensino' as const,
        horas: 80,
        criadoEm: '2026-01-01T00:00:00.000Z',
      },
    ];

    const integralizacao = calcularIntegralizacaoCurso(curso, materias, matriz, atividades);

    expect(integralizacao.modo).toBe('detalhada');
    expect(integralizacao.horasConcluidas).toBe(1340);
    expect(integralizacao.cargaHorariaTotal).toBe(3200);
    expect(integralizacao.obrigatorias).toEqual({ concluidas: 1200, meta: 2400 });
    expect(integralizacao.optativas).toEqual({ concluidas: 60, meta: 600 });
    expect(integralizacao.complementares).toEqual({ concluidas: 80, meta: 200 });

    // Sem meta complementar nem optativas restantes: omite linhas 0h / 0h
    const cursoSemComp: Curso = {
      ...curso,
      cargaHorariaTotal: 2400,
      metaHorasComplementares: 0,
    };
    const integralizacaoSemComp = calcularIntegralizacaoCurso(
      cursoSemComp,
      [materias[0]],
      { ...matriz, itens: matriz.itens.filter((i) => !i.optativa) },
      [],
    );
    expect(integralizacaoSemComp.modo).toBe('detalhada');
    expect(integralizacaoSemComp.obrigatorias).toEqual({ concluidas: 1200, meta: 2400 });
    expect(integralizacaoSemComp.optativas).toBeNull();
    expect(integralizacaoSemComp.complementares).toBeNull();
  });

  it('usa fallback consolidado (matérias + complementares) quando não há Matriz Curricular', () => {
    const curso: Curso = {
      faculdade: 'UFF',
      nome: 'Sistemas de Informação',
      cargaHorariaTotal: 3000,
      metaHorasComplementares: 120,
      limiteFaltasPercentual: 25,
      regrasAprovacao: { ...REGRAS_APROVACAO_PADRAO },
    };

    const materias: Materia[] = [
      criarMateria({
        id: 'm1',
        semestreId: 'sem_1',
        nome: 'Algoritmos',
        cargaHoraria: 60,
        situacao: 'Aprovado',
      }),
      criarMateria({
        id: 'm2',
        semestreId: 'sem_1',
        nome: 'Cálculo I',
        cargaHoraria: 60,
        situacao: 'Dispensado',
        notaFinal: null,
      }),
    ];

    const atividades = [
      {
        id: 'ac_1',
        titulo: 'Evento Tech',
        categoria: 'Evento' as const,
        horas: 40,
        criadoEm: '2026-01-01T00:00:00.000Z',
      },
    ];

    const integralizacao = calcularIntegralizacaoCurso(curso, materias, null, atividades);

    expect(integralizacao.modo).toBe('consolidada');
    expect(integralizacao.horasMaterias).toBe(120);
    expect(integralizacao.horasConcluidas).toBe(160);
    expect(integralizacao.cargaHorariaTotal).toBe(3000);
    expect(integralizacao.obrigatorias).toBeNull();
    expect(integralizacao.optativas).toBeNull();
    expect(integralizacao.complementares).toEqual({ concluidas: 40, meta: 120 });

    // Matriz gerada automaticamente (origem: 'auto') também usa fallback consolidado
    const matrizAuto: MatrizCurricular = {
      origem: 'auto',
      periodos: [{ numero: 1 }],
      itens: [
        {
          id: 'auto_1',
          nome: 'Algoritmos',
          cargaHoraria: 60,
          periodo: 1,
          optativa: false,
          preRequisitos: [],
          planejada: false,
        },
      ],
      atualizadaEm: '2026-01-01T00:00:00.000Z',
    };
    const integralizacaoAuto = calcularIntegralizacaoCurso(curso, materias, matrizAuto, atividades);
    expect(integralizacaoAuto.modo).toBe('consolidada');
    expect(integralizacaoAuto.obrigatorias).toBeNull();
    expect(integralizacaoAuto.optativas).toBeNull();
  });

  it('classifica matérias concluídas sem vínculo com a Matriz Curricular em optativas sem inflar obrigatórias', () => {
    const curso: Curso = {
      faculdade: 'UFF',
      nome: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      metaHorasComplementares: 200,
      limiteFaltasPercentual: 25,
      regrasAprovacao: { ...REGRAS_APROVACAO_PADRAO },
    };

    const matriz: MatrizCurricular = {
      origem: 'importada',
      periodos: [{ numero: 1 }],
      itens: [
        {
          id: 'item_obg_1',
          nome: 'Cálculo I',
          cargaHoraria: 2400,
          periodo: 1,
          optativa: false,
          preRequisitos: [],
          planejada: false,
        },
      ],
      atualizadaEm: '2026-01-01T00:00:00.000Z',
    };

    const materias: Materia[] = [
      criarMateria({
        id: 'm_obg',
        semestreId: 'sem_1',
        itemMatrizId: 'item_obg_1',
        nome: 'Cálculo I',
        cargaHoraria: 2400,
        situacao: 'Aprovado',
      }),
      criarMateria({
        id: 'm_sem_vinculo',
        semestreId: 'sem_1',
        nome: 'Disciplina Avulsa',
        cargaHoraria: 60,
        situacao: 'Aprovado',
      }),
      criarMateria({
        id: 'm_vinculo_inexistente',
        semestreId: 'sem_1',
        itemMatrizId: 'item_removido',
        nome: 'Tópicos Especiais',
        cargaHoraria: 40,
        situacao: 'Dispensado',
        notaFinal: null,
      }),
    ];

    const integralizacao = calcularIntegralizacaoCurso(curso, materias, matriz, []);

    expect(integralizacao.modo).toBe('detalhada');
    expect(integralizacao.obrigatorias).toEqual({ concluidas: 2400, meta: 2400 });
    expect(integralizacao.optativas).toEqual({ concluidas: 100, meta: 600 });
    expect(integralizacao.horasConcluidas).toBe(2500);
  });
});
