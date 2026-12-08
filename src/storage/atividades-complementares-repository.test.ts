import { describe, it, expect } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from './semestra-repository';

describe('SemestraRepository — Atividades Complementares e Meta', () => {
  it('cria, edita, exclui Atividades Complementares e persiste em nova instância do IndexedDB', async () => {
    const idb = new IDBFactory();
    const dbName = 'repo-atividades-crud';
    const repo = createSemestraRepository({ indexedDB: idb, dbName });

    await repo.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });

    const criada = await repo.criarAtividadeComplementar({
      titulo: 'Monitoria de Estruturas de Dados',
      categoria: 'Ensino',
      horas: 60,
      data: '2026-05-10',
      linkCertificado: 'https://certificados.uff.br/123',
      observacao: 'Monitoria voluntária',
    });

    expect(criada.id).toBeTruthy();
    expect(criada.titulo).toBe('Monitoria de Estruturas de Dados');
    expect(criada.categoria).toBe('Ensino');
    expect(criada.horas).toBe(60);
    expect(criada.data).toBe('2026-05-10');
    expect(criada.linkCertificado).toBe('https://certificados.uff.br/123');
    expect(criada.observacao).toBe('Monitoria voluntária');

    const segunda = await repo.criarAtividadeComplementar({
      titulo: 'Semana da Computação',
      categoria: 'Evento',
      horas: 20,
    });

    // Reabre repositório para confirmar persistência real
    const repoReaberto = createSemestraRepository({ indexedDB: idb, dbName });
    const estadoAposCriacao = await repoReaberto.carregarEstado();
    expect(estadoAposCriacao.atividadesComplementares).toHaveLength(2);

    // Edita atividade existente (inclusive limpando campo opcional)
    const editada = await repoReaberto.atualizarAtividadeComplementar(criada.id, {
      titulo: 'Monitoria de ED II',
      categoria: 'Pesquisa',
      horas: 80,
      linkCertificado: '',
      observacao: 'Atualizado',
    });
    expect(editada.titulo).toBe('Monitoria de ED II');
    expect(editada.categoria).toBe('Pesquisa');
    expect(editada.horas).toBe(80);
    expect(editada.linkCertificado).toBeUndefined();
    expect(editada.observacao).toBe('Atualizado');

    // Exclui segunda atividade
    await repoReaberto.excluirAtividadeComplementar(segunda.id);

    const estadoFinal = await repoReaberto.carregarEstado();
    expect(estadoFinal.atividadesComplementares).toHaveLength(1);
    expect(estadoFinal.atividadesComplementares[0].titulo).toBe('Monitoria de ED II');
  });

  it('valida campos obrigatórios de Atividade Complementar', async () => {
    const idb = new IDBFactory();
    const repo = createSemestraRepository({ indexedDB: idb, dbName: 'repo-atividades-validacao' });

    await expect(
      repo.criarAtividadeComplementar({
        titulo: '   ',
        categoria: 'Curso',
        horas: 10,
      }),
    ).rejects.toThrow(/título/i);

    await expect(
      repo.criarAtividadeComplementar({
        titulo: 'Curso válido',
        categoria: 'Curso',
        horas: 0,
      }),
    ).rejects.toThrow(/horas/i);
  });

  it('atualiza metaHorasComplementares preservando demais dados do Curso e rejeita meta negativa', async () => {
    const idb = new IDBFactory();
    const dbName = 'repo-meta-complementares';
    const repo = createSemestraRepository({ indexedDB: idb, dbName });

    await repo.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });

    const cursoAtualizado = await repo.atualizarMetaHorasComplementares(200);
    expect(cursoAtualizado.metaHorasComplementares).toBe(200);
    expect(cursoAtualizado.nome).toBe('Engenharia de Software');
    expect(cursoAtualizado.cargaHorariaTotal).toBe(3200);

    const persistido = await repo.carregarEstado();
    expect(persistido.curso?.metaHorasComplementares).toBe(200);

    await expect(repo.atualizarMetaHorasComplementares(-10)).rejects.toThrow(/meta/i);
  });
});
