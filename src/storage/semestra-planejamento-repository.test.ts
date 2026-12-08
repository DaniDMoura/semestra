import { describe, it, expect } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { REGRAS_APROVACAO_PADRAO, SemestraBackup } from '@/domain/types';
import { createSemestraRepository } from './semestra-repository';

function criarSnapshotComMatriz(): SemestraBackup {
  return {
    schemaVersion: 2,
    exportedAt: '2026-08-20T12:00:00.000Z',
    data: {
      curso: {
        faculdade: 'UFF',
        nome: 'Engenharia de Software',
        cargaHorariaTotal: 3200,
        metaHorasComplementares: 200,
        limiteFaltasPercentual: 25,
        regrasAprovacao: REGRAS_APROVACAO_PADRAO,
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
          criadoEm: '2026-08-10T00:00:00.000Z',
        },
      ],
      materias: [
        {
          id: 'mat_prog1',
          semestreId: 'sem_1',
          itemMatrizId: 'item_prog1',
          nome: 'Programação I',
          icone: 'code',
          cargaHoraria: 60,
          limiteFaltasPercentual: 25,
          modoMedia: 'simples',
          situacao: 'Em curso',
          notaFinal: null,
          encontros: [],
          avaliacoes: [],
          trabalhos: [],
          faltas: [],
          tarefas: [],
        },
      ],
      matrizCurricular: {
        origem: 'importada',
        atualizadaEm: '2026-08-20T12:00:00.000Z',
        periodos: [{ numero: 1 }, { numero: 2 }],
        itens: [
          {
            id: 'item_prog1',
            nome: 'Programação I',
            cargaHoraria: 60,
            periodo: 1,
            optativa: false,
            preRequisitos: [],
            planejada: false,
          },
          {
            id: 'item_ed',
            nome: 'Estruturas de Dados',
            cargaHoraria: 90,
            periodo: 2,
            optativa: false,
            preRequisitos: ['item_prog1'],
            planejada: false,
          },
          {
            id: 'item_bd',
            nome: 'Banco de Dados',
            cargaHoraria: 60,
            periodo: 2,
            optativa: false,
            preRequisitos: [],
            planejada: false,
          },
        ],
      },
      atividadesComplementares: [],
    },
  };
}

describe('Repositório — Planejamento da Matriz e Matrícula em 1 Clique', () => {
  it('alterna Planejada com rótulo opcional de semestre alvo e limpa ao desmarcar sem criar Semestre rascunho', async () => {
    const idb = new IDBFactory();
    const repo = createSemestraRepository({ indexedDB: idb, dbName: 'repo-plan-1' });
    await repo.importarSnapshot(criarSnapshotComMatriz());

    // Planejar com rótulo 2027.1
    const planejado = await repo.atualizarPlanejamentoItemMatriz('item_bd', {
      planejada: true,
      semestrePlanejado: ' 2027.1 ',
    });
    expect(planejado.planejada).toBe(true);
    expect(planejado.semestrePlanejado).toBe('2027.1');

    // Persiste no IndexedDB sem criar semestre nem matéria
    const estadoAposPlanejar = await repo.carregarEstado();
    expect(estadoAposPlanejar.semestres).toHaveLength(1);
    expect(estadoAposPlanejar.materias).toHaveLength(1);
    const itemPersistido = estadoAposPlanejar.matrizCurricular?.itens.find(
      (i) => i.id === 'item_bd',
    );
    expect(itemPersistido?.planejada).toBe(true);
    expect(itemPersistido?.semestrePlanejado).toBe('2027.1');

    // Limpar rótulo mantendo planejada
    const semRotulo = await repo.atualizarPlanejamentoItemMatriz('item_bd', {
      planejada: true,
      semestrePlanejado: '   ',
    });
    expect(semRotulo.planejada).toBe(true);
    expect(semRotulo.semestrePlanejado).toBeUndefined();

    // Desmarcar planejada
    const desmarcado = await repo.atualizarPlanejamentoItemMatriz('item_bd', {
      planejada: false,
    });
    expect(desmarcado.planejada).toBe(false);
    expect(desmarcado.semestrePlanejado).toBeUndefined();
  });

  it('matricula itens planejados atomicamente ao criar um novo Semestre e limpa suas flags de planejamento', async () => {
    const idb = new IDBFactory();
    const repo = createSemestraRepository({ indexedDB: idb, dbName: 'repo-plan-criar-sem' });
    await repo.importarSnapshot(criarSnapshotComMatriz());

    await repo.atualizarPlanejamentoItemMatriz('item_bd', {
      planejada: true,
      semestrePlanejado: '2027.1',
    });
    await repo.atualizarPlanejamentoItemMatriz('item_ed', {
      planejada: true,
      semestrePlanejado: '2027.1',
    });

    const novoSemestre = await repo.criarSemestre({
      nome: '2027.1',
      dataInicio: '2027-03-01',
      dataFim: '2027-07-15',
      ativar: true,
      itensMatrizPlanejadosIds: ['item_bd', 'item_ed'],
    });

    const estadoFinal = await repo.carregarEstado();
    const materiasNovo = estadoFinal.materias.filter((m) => m.semestreId === novoSemestre.id);
    expect(materiasNovo).toHaveLength(2);

    const matBd = materiasNovo.find((m) => m.itemMatrizId === 'item_bd');
    const matEd = materiasNovo.find((m) => m.itemMatrizId === 'item_ed');
    expect(matBd).toMatchObject({
      nome: 'Banco de Dados',
      cargaHoraria: 60,
      situacao: 'Em curso',
      limiteFaltasPercentual: 25,
    });
    expect(matEd).toMatchObject({
      nome: 'Estruturas de Dados',
      cargaHoraria: 90,
      situacao: 'Em curso',
      limiteFaltasPercentual: 25,
    });

    // Flags planejada e semestrePlanejado devem estar limpas
    const itemBd = estadoFinal.matrizCurricular?.itens.find((i) => i.id === 'item_bd');
    const itemEd = estadoFinal.matrizCurricular?.itens.find((i) => i.id === 'item_ed');
    expect(itemBd?.planejada).toBe(false);
    expect(itemBd?.semestrePlanejado).toBeUndefined();
    expect(itemEd?.planejada).toBe(false);
    expect(itemEd?.semestrePlanejado).toBeUndefined();
  });

  it('matricula itens planejados atomicamente ao fechar o Semestre e limpa suas flags de planejamento', async () => {
    const idb = new IDBFactory();
    const repo = createSemestraRepository({ indexedDB: idb, dbName: 'repo-plan-fechar-sem' });
    await repo.importarSnapshot(criarSnapshotComMatriz());

    await repo.atualizarPlanejamentoItemMatriz('item_bd', {
      planejada: true,
      semestrePlanejado: '2027.1',
    });

    const resultado = await repo.fecharSemestre({
      semestreId: 'sem_1',
      materias: [{ materiaId: 'mat_prog1', situacao: 'Aprovado', notaFinal: 8.5 }],
      proximoSemestre: {
        nome: '2027.1',
        dataInicio: '2027-03-01',
        dataFim: '2027-07-15',
      },
      itensMatrizPlanejadosIds: ['item_bd'],
    });

    const estadoFinal = await repo.carregarEstado();
    const materiasNovo = estadoFinal.materias.filter(
      (m) => m.semestreId === resultado.novoSemestre.id,
    );
    expect(materiasNovo).toHaveLength(1);
    expect(materiasNovo[0]).toMatchObject({
      itemMatrizId: 'item_bd',
      nome: 'Banco de Dados',
      cargaHoraria: 60,
      situacao: 'Em curso',
    });

    const itemBd = estadoFinal.matrizCurricular?.itens.find((i) => i.id === 'item_bd');
    expect(itemBd?.planejada).toBe(false);
    expect(itemBd?.semestrePlanejado).toBeUndefined();
  });

  it('limpa planejada e semestrePlanejado atomicamente ao matricular item planejado via criarMateria, sem reverter para Planejada se depois for Trancado ou Reprovado', async () => {
    const idb = new IDBFactory();
    const repo = createSemestraRepository({ indexedDB: idb, dbName: 'repo-plan-criar-mat' });
    await repo.importarSnapshot(criarSnapshotComMatriz());

    await repo.atualizarPlanejamentoItemMatriz('item_bd', {
      planejada: true,
      semestrePlanejado: '2026.2',
    });

    const materia = await repo.criarMateria({
      semestreId: 'sem_1',
      itemMatrizId: 'item_bd',
      nome: 'Banco de Dados',
      icone: 'database',
      cargaHoraria: 60,
      limiteFaltasPercentual: 25,
      modoMedia: 'simples',
      encontros: [],
    });

    const estadoAposCriar = await repo.carregarEstado();
    const itemBd = estadoAposCriar.matrizCurricular?.itens.find((i) => i.id === 'item_bd');
    expect(itemBd?.planejada).toBe(false);
    expect(itemBd?.semestrePlanejado).toBeUndefined();

    // Se a matéria depois for Trancada ou Reprovada, o item NÃO deve voltar para Planejada
    await repo.atualizarRegistroHistorico(materia.id, { situacao: 'Trancado', notaFinal: null });
    const estadoAposTrancar = await repo.carregarEstado();
    const itemAposTrancar = estadoAposTrancar.matrizCurricular?.itens.find(
      (i) => i.id === 'item_bd',
    );
    expect(itemAposTrancar?.planejada).toBe(false);
    expect(itemAposTrancar?.semestrePlanejado).toBeUndefined();

    const { resolverItensMatriz } = await import('@/domain/matriz');
    const resolvido = resolverItensMatriz(
      estadoAposTrancar.matrizCurricular!.itens,
      estadoAposTrancar.materias,
    ).get('item_bd');
    expect(resolvido?.status).toBe('disponivel');
  });
});
