import { describe, it, expect } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from './semestra-repository';

describe('SemestraRepository — importação e exportação da Matriz Curricular', () => {
  it('substitui matriz auto-gerada sem perder semestres, notas ou faltas, revinculando por nome normalizado e mantendo não correspondidas em Optativas', async () => {
    const idb = new IDBFactory();
    const dbName = 'test-matriz-import-relink';
    const repo = createSemestraRepository({ indexedDB: idb, dbName });

    const estadoInicial = await repo.carregarDadosDemonstracao();
    const semestresAntes = estadoInicial.semestres.length;
    const materiasAntes = estadoInicial.materias.length;
    const edAntes = estadoInicial.materias.find((m) => m.nome === 'Estruturas de Dados II')!;
    const faltasAntes = edAntes.faltas.length;
    const avaliacoesAntes = edAntes.avaliacoes.length;

    const jsonImportado = JSON.stringify({
      curso: 'Engenharia de Software',
      cargaHorariaTotal: 3400,
      metaHorasComplementares: 220,
      periodos: [
        {
          numero: 1,
          materias: [
            { nome: 'Algoritmos e Programação', ch: 60, prereq: [] },
            { nome: 'Cálculo I', ch: 60, prereq: [] },
          ],
        },
        {
          numero: 2,
          materias: [
            { nome: 'estruturas de dados ii', ch: 60, prereq: ['Algoritmos e Programação'] },
            { nome: 'BANCO DE DADOS', ch: 60, prereq: ['Algoritmos e Programação'] },
          ],
        },
      ],
      optativas: [{ nome: 'Computação em Nuvem', ch: 60, prereq: [] }],
    });

    const resultado = await repo.importarMatrizCurricular(jsonImportado);

    expect(resultado.state.matrizCurricular?.origem).toBe('importada');
    expect(resultado.state.semestres).toHaveLength(semestresAntes);
    expect(resultado.state.materias).toHaveLength(materiasAntes);
    expect(resultado.materiasVinculadas).toBeGreaterThanOrEqual(2);
    expect(resultado.optativasPreservadas).toBeGreaterThanOrEqual(1);

    // Verifica persistência ao reabrir o repositório
    const repoReaberto = createSemestraRepository({ indexedDB: idb, dbName });
    const persistido = await repoReaberto.carregarEstado();

    expect(persistido.curso?.cargaHorariaTotal).toBe(3400);
    expect(persistido.curso?.metaHorasComplementares).toBe(220);
    expect(persistido.matrizCurricular?.origem).toBe('importada');

    const edDepois = persistido.materias.find((m) => m.id === edAntes.id)!;
    const itemEd = persistido.matrizCurricular!.itens.find(
      (i) => i.nome === 'estruturas de dados ii',
    )!;
    expect(edDepois.itemMatrizId).toBe(itemEd.id);
    expect(edDepois.faltas).toHaveLength(faltasAntes);
    expect(edDepois.avaliacoes).toHaveLength(avaliacoesAntes);
    expect(edDepois.semestreId).toBe(edAntes.semestreId);

    // Matérias históricas sem correspondência foram preservadas como Optativas
    const optativas = persistido.matrizCurricular!.itens.filter((i) => i.optativa);
    expect(optativas.some((i) => i.nome === 'Computação em Nuvem')).toBe(true);
    expect(optativas.length).toBeGreaterThan(1);
  });

  it('exporta Matriz Curricular limpa sem dados pessoais e reimporta em outro repositório', async () => {
    const idbOrigem = new IDBFactory();
    const repoOrigem = createSemestraRepository({
      indexedDB: idbOrigem,
      dbName: 'test-matriz-export-origem',
    });
    await repoOrigem.carregarDadosDemonstracao();
    await repoOrigem.importarMatrizCurricular(
      JSON.stringify({
        curso: 'Engenharia de Software',
        cargaHorariaTotal: 3200,
        metaHorasComplementares: 180,
        periodos: [
          { numero: 1, materias: [{ nome: 'Programação I', ch: 60, prereq: [] }] },
          {
            numero: 2,
            materias: [{ nome: 'Estruturas de Dados II', ch: 60, prereq: ['Programação I'] }],
          },
        ],
        optativas: [{ nome: 'Segurança da Informação', ch: 60, prereq: ['Programação I'] }],
      }),
    );

    const exportado = await repoOrigem.exportarMatrizCurricular();
    const raw = JSON.stringify(exportado);

    expect(exportado.curso).toBe('Engenharia de Software');
    expect(exportado.cargaHorariaTotal).toBe(3200);
    expect(exportado.metaHorasComplementares).toBe(180);
    expect(raw).not.toContain('avaliacoes');
    expect(raw).not.toContain('faltas');
    expect(raw).not.toContain('semestreId');
    expect(raw).not.toContain('notaFinal');

    // Reimporta em um novo aluno (repositório limpo com onboarding)
    const idbColega = new IDBFactory();
    const repoColega = createSemestraRepository({
      indexedDB: idbColega,
      dbName: 'test-matriz-export-colega',
    });
    await repoColega.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3000,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });

    const importadoColega = await repoColega.importarMatrizCurricular(raw);
    expect(importadoColega.state.matrizCurricular?.periodos).toHaveLength(2);
    expect(importadoColega.state.matrizCurricular?.itens.some((i) => i.nome === 'Segurança da Informação')).toBe(true);
    expect(importadoColega.state.curso?.cargaHorariaTotal).toBe(3200);
    expect(importadoColega.state.curso?.metaHorasComplementares).toBe(180);
  });

  it('falha com mensagem clara ao exportar quando não há Matriz Curricular cadastrada', async () => {
    const idb = new IDBFactory();
    const repo = createSemestraRepository({ indexedDB: idb, dbName: 'test-matriz-export-empty' });
    await repo.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Sistemas de Informação',
      cargaHorariaTotal: 3000,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });

    await expect(repo.exportarMatrizCurricular()).rejects.toThrow(/Matriz Curricular/i);
  });

  it('cria Curso com padrões seguros quando ausente e aplica nome, cargaHorariaTotal e metaHorasComplementares do JSON', async () => {
    const idb = new IDBFactory();
    const dbName = 'test-matriz-import-create-curso';
    const repo = createSemestraRepository({ indexedDB: idb, dbName });

    const estadoAntes = await repo.carregarEstado();
    expect(estadoAntes.curso).toBeNull();

    const resultado = await repo.importarMatrizCurricular(
      JSON.stringify({
        curso: 'Sistemas de Informação',
        cargaHorariaTotal: 3000,
        metaHorasComplementares: 160,
        periodos: [
          { numero: 1, materias: [{ nome: 'Introdução à Computação', ch: 60, prereq: [] }] },
        ],
      }),
    );

    expect(resultado.state.curso).toMatchObject({
      faculdade: '',
      nome: 'Sistemas de Informação',
      cargaHorariaTotal: 3000,
      metaHorasComplementares: 160,
      limiteFaltasPercentual: 25,
      regrasAprovacao: {
        mediaDireta: 6,
        faixaVsMin: 4,
        notaMinimaVs: 6,
      },
    });
  });

  it('atualiza nome do Curso quando fornecido no JSON e preserva Curso existente ao importar JSON mínimo apenas com periodos', async () => {
    const idb = new IDBFactory();
    const dbName = 'test-matriz-import-update-and-minimal';
    const repo = createSemestraRepository({ indexedDB: idb, dbName });

    await repo.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Curso Antigo',
      cargaHorariaTotal: 3000,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });

    const atualizado = await repo.importarMatrizCurricular(
      JSON.stringify({
        curso: 'Engenharia de Computação',
        cargaHorariaTotal: 3600,
        metaHorasComplementares: 240,
        periodos: [
          { numero: 1, materias: [{ nome: 'Circuitos Digitais', ch: 60 }] },
        ],
      }),
    );

    expect(atualizado.state.curso).toMatchObject({
      faculdade: 'UFF',
      nome: 'Engenharia de Computação',
      cargaHorariaTotal: 3600,
      metaHorasComplementares: 240,
    });

    // Reimportação com JSON mínimo apenas com periodos preserva os metadados atuais do Curso
    const minimo = await repo.importarMatrizCurricular(
      JSON.stringify({
        periodos: [
          { numero: 1, materias: [{ nome: 'Cálculo I', ch: 60 }] },
        ],
      }),
    );

    expect(minimo.state.curso).toMatchObject({
      faculdade: 'UFF',
      nome: 'Engenharia de Computação',
      cargaHorariaTotal: 3600,
      metaHorasComplementares: 240,
    });
  });
});
