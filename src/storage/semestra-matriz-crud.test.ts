import { describe, it, expect } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from './semestra-repository';
import { calcularCR, calcularProgressoCurso } from '@/domain/calculations';
import { resolverItensMatriz } from '@/domain/matriz';

async function criarRepoComOnboarding(dbName: string) {
  const idb = new IDBFactory();
  const repo = createSemestraRepository({ indexedDB: idb, dbName });
  await repo.salvarOnboarding({
    faculdade: 'UFF',
    nomeCurso: 'Engenharia de Software',
    cargaHorariaTotal: 3200,
    semestreNome: '2026.2',
    semestreInicio: '2026-08-10',
    semestreFim: '2026-12-18',
  });
  return { idb, repo };
}

describe('SemestraRepository — CRUD Manual da Matriz Curricular e Cadastro Retroativo', () => {
  it('cria matriz manual a partir do estado vazio, edita/exclui períodos e itens (obrigatórios e optativas) e persiste no IndexedDB', async () => {
    const { idb, repo } = await criarRepoComOnboarding('repo-matriz-crud');

    // Inicialmente sem matriz
    let estado = await repo.carregarEstado();
    expect(estado.matrizCurricular).toBeNull();

    // Cria 1º e 2º períodos
    const m1 = await repo.criarPeriodoMatriz({ nome: 'Ciclo Básico' });
    expect(m1.origem).toBe('manual');
    expect(m1.periodos).toEqual([{ numero: 1, nome: 'Ciclo Básico' }]);

    await repo.criarPeriodoMatriz();
    await repo.atualizarPeriodoMatriz(2, { numero: 2, nome: 'Núcleo' });

    // Cria item obrigatório no 1º período, dependente no 2º período e uma Optativa
    const { item: prog1 } = await repo.criarItemMatriz({
      nome: 'Programação I',
      cargaHoraria: 60,
      periodo: 1,
      optativa: false,
      preRequisitos: [],
    });
    const { item: prog2 } = await repo.criarItemMatriz({
      nome: 'Programação II',
      cargaHoraria: 60,
      periodo: 2,
      optativa: false,
      preRequisitos: [prog1.id],
    });
    const { item: opt } = await repo.criarItemMatriz({
      nome: 'Tópicos em IA',
      cargaHoraria: 45,
      periodo: null,
      optativa: true,
      preRequisitos: [prog1.id],
    });

    // Edita item
    await repo.atualizarItemMatriz(opt.id, {
      nome: 'Inteligência Artificial',
      cargaHoraria: 60,
    });

    // Reabre repositório na mesma instância fake-indexeddb para confirmar persistência
    const repoReaberto = createSemestraRepository({ indexedDB: idb, dbName: 'repo-matriz-crud' });
    estado = await repoReaberto.carregarEstado();

    expect(estado.matrizCurricular?.periodos).toEqual([
      { numero: 1, nome: 'Ciclo Básico' },
      { numero: 2, nome: 'Núcleo' },
    ]);
    expect(estado.matrizCurricular?.itens).toHaveLength(3);
    expect(estado.matrizCurricular?.itens.find((i) => i.id === opt.id)).toMatchObject({
      nome: 'Inteligência Artificial',
      cargaHoraria: 60,
      optativa: true,
      periodo: null,
    });
    expect(estado.matrizCurricular?.itens.find((i) => i.id === prog2.id)?.preRequisitos).toEqual([
      prog1.id,
    ]);
  });

  it('impede ciclos diretos e transitivos ao editar pré-requisitos', async () => {
    const { repo } = await criarRepoComOnboarding('repo-matriz-ciclos');
    await repo.criarPeriodoMatriz();
    await repo.criarPeriodoMatriz();
    await repo.criarPeriodoMatriz();

    const { item: a } = await repo.criarItemMatriz({
      nome: 'Algoritmos',
      cargaHoraria: 60,
      periodo: 1,
      optativa: false,
      preRequisitos: [],
    });
    const { item: b } = await repo.criarItemMatriz({
      nome: 'Estruturas de Dados',
      cargaHoraria: 60,
      periodo: 2,
      optativa: false,
      preRequisitos: [a.id],
    });
    const { item: c } = await repo.criarItemMatriz({
      nome: 'Grafos',
      cargaHoraria: 60,
      periodo: 3,
      optativa: false,
      preRequisitos: [b.id],
    });

    // Ciclo direto: A -> B
    await expect(
      repo.atualizarItemMatriz(a.id, { preRequisitos: [b.id] }),
    ).rejects.toThrow(/circular/i);

    // Ciclo transitivo: A -> C (C -> B -> A)
    await expect(
      repo.atualizarItemMatriz(a.id, { preRequisitos: [c.id] }),
    ).rejects.toThrow(/circular/i);
  });

  it('excluir item da matriz limpa pré-requisitos pendentes e apenas desvincula matérias históricas sem apagá-las', async () => {
    const { repo } = await criarRepoComOnboarding('repo-matriz-delete-unlink');
    await repo.criarPeriodoMatriz();
    await repo.criarPeriodoMatriz();

    const { item: calc1 } = await repo.criarItemMatriz({
      nome: 'Cálculo I',
      cargaHoraria: 60,
      periodo: 1,
      optativa: false,
      preRequisitos: [],
    });
    const { item: calc2 } = await repo.criarItemMatriz({
      nome: 'Cálculo II',
      cargaHoraria: 60,
      periodo: 2,
      optativa: false,
      preRequisitos: [calc1.id],
    });

    // Cria matéria matriculada vinculada a calc1
    const estadoInicial = await repo.carregarEstado();
    const semestreAtivo = estadoInicial.semestres[0];
    const materiaVinculada = await repo.criarMateria({
      semestreId: semestreAtivo.id,
      itemMatrizId: calc1.id,
      nome: 'Cálculo I',
      icone: 'functions',
      cargaHoraria: 60,
      limiteFaltasPercentual: 25,
      modoMedia: 'simples',
      encontros: [],
    });

    await repo.excluirItemMatriz(calc1.id);

    const aposExclusao = await repo.carregarEstado();
    // Item removido da matriz
    expect(aposExclusao.matrizCurricular?.itens.map((i) => i.id)).toEqual([calc2.id]);
    // Referência pendente removida de calc2
    expect(aposExclusao.matrizCurricular?.itens[0].preRequisitos).toEqual([]);
    // Matéria histórica preservada, apenas desvinculada
    const materiaPreservada = aposExclusao.materias.find((m) => m.id === materiaVinculada.id);
    expect(materiaPreservada).toBeDefined();
    expect(materiaPreservada?.itemMatrizId).toBeNull();
  });

  it('marca item como Dispensado (conta horas, libera pré-requisitos, não altera CR) ou Já cursada com nota e semestre (atualiza CR)', async () => {
    const { repo } = await criarRepoComOnboarding('repo-matriz-retroativo');
    await repo.criarPeriodoMatriz();
    await repo.criarPeriodoMatriz();

    const { item: calc1 } = await repo.criarItemMatriz({
      nome: 'Cálculo I',
      cargaHoraria: 60,
      periodo: 1,
      optativa: false,
      preRequisitos: [],
    });
    const { item: prog1 } = await repo.criarItemMatriz({
      nome: 'Programação I',
      cargaHoraria: 60,
      periodo: 1,
      optativa: false,
      preRequisitos: [],
    });
    const { item: calc2 } = await repo.criarItemMatriz({
      nome: 'Cálculo II',
      cargaHoraria: 60,
      periodo: 2,
      optativa: false,
      preRequisitos: [calc1.id],
    });
    const { item: ed } = await repo.criarItemMatriz({
      nome: 'Estruturas de Dados',
      cargaHoraria: 60,
      periodo: 2,
      optativa: false,
      preRequisitos: [prog1.id],
    });

    // 1. Marca Cálculo I como Dispensado
    await repo.marcarItemMatrizConcluido(calc1.id, { modo: 'dispensado' });

    let estado = await repo.carregarEstado();
    const semestreAtivoId = estado.semestres.find((s) => s.ativo)?.id ?? null;
    expect(calcularProgressoCurso(estado.curso, estado.materias).horasConcluidas).toBe(60);
    expect(calcularCR(estado.materias, semestreAtivoId).crAtual).toBeNull();

    let resolvidos = resolverItensMatriz(estado.matrizCurricular!.itens, estado.materias);
    expect(resolvidos.get(calc1.id)?.status).toBe('concluida');
    expect(resolvidos.get(calc2.id)?.status).toBe('disponivel');
    expect(resolvidos.get(ed.id)?.status).toBe('bloqueada');

    // 2. Marca Programação I como Já cursada com nota 8.5 em 2025.1
    const res = await repo.marcarItemMatrizConcluido(prog1.id, {
      modo: 'cursada',
      notaFinal: 8.5,
      semestreNome: '2025.1',
    });
    expect(res.semestre.nome).toBe('2025.1');
    expect(res.semestre.arquivado).toBe(true);
    expect(res.materia.situacao).toBe('Aprovado');
    expect(res.materia.notaFinal).toBe(8.5);
    expect(res.materia.itemMatrizId).toBe(prog1.id);

    estado = await repo.carregarEstado();
    expect(calcularProgressoCurso(estado.curso, estado.materias).horasConcluidas).toBe(120);
    expect(calcularCR(estado.materias, semestreAtivoId).crAtual).toBeCloseTo(8.5, 2);

    resolvidos = resolverItensMatriz(estado.matrizCurricular!.itens, estado.materias);
    expect(resolvidos.get(prog1.id)?.status).toBe('concluida');
    expect(resolvidos.get(ed.id)?.status).toBe('disponivel');
  });
});
