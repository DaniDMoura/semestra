import { describe, it, expect } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from './semestra-repository';

describe('SemestraRepository (IndexedDB local-first)', () => {
  it('retorna estado inicial vazio quando não há dados locais no IndexedDB', async () => {
    const repo = createSemestraRepository({
      indexedDB: new IDBFactory(),
      dbName: 'semestra-test-empty',
    });

    const state = await repo.carregarEstado();

    expect(state.curso).toBeNull();
    expect(state.preferencias).toEqual({
      tema: 'dark',
      onboardingConcluido: false,
    });
    expect(state.semestres).toEqual([]);
    expect(state.materias).toEqual([]);
  });

  it('salva Curso e Semestre ativo ao concluir Onboarding e persiste no IndexedDB', async () => {
    const idb = new IDBFactory();
    const repo = createSemestraRepository({ indexedDB: idb, dbName: 'semestra-test-onboarding' });

    const saved = await repo.salvarOnboarding({
      faculdade: 'Universidade Federal Fluminense',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });

    expect(saved.preferencias.onboardingConcluido).toBe(true);
    expect(saved.curso).toMatchObject({
      faculdade: 'Universidade Federal Fluminense',
      nome: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      limiteFaltasPercentual: 25,
      regrasAprovacao: {
        mediaDireta: 6,
        faixaVsMin: 4,
        notaMinimaVs: 6,
      },
    });
    expect(saved.semestres).toHaveLength(1);
    expect(saved.semestres[0]).toMatchObject({
      nome: '2026.2',
      dataInicio: '2026-08-10',
      dataFim: '2026-12-18',
      ativo: true,
      arquivado: false,
    });

    // Reabre repositório independente no mesmo IndexedDB para confirmar persistência real
    const repoReaberto = createSemestraRepository({
      indexedDB: idb,
      dbName: 'semestra-test-onboarding',
    });
    const reloaded = await repoReaberto.carregarEstado();
    expect(reloaded.curso?.nome).toBe('Engenharia de Software');
    expect(reloaded.semestres[0]?.nome).toBe('2026.2');
    expect(reloaded.preferencias.onboardingConcluido).toBe(true);
  });

  it('salva Onboarding completo com regras personalizadas, Matriz Curricular via IA, matérias matriculadas e períodos anteriores dispensados', async () => {
    const idb = new IDBFactory();
    const dbName = 'semestra-test-onboarding-3step';
    const repo = createSemestraRepository({ indexedDB: idb, dbName });

    const matrizJson = JSON.stringify({
      curso: 'Engenharia de Software',
      cargaHorariaTotal: 3400,
      metaHorasComplementares: 200,
      periodos: [
        {
          numero: 1,
          materias: [
            { nome: 'Programação I', ch: 60, prereq: [] },
            { nome: 'Cálculo I', ch: 60, prereq: [] },
          ],
        },
        {
          numero: 2,
          materias: [
            { nome: 'Estruturas de Dados', ch: 60, prereq: ['Programação I'] },
            { nome: 'Banco de Dados', ch: 60, prereq: ['Programação I'] },
          ],
        },
      ],
    });

    const saved = await repo.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Eng. Software',
      limiteFaltasPercentual: 20,
      regrasAprovacao: {
        mediaDireta: 7,
        faixaVsMin: 5,
        notaMinimaVs: 7,
      },
      semestreNome: '2026.2',
      matrizCurricularJson: matrizJson,
      itensMatrizMatriculadosIds: ['item_imp_3', 'item_imp_4'],
      itensMatrizDispensadosIds: ['item_imp_1', 'item_imp_2'],
    });

    expect(saved.preferencias.onboardingConcluido).toBe(true);
    expect(saved.curso).toMatchObject({
      faculdade: 'UFF',
      nome: 'Engenharia de Software',
      cargaHorariaTotal: 3400,
      metaHorasComplementares: 200,
      limiteFaltasPercentual: 20,
      regrasAprovacao: {
        mediaDireta: 7,
        faixaVsMin: 5,
        notaMinimaVs: 7,
      },
    });
    expect(saved.matrizCurricular?.origem).toBe('importada');
    expect(saved.matrizCurricular?.itens).toHaveLength(4);

    const semAtivo = saved.semestres.find((s) => s.ativo && !s.arquivado)!;
    expect(semAtivo.nome).toBe('2026.2');
    expect(semAtivo.dataInicio).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(semAtivo.dataFim).toMatch(/^\d{4}-\d{2}-\d{2}$/);

    const matriculadas = saved.materias.filter((m) => m.semestreId === semAtivo.id);
    expect(matriculadas).toHaveLength(2);
    expect(matriculadas.map((m) => m.nome).sort()).toEqual([
      'Banco de Dados',
      'Estruturas de Dados',
    ]);
    expect(matriculadas.every((m) => m.situacao === 'Em curso' && m.encontros.length === 0 && m.limiteFaltasPercentual === 20)).toBe(true);

    const semAnterior = saved.semestres.find((s) => s.arquivado)!;
    expect(semAnterior).toBeDefined();
    const dispensadas = saved.materias.filter((m) => m.semestreId === semAnterior.id);
    expect(dispensadas).toHaveLength(2);
    expect(dispensadas.map((m) => m.nome).sort()).toEqual(['Cálculo I', 'Programação I']);
    expect(dispensadas.every((m) => m.situacao === 'Dispensado' && m.notaFinal === null)).toBe(true);
  });

  it('permite pular o Onboarding marcando-o como concluído com um Semestre ativo padrão', async () => {
    const repo = createSemestraRepository({
      indexedDB: new IDBFactory(),
      dbName: 'semestra-test-skip',
    });

    const state = await repo.pularOnboarding();

    expect(state.preferencias.onboardingConcluido).toBe(true);
    expect(state.curso).not.toBeNull();
    expect(state.semestres).toHaveLength(1);
    expect(state.semestres[0]?.ativo).toBe(true);
    expect(state.materias).toEqual([]);
  });

  it('carrega dados de demonstração com Curso, Semestre ativo, Semestre arquivado e Matérias', async () => {
    const repo = createSemestraRepository({
      indexedDB: new IDBFactory(),
      dbName: 'semestra-test-demo',
    });

    const state = await repo.carregarDadosDemonstracao();

    expect(state.preferencias.onboardingConcluido).toBe(true);
    expect(state.curso?.faculdade).toBe('Universidade Federal Fluminense');
    expect(state.curso?.nome).toBe('Engenharia de Software');
    expect(state.semestres.some((s) => s.ativo && !s.arquivado)).toBe(true);
    expect(state.semestres.some((s) => s.arquivado)).toBe(true);
    expect(state.materias.length).toBeGreaterThanOrEqual(4);
  });

  it('cria novo Semestre e alterna Semestre ativo garantindo apenas um ativo por vez', async () => {
    const repo = createSemestraRepository({
      indexedDB: new IDBFactory(),
      dbName: 'semestra-test-semestres',
    });

    const inicial = await repo.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.1',
      semestreInicio: '2026-03-09',
      semestreFim: '2026-07-17',
    });
    const primeiroId = inicial.semestres[0].id;

    const novo = await repo.criarSemestre({
      nome: '2026.2',
      dataInicio: '2026-08-10',
      dataFim: '2026-12-18',
      ativar: true,
    });

    let estado = await repo.carregarEstado();
    expect(estado.semestres).toHaveLength(2);
    expect(estado.semestres.filter((s) => s.ativo)).toHaveLength(1);
    expect(estado.semestres.find((s) => s.ativo)?.id).toBe(novo.id);

    await repo.definirSemestreAtivo(primeiroId);
    estado = await repo.carregarEstado();
    expect(estado.semestres.filter((s) => s.ativo)).toHaveLength(1);
    expect(estado.semestres.find((s) => s.ativo)?.id).toBe(primeiroId);
  });

  it('persiste preferência de tema e suporta exportar e importar snapshot JSON validado', async () => {
    const repoOrigem = createSemestraRepository({
      indexedDB: new IDBFactory(),
      dbName: 'semestra-test-origem',
    });

    await repoOrigem.carregarDadosDemonstracao();
    await repoOrigem.salvarPreferencias({ tema: 'dark' });

    const backup = await repoOrigem.exportarSnapshot();
    expect(backup.schemaVersion).toBe(2);
    expect(backup.data.preferencias.tema).toBe('dark');

    const repoDestino = createSemestraRepository({
      indexedDB: new IDBFactory(),
      dbName: 'semestra-test-destino',
    });

    const restaurado = await repoDestino.importarSnapshot(backup);
    expect(restaurado.curso?.nome).toBe('Engenharia de Software');
    expect(restaurado.preferencias.tema).toBe('dark');
    expect(restaurado.preferencias.onboardingConcluido).toBe(true);
    expect(restaurado.semestres.length).toBeGreaterThanOrEqual(2);

    await expect(repoDestino.importarSnapshot({ schemaVersion: 999 })).rejects.toThrow();
  });

  it('cria, edita e exclui Matéria com múltiplos Encontros no Semestre ativo com persistência em IndexedDB', async () => {
    const idb = new IDBFactory();
    const repo = createSemestraRepository({ indexedDB: idb, dbName: 'semestra-test-materias' });

    const inicial = await repo.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });
    const semestreId = inicial.semestres[0].id;

    const criada = await repo.criarMateria({
      semestreId,
      nome: 'Estruturas de Dados II',
      icone: 'account_tree',
      cargaHoraria: 60,
      limiteFaltasPercentual: 25,
      modoMedia: 'ponderada',
      professor: 'Prof. Ricardo Mendes',
      sala: 'Bloco B, Sala 304',
      linkRapido: 'https://classroom.google.com/ed2',
      encontros: [
        { diaSemana: 1, horarioInicio: '08:00', duracaoHoras: 2, local: 'Bloco B, Sala 304' },
        { diaSemana: 1, horarioInicio: '14:00', duracaoHoras: 4, local: 'Lab 201' },
        { diaSemana: 3, horarioInicio: '10:00', duracaoHoras: 2, local: 'Bloco B, Sala 304' },
      ],
    });

    expect(criada.id).toBeTruthy();
    expect(criada.semestreId).toBe(semestreId);
    expect(criada.situacao).toBe('Em curso');
    expect(criada.encontros).toHaveLength(3);
    expect(criada.encontros[0].id).toBeTruthy();
    expect(criada.encontros[1].duracaoHoras).toBe(4);

    // Reabre para confirmar persistência no IndexedDB
    const repoReaberto = createSemestraRepository({
      indexedDB: idb,
      dbName: 'semestra-test-materias',
    });
    let estado = await repoReaberto.carregarEstado();
    expect(estado.materias).toHaveLength(1);
    expect(estado.materias[0].nome).toBe('Estruturas de Dados II');
    expect(estado.materias[0].encontros).toHaveLength(3);

    // Atualiza a Matéria mantendo dados existentes e alterando Encontros
    const atualizada = await repoReaberto.atualizarMateria(criada.id, {
      nome: 'Estruturas de Dados Avançadas',
      cargaHoraria: 80,
      modoMedia: 'simples',
      encontros: [
        {
          id: criada.encontros[0].id,
          diaSemana: 2,
          horarioInicio: '09:00',
          duracaoHoras: 4,
          local: 'Auditório',
        },
      ],
    });

    expect(atualizada.nome).toBe('Estruturas de Dados Avançadas');
    expect(atualizada.cargaHoraria).toBe(80);
    expect(atualizada.modoMedia).toBe('simples');
    expect(atualizada.encontros).toHaveLength(1);
    expect(atualizada.encontros[0]).toMatchObject({
      diaSemana: 2,
      horarioInicio: '09:00',
      duracaoHoras: 4,
      local: 'Auditório',
    });

    // Exclui a Matéria
    await repoReaberto.excluirMateria(criada.id);
    estado = await repoReaberto.carregarEstado();
    expect(estado.materias).toHaveLength(0);
  });
});
