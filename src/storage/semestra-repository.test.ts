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
      tema: 'system',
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
    expect(backup.schemaVersion).toBe(1);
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
});
