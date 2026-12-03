import { describe, it, expect } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { calcularMediaAtual } from '@/domain/calculations';
import { createSemestraRepository } from './semestra-repository';

describe('SemestraRepository — CRUD de Tarefas e Registro Rápido de Falta', () => {
  it('cria, alterna conclusão e exclui Tarefas com data opcional sem afetar a média da Matéria', async () => {
    const idb = new IDBFactory();
    const repo = createSemestraRepository({ indexedDB: idb, dbName: 'semestra-test-tarefas' });

    const estadoInicial = await repo.carregarDadosDemonstracao();
    const materiaEd2 = estadoInicial.materias.find((m) => m.id === 'mat_demo_ed2')!;
    const mediaAntes = calcularMediaAtual(materiaEd2);

    const tarefaComData = await repo.adicionarTarefa(materiaEd2.id, {
      titulo: 'Resolver lista de grafos',
      data: '2026-12-07',
    });
    const tarefaSemData = await repo.adicionarTarefa(materiaEd2.id, {
      titulo: 'Revisar slides da aula 10',
    });

    expect(tarefaComData).toMatchObject({
      titulo: 'Resolver lista de grafos',
      data: '2026-12-07',
      concluida: false,
    });
    expect(tarefaSemData.titulo).toBe('Revisar slides da aula 10');
    expect(tarefaSemData.data).toBeUndefined();
    expect(tarefaSemData.concluida).toBe(false);

    // Alterna conclusão
    const concluida = await repo.alternarTarefa(materiaEd2.id, tarefaComData.id);
    expect(concluida.concluida).toBe(true);

    // Reabre repositório para confirmar persistência no IndexedDB
    const repoReaberto = createSemestraRepository({
      indexedDB: idb,
      dbName: 'semestra-test-tarefas',
    });
    let estado = await repoReaberto.carregarEstado();
    let matAtualizada = estado.materias.find((m) => m.id === materiaEd2.id)!;
    expect(matAtualizada.tarefas.some((t) => t.id === tarefaComData.id && t.concluida)).toBe(true);
    expect(matAtualizada.tarefas.some((t) => t.id === tarefaSemData.id && !t.concluida)).toBe(true);
    expect(calcularMediaAtual(matAtualizada)).toBe(mediaAntes);

    // Desmarca conclusão
    const desmarcada = await repoReaberto.alternarTarefa(materiaEd2.id, tarefaComData.id);
    expect(desmarcada.concluida).toBe(false);

    // Exclui tarefa
    await repoReaberto.excluirTarefa(materiaEd2.id, tarefaSemData.id);
    estado = await repoReaberto.carregarEstado();
    matAtualizada = estado.materias.find((m) => m.id === materiaEd2.id)!;
    expect(matAtualizada.tarefas.some((t) => t.id === tarefaSemData.id)).toBe(false);
    expect(matAtualizada.tarefas.some((t) => t.id === tarefaComData.id)).toBe(true);
    expect(calcularMediaAtual(matAtualizada)).toBe(mediaAntes);
  });

  it('registra e desfaz Falta em uma Matéria, atualizando Situação ao estourar limite', async () => {
    const idb = new IDBFactory();
    const repo = createSemestraRepository({ indexedDB: idb, dbName: 'semestra-test-falta-grade' });

    await repo.carregarDadosDemonstracao();
    // Redes de Computadores: 60h, limite 25% = 15h, faltas = 0h
    const { falta: falta1 } = await repo.registrarFalta('mat_demo_redes', {
      data: '2026-12-02',
      horas: 16,
      encontroId: 'enc_redes_1',
    });

    expect(falta1.id).toBeTruthy();
    expect(falta1.horas).toBe(16);

    let estado = await repo.carregarEstado();
    let redes = estado.materias.find((m) => m.id === 'mat_demo_redes')!;
    expect(redes.faltas).toHaveLength(1);
    expect(redes.situacao).toBe('Reprovado por falta');

    // Desfazer falta restaura situação real pelas notas (Redes tem P1 = 7,8 sem pendentes -> Aprovado)
    await repo.removerFalta('mat_demo_redes', falta1.id);
    estado = await repo.carregarEstado();
    redes = estado.materias.find((m) => m.id === 'mat_demo_redes')!;
    expect(redes.faltas).toHaveLength(0);
    expect(redes.situacao).toBe('Aprovado');
  });
});
