import { describe, it, expect, vi } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from './semestra-repository';
import {
  openSemestraDatabase,
  STORE_META,
  transactionComplete,
} from './indexeddb-adapter';

describe('SemestraRepository — Ajustes do Curso, Semestre, Backup e Reset', () => {
  it('atualiza dados do Curso e recalcula Situação da Matéria do Semestre ativo quando regras de aprovação mudam', async () => {
    const idb = new IDBFactory();
    const repo = createSemestraRepository({ indexedDB: idb, dbName: 'semestra-settings-curso' });

    const inicial = await repo.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Ciência da Computação',
      cargaHorariaTotal: 3000,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });
    const semId = inicial.semestres[0].id;

    const materia = await repo.criarMateria({
      semestreId: semId,
      nome: 'Algoritmos',
      icone: 'code',
      cargaHoraria: 60,
      limiteFaltasPercentual: 25,
      modoMedia: 'simples',
      encontros: [],
    });

    // Com regra padrão (mediaDireta = 6.0), nota 6.5 aprova direto
    await repo.salvarAvaliacao(materia.id, { titulo: 'P1', notaMax: 10, nota: 6.5 });
    let estado = await repo.carregarEstado();
    expect(estado.materias[0].situacao).toBe('Aprovado');

    // Altera curso e sobe mediaDireta para 7.0 (faixaVsMin = 4.0)
    const cursoAtualizado = await repo.atualizarCurso({
      faculdade: 'Universidade Federal Fluminense',
      nome: 'Engenharia de Software',
      inicioCurso: '2023-03-01',
      previsaoTermino: '2027-12-20',
      cargaHorariaTotal: 3400,
      limiteFaltasPercentual: 20,
      regrasAprovacao: {
        mediaDireta: 7.0,
        faixaVsMin: 4.0,
        notaMinimaVs: 6.0,
      },
    });

    expect(cursoAtualizado).toMatchObject({
      faculdade: 'Universidade Federal Fluminense',
      nome: 'Engenharia de Software',
      inicioCurso: '2023-03-01',
      previsaoTermino: '2027-12-20',
      cargaHorariaTotal: 3400,
      limiteFaltasPercentual: 20,
      regrasAprovacao: {
        mediaDireta: 7.0,
        faixaVsMin: 4.0,
        notaMinimaVs: 6.0,
      },
    });

    // Reabre repositório para confirmar persistência e recálculo imediato da situação
    const repoReaberto = createSemestraRepository({
      indexedDB: idb,
      dbName: 'semestra-settings-curso',
    });
    estado = await repoReaberto.carregarEstado();
    expect(estado.curso?.nome).toBe('Engenharia de Software');
    expect(estado.curso?.regrasAprovacao.mediaDireta).toBe(7.0);
    expect(estado.materias[0].situacao).toBe('Em VS');
  });

  it('atualiza nome e datas do Semestre ativo mantendo integridade no IndexedDB', async () => {
    const idb = new IDBFactory();
    const repo = createSemestraRepository({ indexedDB: idb, dbName: 'semestra-settings-semestre' });

    const inicial = await repo.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });
    const semId = inicial.semestres[0].id;

    const atualizado = await repo.atualizarSemestre(semId, {
      nome: '2026.2-E',
      dataInicio: '2026-08-15',
      dataFim: '2026-12-22',
    });

    expect(atualizado).toMatchObject({
      id: semId,
      nome: '2026.2-E',
      dataInicio: '2026-08-15',
      dataFim: '2026-12-22',
      ativo: true,
    });

    const estado = await repo.carregarEstado();
    expect(estado.semestres[0].nome).toBe('2026.2-E');
    expect(estado.semestres[0].dataFim).toBe('2026-12-22');
  });

  it('rejeita importação de backup JSON inválido preservando os dados existentes intactos', async () => {
    const idb = new IDBFactory();
    const repo = createSemestraRepository({ indexedDB: idb, dbName: 'semestra-settings-import' });

    await repo.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });

    await expect(
      repo.importarSnapshot({
        schemaVersion: 1,
        data: { semestres: [{ nome: 'Incompleto' }], materias: [] },
      }),
    ).rejects.toThrow(/Semestre inválido/i);

    const estadoAposFalha = await repo.carregarEstado();
    expect(estadoAposFalha.curso?.nome).toBe('Engenharia de Software');
    expect(estadoAposFalha.semestres[0].nome).toBe('2026.2');
  });

  it('limpa todos os dados locais atomicamente ao executar reset completo', async () => {
    const idb = new IDBFactory();
    const repo = createSemestraRepository({ indexedDB: idb, dbName: 'semestra-settings-reset' });

    await repo.carregarDadosDemonstracao();
    let estado = await repo.carregarEstado();
    expect(estado.materias.length).toBeGreaterThan(0);

    const limpo = await repo.limparTodosOsDados();
    expect(limpo.curso).toBeNull();
    expect(limpo.preferencias.onboardingConcluido).toBe(false);
    expect(limpo.semestres).toEqual([]);
    expect(limpo.materias).toEqual([]);

    const repoReaberto = createSemestraRepository({
      indexedDB: idb,
      dbName: 'semestra-settings-reset',
    });
    estado = await repoReaberto.carregarEstado();
    expect(estado.curso).toBeNull();
    expect(estado.semestres).toEqual([]);
    expect(estado.materias).toEqual([]);
  });

  it('normaliza automaticamente preferência legada "system" persistida no IndexedDB sem perda de dados', async () => {
    const idb = new IDBFactory();
    const dbName = 'semestra-settings-legacy-theme';
    const repo = createSemestraRepository({ indexedDB: idb, dbName });

    await repo.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });

    // Simula banco de versão anterior contendo tema: 'system'
    const db = await openSemestraDatabase({ indexedDB: idb, dbName });
    try {
      const tx = db.transaction([STORE_META], 'readwrite');
      tx.objectStore(STORE_META).put({
        key: 'preferencias',
        value: { tema: 'system', onboardingConcluido: true },
      });
      await transactionComplete(tx);
    } finally {
      db.close();
    }

    const estadoPadrao = await repo.carregarEstado();
    expect(estadoPadrao.preferencias.tema).toBe('dark');
    expect(estadoPadrao.preferencias.onboardingConcluido).toBe(true);
    expect(estadoPadrao.curso?.nome).toBe('Engenharia de Software');

    // Agora simula preferência 'system' quando o SO prefere modo claro
    const db2 = await openSemestraDatabase({ indexedDB: idb, dbName });
    try {
      const tx = db2.transaction([STORE_META], 'readwrite');
      tx.objectStore(STORE_META).put({
        key: 'preferencias',
        value: { tema: 'system', onboardingConcluido: true },
      });
      await transactionComplete(tx);
    } finally {
      db2.close();
    }

    const originalMatchMedia = window.matchMedia;
    window.matchMedia = vi.fn().mockImplementation((query: string) => ({
      matches: query === '(prefers-color-scheme: light)',
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));

    try {
      const estadoClaro = await repo.carregarEstado();
      expect(estadoClaro.preferencias.tema).toBe('light');
      expect(estadoClaro.curso?.nome).toBe('Engenharia de Software');
    } finally {
      window.matchMedia = originalMatchMedia;
    }
  });
});
