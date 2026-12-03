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

  it('reverte Reprovado por falta para a situação real pelas notas (Aprovado / Em VS) ao desfazer falta e recalcula ao mudar modoMedia', async () => {
    const idb = new IDBFactory();
    const repo = createSemestraRepository({
      indexedDB: idb,
      dbName: 'semestra-test-faltas-preserva-notas',
    });

    const inicial = await repo.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });
    const semestreId = inicial.semestres[0].id;

    // Matéria 1: Aprovada por notas (P1=8, P2=8)
    const mAprovada = await repo.criarMateria({
      semestreId,
      nome: 'Banco de Dados',
      icone: 'database',
      cargaHoraria: 60,
      limiteFaltasPercentual: 25, // 15h
      modoMedia: 'simples',
      encontros: [],
    });
    await repo.salvarAvaliacao(mAprovada.id, { titulo: 'P1', notaMax: 10, nota: 8.0 });
    const mAprovadaDepois = await repo.salvarAvaliacao(mAprovada.id, {
      titulo: 'P2',
      notaMax: 10,
      nota: 8.0,
    });
    expect(mAprovadaDepois.situacao).toBe('Aprovado');

    // Estoura falta (16h > 15h) -> Reprovado por falta
    const faltaEstouro = await repo.registrarFalta(mAprovada.id, {
      data: '2026-11-10',
      horas: 16,
    });
    expect(faltaEstouro.materia.situacao).toBe('Reprovado por falta');

    // Desfaz falta -> volta para Aprovado (e não 'Em curso')
    const aposRemover = await repo.removerFalta(mAprovada.id, faltaEstouro.falta.id);
    expect(aposRemover.situacao).toBe('Aprovado');

    // Matéria 2: Em VS por notas (P1=5, P2=5 -> média 5.0)
    const mVs = await repo.criarMateria({
      semestreId,
      nome: 'Redes',
      icone: 'lan',
      cargaHoraria: 60,
      limiteFaltasPercentual: 25, // 15h
      modoMedia: 'simples',
      encontros: [],
    });
    await repo.salvarAvaliacao(mVs.id, { titulo: 'P1', peso: 70, notaMax: 10, nota: 5.0 });
    const mVsDepois = await repo.salvarAvaliacao(mVs.id, {
      titulo: 'P2',
      peso: 30,
      notaMax: 10,
      nota: 5.0,
    });
    expect(mVsDepois.situacao).toBe('Em VS');

    // Estoura em lote e desfaz em lote -> volta para Em VS
    const lote = await repo.registrarFaltasEmLote([
      { materiaId: mVs.id, falta: { data: '2026-11-12', horas: 16 } },
    ]);
    let estado = await repo.carregarEstado();
    expect(estado.materias.find((m) => m.id === mVs.id)?.situacao).toBe('Reprovado por falta');

    await repo.removerFaltasEmLote([{ materiaId: mVs.id, faltaId: lote[0].falta.id }]);
    estado = await repo.carregarEstado();
    expect(estado.materias.find((m) => m.id === mVs.id)?.situacao).toBe('Em VS');

    // Atualiza P2 para 7.0 -> em média simples (5+7)/2 = 6.0 (Aprovado)
    const mSimplesAprovada = await repo.salvarAvaliacao(
      mVs.id,
      { titulo: 'P2', peso: 30, notaMax: 10, nota: 7.0 },
      mVsDepois.avaliacoes[1].id,
    );
    expect(mSimplesAprovada.situacao).toBe('Aprovado');

    // Muda modoMedia para ponderada -> (5*70 + 7*30)/100 = 5.6 -> deve recalcular para Em VS
    const mPonderada = await repo.atualizarMateria(mVs.id, { modoMedia: 'ponderada' });
    expect(mPonderada.situacao).toBe('Em VS');
  });
});
