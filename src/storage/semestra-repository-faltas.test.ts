import { describe, it, expect } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from './semestra-repository';
import { calcularResumoFaltas } from '@/domain/faltas';

describe('SemestraRepository — Controle de Faltas em Horas (IndexedDB)', () => {
  it('registra, edita e desfaz Faltas datadas e transita automaticamente para Reprovado por falta ao exceder o limite', async () => {
    const idb = new IDBFactory();
    const repo = createSemestraRepository({ indexedDB: idb, dbName: 'semestra-test-faltas-crud' });

    const inicial = await repo.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });
    const semestreId = inicial.semestres[0].id;

    // 60h com 25% = limite de 15h
    const materia = await repo.criarMateria({
      semestreId,
      nome: 'Estruturas de Dados II',
      icone: 'account_tree',
      cargaHoraria: 60,
      limiteFaltasPercentual: 25,
      modoMedia: 'simples',
      encontros: [{ diaSemana: 3, horarioInicio: '08:00', duracaoHoras: 4 }],
    });

    // Registra 8h -> dentro do limite
    const r1 = await repo.registrarFalta(materia.id, {
      data: '2026-10-07',
      horas: 8,
      observacao: 'Viagem acadêmica',
    });
    expect(r1.falta.id).toBeTruthy();
    expect(r1.falta.observacao).toBe('Viagem acadêmica');
    expect(r1.materia.situacao).toBe('Em curso');
    expect(calcularResumoFaltas(r1.materia).horasFaltadas).toBe(8);

    // Registra mais 8h (total 16h > 15h) -> Reprovado por falta
    const r2 = await repo.registrarFalta(materia.id, {
      data: '2026-10-14',
      horas: 8,
      encontroId: materia.encontros[0].id,
    });
    expect(r2.materia.situacao).toBe('Reprovado por falta');
    expect(calcularResumoFaltas(r2.materia).estourado).toBe(true);

    // Confirma persistência real reabrindo repositório
    const repoReaberto = createSemestraRepository({
      indexedDB: idb,
      dbName: 'semestra-test-faltas-crud',
    });
    const recarregado = await repoReaberto.carregarEstado();
    const matPersistida = recarregado.materias.find((m) => m.id === materia.id)!;
    expect(matPersistida.situacao).toBe('Reprovado por falta');
    expect(matPersistida.faltas).toHaveLength(2);

    // Edita a segunda falta reduzindo de 8h para 4h (total 12h <= 15h) -> reverte para Em curso
    const aposEdicao = await repoReaberto.atualizarFalta(materia.id, r2.falta.id, {
      horas: 4,
      observacao: 'Faltei apenas um bloco',
    });
    expect(aposEdicao.situacao).toBe('Em curso');
    expect(calcularResumoFaltas(aposEdicao).horasFaltadas).toBe(12);
    expect(aposEdicao.faltas.find((f) => f.id === r2.falta.id)?.observacao).toBe(
      'Faltei apenas um bloco',
    );

    // Desfaz a primeira falta (8h) -> restam apenas 4h
    const aposRemocao = await repoReaberto.removerFalta(materia.id, r1.falta.id);
    expect(aposRemocao.faltas).toHaveLength(1);
    expect(calcularResumoFaltas(aposRemocao).horasFaltadas).toBe(4);
  });

  it('registra e desfaz Faltas em lote (Faltei o dia todo) em múltiplas Matérias atomicamente', async () => {
    const idb = new IDBFactory();
    const repo = createSemestraRepository({ indexedDB: idb, dbName: 'semestra-test-faltas-lote' });

    const inicial = await repo.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });
    const semestreId = inicial.semestres[0].id;

    // Matéria 1: 30h * 25% = 7.5h limite, encontro de 8h -> vai estourar!
    const m1 = await repo.criarMateria({
      semestreId,
      nome: 'Laboratório Intensivo',
      icone: 'science',
      cargaHoraria: 30,
      limiteFaltasPercentual: 25,
      modoMedia: 'simples',
      encontros: [{ diaSemana: 3, horarioInicio: '08:00', duracaoHoras: 8 }],
    });

    // Matéria 2: 60h * 25% = 15h limite, encontro de 4h
    const m2 = await repo.criarMateria({
      semestreId,
      nome: 'Redes de Computadores',
      icone: 'lan',
      cargaHoraria: 60,
      limiteFaltasPercentual: 25,
      modoMedia: 'simples',
      encontros: [{ diaSemana: 3, horarioInicio: '14:00', duracaoHoras: 4 }],
    });

    const criadas = await repo.registrarFaltasEmLote([
      {
        materiaId: m1.id,
        falta: { data: '2026-12-02', horas: 8, encontroId: m1.encontros[0].id },
      },
      {
        materiaId: m2.id,
        falta: { data: '2026-12-02', horas: 4, encontroId: m2.encontros[0].id },
      },
    ]);

    expect(criadas).toHaveLength(2);

    let estado = await repo.carregarEstado();
    expect(estado.materias.find((m) => m.id === m1.id)?.situacao).toBe('Reprovado por falta');
    expect(estado.materias.find((m) => m.id === m2.id)?.situacao).toBe('Em curso');
    expect(estado.materias.find((m) => m.id === m2.id)?.faltas).toHaveLength(1);

    // Desfaz o lote inteiro
    await repo.removerFaltasEmLote(
      criadas.map((item) => ({ materiaId: item.materiaId, faltaId: item.falta.id })),
    );

    estado = await repo.carregarEstado();
    expect(estado.materias.find((m) => m.id === m1.id)?.situacao).toBe('Em curso');
    expect(estado.materias.find((m) => m.id === m1.id)?.faltas).toHaveLength(0);
    expect(estado.materias.find((m) => m.id === m2.id)?.faltas).toHaveLength(0);
  });
});
