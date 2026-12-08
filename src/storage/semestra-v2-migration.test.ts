import { describe, it, expect } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from './semestra-repository';
import { SemestraBackup } from '@/domain/types';

function seedDatabaseV1(
  idb: IDBFactory,
  dbName: string,
  seed: {
    curso: Record<string, unknown>;
    preferencias: Record<string, unknown>;
    semestres: Record<string, unknown>[];
    materias: Record<string, unknown>[];
  },
): Promise<void> {
  return new Promise((resolve, reject) => {
    const request = idb.open(dbName, 1);

    request.onupgradeneeded = () => {
      const db = request.result;
      db.createObjectStore('meta', { keyPath: 'key' });
      db.createObjectStore('semestres', { keyPath: 'id' });
      const materiasStore = db.createObjectStore('materias', { keyPath: 'id' });
      materiasStore.createIndex('by_semestre', 'semestreId', { unique: false });
    };

    request.onsuccess = () => {
      const db = request.result;
      const tx = db.transaction(['meta', 'semestres', 'materias'], 'readwrite');
      tx.objectStore('meta').put({ key: 'curso', value: seed.curso });
      tx.objectStore('meta').put({ key: 'preferencias', value: seed.preferencias });
      for (const s of seed.semestres) {
        tx.objectStore('semestres').put(s);
      }
      for (const m of seed.materias) {
        tx.objectStore('materias').put(m);
      }
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error);
      };
    };

    request.onerror = () => reject(request.error);
  });
}

describe('SemestraRepository — Migração IndexedDB v1→v2, Persistência v2 e Backups', () => {
  it('migra banco IndexedDB v1 para v2 sem perda de dados, define metaHorasComplementares 0 e auto-gera Matriz Curricular', async () => {
    const idb = new IDBFactory();
    const dbName = 'semestra-v1-to-v2-upgrade';

    await seedDatabaseV1(idb, dbName, {
      curso: {
        faculdade: 'Universidade Federal Fluminense',
        nome: 'Engenharia de Software',
        cargaHorariaTotal: 3200,
        limiteFaltasPercentual: 25,
        regrasAprovacao: { mediaDireta: 6, faixaVsMin: 4, notaMinimaVs: 6 },
      },
      preferencias: {
        tema: 'dark',
        onboardingConcluido: true,
      },
      semestres: [
        {
          id: 'sem_2026_2',
          nome: '2026.2',
          dataInicio: '2026-08-10',
          dataFim: '2026-12-18',
          ativo: true,
          arquivado: false,
          criadoEm: '2026-08-01T10:00:00.000Z',
        },
        {
          id: 'sem_2026_1',
          nome: '2026.1',
          dataInicio: '2026-03-09',
          dataFim: '2026-07-17',
          ativo: false,
          arquivado: true,
          criadoEm: '2026-03-01T10:00:00.000Z',
        },
      ],
      materias: [
        {
          id: 'mat_calc1',
          semestreId: 'sem_2026_1',
          nome: 'Cálculo I',
          icone: 'functions',
          cargaHoraria: 60,
          limiteFaltasPercentual: 25,
          modoMedia: 'simples',
          situacao: 'Aprovado',
          notaFinal: 8.5,
          encontros: [],
          avaliacoes: [],
          trabalhos: [],
          faltas: [],
          tarefas: [],
        },
        {
          id: 'mat_ed2',
          semestreId: 'sem_2026_2',
          nome: 'Estruturas de Dados II',
          icone: 'account_tree',
          cargaHoraria: 60,
          limiteFaltasPercentual: 25,
          modoMedia: 'ponderada',
          situacao: 'Em curso',
          encontros: [],
          avaliacoes: [{ id: 'av_1', titulo: 'P1', notaMax: 10, nota: 7.2 }],
          trabalhos: [],
          faltas: [{ id: 'f_1', data: '2026-09-14', horas: 2 }],
          tarefas: [{ id: 't_1', titulo: 'Lista AVL', concluida: false }],
        },
      ],
    });

    const repo = createSemestraRepository({ indexedDB: idb, dbName });
    const migrado = await repo.carregarEstado();

    expect(migrado.curso).toMatchObject({
      faculdade: 'Universidade Federal Fluminense',
      nome: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      metaHorasComplementares: 0,
      regrasAprovacao: { mediaDireta: 6, faixaVsMin: 4, notaMinimaVs: 6 },
    });
    expect(migrado.preferencias).toEqual({ tema: 'dark', onboardingConcluido: true });
    expect(migrado.semestres).toHaveLength(2);
    expect(migrado.materias).toHaveLength(2);
    expect(migrado.atividadesComplementares).toEqual([]);

    expect(migrado.matrizCurricular).not.toBeNull();
    expect(migrado.matrizCurricular!.origem).toBe('auto');
    expect(migrado.matrizCurricular!.periodos).toEqual([{ numero: 1 }, { numero: 2 }]);

    const itemCalc1 = migrado.matrizCurricular!.itens.find((i) => i.nome === 'Cálculo I');
    const itemEd2 = migrado.matrizCurricular!.itens.find((i) => i.nome === 'Estruturas de Dados II');
    expect(itemCalc1).toMatchObject({ periodo: 1, optativa: false, preRequisitos: [] });
    expect(itemEd2).toMatchObject({ periodo: 2, optativa: false, preRequisitos: [] });

    const matCalc1 = migrado.materias.find((m) => m.id === 'mat_calc1');
    const matEd2 = migrado.materias.find((m) => m.id === 'mat_ed2');
    expect(matCalc1?.itemMatrizId).toBe(itemCalc1!.id);
    expect(matEd2?.itemMatrizId).toBe(itemEd2!.id);
    expect(matEd2?.avaliacoes).toHaveLength(1);
    expect(matEd2?.faltas).toHaveLength(1);
    expect(matEd2?.tarefas).toHaveLength(1);

    // Reabre repositório independente para garantir que o resultado da migração foi persistido em disco
    const repoReaberto = createSemestraRepository({ indexedDB: idb, dbName });
    const recarregado = await repoReaberto.carregarEstado();
    expect(recarregado.curso?.metaHorasComplementares).toBe(0);
    expect(recarregado.matrizCurricular?.periodos).toEqual([{ numero: 1 }, { numero: 2 }]);
    expect(recarregado.materias.find((m) => m.id === 'mat_calc1')?.itemMatrizId).toBe(
      itemCalc1!.id,
    );
  });

  it('mantém matrizCurricular null ao migrar banco IndexedDB v1 sem matérias', async () => {
    const idb = new IDBFactory();
    const dbName = 'semestra-v1-to-v2-no-subjects';

    await seedDatabaseV1(idb, dbName, {
      curso: {
        faculdade: 'UFF',
        nome: 'Sistemas de Informação',
        cargaHorariaTotal: 3000,
        limiteFaltasPercentual: 25,
        regrasAprovacao: { mediaDireta: 6, faixaVsMin: 4, notaMinimaVs: 6 },
      },
      preferencias: { tema: 'light', onboardingConcluido: true },
      semestres: [
        {
          id: 'sem_1',
          nome: '2026.2',
          dataInicio: '2026-08-10',
          dataFim: '2026-12-18',
          ativo: true,
          arquivado: false,
          criadoEm: '2026-08-01T10:00:00.000Z',
        },
      ],
      materias: [],
    });

    const repo = createSemestraRepository({ indexedDB: idb, dbName });
    const state = await repo.carregarEstado();

    expect(state.curso?.metaHorasComplementares).toBe(0);
    expect(state.matrizCurricular).toBeNull();
    expect(state.atividadesComplementares).toEqual([]);
  });

  it('persiste Matriz Curricular e Atividades Complementares entre recargas, exporta schemaVersion: 2 e faz round-trip completo', async () => {
    const idbOrigem = new IDBFactory();
    const dbOrigem = 'semestra-v2-roundtrip-origem';
    const repoOrigem = createSemestraRepository({ indexedDB: idbOrigem, dbName: dbOrigem });

    const backupInicial: SemestraBackup = {
      schemaVersion: 2,
      exportedAt: '2026-12-08T12:00:00.000Z',
      data: {
        curso: {
          faculdade: 'UFF',
          nome: 'Engenharia de Software',
          cargaHorariaTotal: 3200,
          metaHorasComplementares: 200,
          limiteFaltasPercentual: 25,
          regrasAprovacao: { mediaDireta: 6, faixaVsMin: 4, notaMinimaVs: 6 },
        },
        preferencias: { tema: 'dark', onboardingConcluido: true },
        semestres: [
          {
            id: 'sem_1',
            nome: '2026.2',
            dataInicio: '2026-08-10',
            dataFim: '2026-12-18',
            ativo: true,
            arquivado: false,
            criadoEm: '2026-08-01T10:00:00.000Z',
          },
        ],
        materias: [
          {
            id: 'mat_1',
            semestreId: 'sem_1',
            itemMatrizId: 'item_1',
            nome: 'Algoritmos',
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
          },
        ],
        matrizCurricular: {
          origem: 'importada',
          atualizadaEm: '2026-12-08T11:00:00.000Z',
          periodos: [{ numero: 1 }, { numero: 2 }],
          itens: [
            {
              id: 'item_1',
              nome: 'Algoritmos',
              cargaHoraria: 60,
              periodo: 1,
              optativa: false,
              preRequisitos: [],
              planejada: false,
            },
            {
              id: 'item_2',
              nome: 'Estruturas de Dados',
              cargaHoraria: 60,
              periodo: 2,
              optativa: false,
              preRequisitos: ['item_1'],
              planejada: true,
              semestrePlanejado: '2027.1',
            },
          ],
        },
        atividadesComplementares: [
          {
            id: 'ativ_1',
            titulo: 'Iniciação Científica em IA',
            categoria: 'Pesquisa',
            horas: 80,
            data: '2026-11-01',
            linkCertificado: 'https://uff.br/cert/ic-ia',
            observacao: 'Bolsista PIBIC',
            criadoEm: '2026-11-05T10:00:00.000Z',
          },
        ],
      },
    };

    await repoOrigem.importarSnapshot(backupInicial);

    // Reabre repositório independente para confirmar persistência em IndexedDB
    const repoReaberto = createSemestraRepository({ indexedDB: idbOrigem, dbName: dbOrigem });
    const persistido = await repoReaberto.carregarEstado();
    expect(persistido.curso?.metaHorasComplementares).toBe(200);
    expect(persistido.matrizCurricular).toEqual(backupInicial.data.matrizCurricular);
    expect(persistido.atividadesComplementares).toEqual(backupInicial.data.atividadesComplementares);
    expect(persistido.materias[0].itemMatrizId).toBe('item_1');

    // Exporta snapshot v2 e importa em outro banco
    const exportado = await repoReaberto.exportarSnapshot();
    expect(exportado.schemaVersion).toBe(2);
    expect(exportado.data.matrizCurricular).toEqual(backupInicial.data.matrizCurricular);
    expect(exportado.data.atividadesComplementares).toEqual(
      backupInicial.data.atividadesComplementares,
    );

    const repoDestino = createSemestraRepository({
      indexedDB: new IDBFactory(),
      dbName: 'semestra-v2-roundtrip-destino',
    });
    const restaurado = await repoDestino.importarSnapshot(exportado);
    expect(restaurado.matrizCurricular).toEqual(backupInicial.data.matrizCurricular);
    expect(restaurado.atividadesComplementares).toEqual(backupInicial.data.atividadesComplementares);
    expect(restaurado.curso?.metaHorasComplementares).toBe(200);

    // Reset completo também limpa Matriz Curricular e Atividades Complementares
    const limpo = await repoDestino.limparTodosOsDados();
    expect(limpo.matrizCurricular).toBeNull();
    expect(limpo.atividadesComplementares).toEqual([]);
  });

  it('importa backup legado schemaVersion: 1 normalizando para v2 com persistência entre recargas', async () => {
    const idb = new IDBFactory();
    const dbName = 'semestra-import-v1-legacy';
    const repo = createSemestraRepository({ indexedDB: idb, dbName });

    const backupV1 = {
      schemaVersion: 1,
      exportedAt: '2026-10-01T10:00:00.000Z',
      data: {
        curso: {
          faculdade: 'USP',
          nome: 'Ciência da Computação',
          cargaHorariaTotal: 3200,
          limiteFaltasPercentual: 25,
          regrasAprovacao: { mediaDireta: 5, faixaVsMin: 3, notaMinimaVs: 5 },
        },
        preferencias: { tema: 'light', onboardingConcluido: true },
        semestres: [
          {
            id: 'sem_1',
            nome: '2026.1',
            dataInicio: '2026-03-01',
            dataFim: '2026-07-01',
            ativo: false,
            arquivado: true,
            criadoEm: '2026-02-20T00:00:00.000Z',
          },
          {
            id: 'sem_2',
            nome: '2026.2',
            dataInicio: '2026-08-01',
            dataFim: '2026-12-01',
            ativo: true,
            arquivado: false,
            criadoEm: '2026-07-20T00:00:00.000Z',
          },
        ],
        materias: [
          {
            id: 'mat_1',
            semestreId: 'sem_1',
            nome: 'Introdução à Computação',
            icone: 'code',
            cargaHoraria: 60,
            limiteFaltasPercentual: 25,
            modoMedia: 'simples',
            situacao: 'Aprovado',
            notaFinal: 9.0,
            encontros: [],
            avaliacoes: [],
            trabalhos: [],
            faltas: [],
            tarefas: [],
          },
          {
            id: 'mat_2',
            semestreId: 'sem_2',
            nome: 'Estruturas de Dados',
            icone: 'account_tree',
            cargaHoraria: 60,
            limiteFaltasPercentual: 25,
            modoMedia: 'simples',
            situacao: 'Em curso',
            encontros: [],
            avaliacoes: [],
            trabalhos: [],
            faltas: [],
            tarefas: [],
          },
        ],
      },
    };

    const importado = await repo.importarSnapshot(backupV1);
    expect(importado.curso?.metaHorasComplementares).toBe(0);
    expect(importado.atividadesComplementares).toEqual([]);
    expect(importado.matrizCurricular?.origem).toBe('auto');
    expect(importado.matrizCurricular?.periodos).toEqual([{ numero: 1 }, { numero: 2 }]);
    expect(importado.materias.every((m) => Boolean(m.itemMatrizId))).toBe(true);

    const repoReaberto = createSemestraRepository({ indexedDB: idb, dbName });
    const recarregado = await repoReaberto.carregarEstado();
    expect(recarregado.curso?.metaHorasComplementares).toBe(0);
    expect(recarregado.matrizCurricular?.itens).toHaveLength(2);
    expect(recarregado.materias.every((m) => Boolean(m.itemMatrizId))).toBe(true);
  });

  it('auto-gera e vincula Matriz Curricular quando usuário v1.1 cria primeira matéria sem ter importado matriz', async () => {
    const idb = new IDBFactory();
    const dbName = 'semestra-v11-auto-matriz-criar-materia';
    const repo = createSemestraRepository({ indexedDB: idb, dbName });

    const inicial = await repo.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });
    expect(inicial.matrizCurricular).toBeNull();

    const materia = await repo.criarMateria({
      semestreId: inicial.semestres[0].id,
      nome: 'Algoritmos e Programação',
      icone: 'code',
      cargaHoraria: 60,
      limiteFaltasPercentual: 25,
      modoMedia: 'simples',
      encontros: [],
    });

    expect(materia.itemMatrizId).toBeTruthy();

    const estado = await repo.carregarEstado();
    expect(estado.matrizCurricular).not.toBeNull();
    expect(estado.matrizCurricular?.origem).toBe('auto');
    expect(estado.matrizCurricular?.periodos).toEqual([{ numero: 1 }]);
    expect(estado.matrizCurricular?.itens).toHaveLength(1);
    expect(estado.matrizCurricular?.itens[0]).toMatchObject({
      id: materia.itemMatrizId,
      nome: 'Algoritmos e Programação',
      cargaHoraria: 60,
      periodo: 1,
      optativa: false,
    });
  });

  it('auto-gera e vincula Matriz Curricular ao lançar histórico rápido quando matrizCurricular é null', async () => {
    const idb = new IDBFactory();
    const dbName = 'semestra-v11-auto-matriz-historico';
    const repo = createSemestraRepository({ indexedDB: idb, dbName });

    await repo.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });

    const { materia } = await repo.lancarHistoricoRapido({
      semestreNome: '2026.1',
      nome: 'Cálculo I',
      cargaHoraria: 60,
      situacao: 'Aprovado',
      notaFinal: 8.0,
    });

    expect(materia.itemMatrizId).toBeTruthy();

    const estado = await repo.carregarEstado();
    expect(estado.matrizCurricular).not.toBeNull();
    expect(estado.matrizCurricular?.origem).toBe('auto');
    expect(estado.matrizCurricular?.itens).toHaveLength(1);
    expect(estado.matrizCurricular?.itens[0].id).toBe(materia.itemMatrizId);
  });

  it('auto-gera e persiste Matriz Curricular ao carregar estado v2 com matérias e matrizCurricular null', async () => {
    const idb = new IDBFactory();
    const dbName = 'semestra-v11-auto-matriz-on-load';
    const repo = createSemestraRepository({ indexedDB: idb, dbName });

    const backupSemMatriz: SemestraBackup = {
      schemaVersion: 2,
      exportedAt: '2026-12-08T12:00:00.000Z',
      data: {
        curso: {
          faculdade: 'UFF',
          nome: 'Engenharia de Software',
          cargaHorariaTotal: 3200,
          metaHorasComplementares: 0,
          limiteFaltasPercentual: 25,
          regrasAprovacao: { mediaDireta: 6, faixaVsMin: 4, notaMinimaVs: 6 },
        },
        preferencias: { tema: 'light', onboardingConcluido: true },
        semestres: [
          {
            id: 'sem_1',
            nome: '2026.2',
            dataInicio: '2026-08-10',
            dataFim: '2026-12-18',
            ativo: true,
            arquivado: false,
            criadoEm: '2026-08-01T00:00:00.000Z',
          },
        ],
        materias: [
          {
            id: 'mat_1',
            semestreId: 'sem_1',
            nome: 'Sistemas Operacionais',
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
          },
        ],
        matrizCurricular: null,
        atividadesComplementares: [],
      },
    };

    const carregado = await repo.importarSnapshot(backupSemMatriz);
    expect(carregado.matrizCurricular).not.toBeNull();
    expect(carregado.matrizCurricular?.origem).toBe('auto');
    expect(carregado.matrizCurricular?.itens).toHaveLength(1);
    expect(carregado.materias[0].itemMatrizId).toBe(carregado.matrizCurricular?.itens[0].id);
  });
});
