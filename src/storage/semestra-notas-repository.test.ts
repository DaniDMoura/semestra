import { describe, it, expect } from 'vitest';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from './semestra-repository';
import { calcularCR, calcularMediaFinalMateria } from '@/domain/notas';

async function criarRepoComMateria(dbName: string, modoMedia: 'simples' | 'ponderada' = 'simples') {
  const idb = new IDBFactory();
  const repo = createSemestraRepository({ indexedDB: idb, dbName });
  const estado = await repo.salvarOnboarding({
    faculdade: 'Universidade Federal Fluminense',
    nomeCurso: 'Engenharia de Software',
    cargaHorariaTotal: 3200,
    semestreNome: '2026.2',
    semestreInicio: '2026-08-10',
    semestreFim: '2026-12-18',
  });
  const semestreId = estado.semestres[0].id;
  const materia = await repo.criarMateria({
    semestreId,
    nome: 'Estruturas de Dados II',
    icone: 'account_tree',
    cargaHoraria: 60,
    limiteFaltasPercentual: 25,
    modoMedia,
    encontros: [],
  });
  return { repo, semestreId, materia };
}

describe('Repositório Local-First — Avaliações, Trabalhos, VR e VS', () => {
  it('persiste CRUD de Avaliações e Trabalhos (vinculados e independentes) e recalcula média/situação', async () => {
    const { repo, materia } = await criarRepoComMateria('test-notas-crud', 'ponderada');

    // Criar P1 (peso 40, nota 5.0) e P2 (peso 60, nota null)
    let atual = await repo.salvarAvaliacao(materia.id, {
      titulo: 'P1',
      data: '2026-10-05',
      peso: 40,
      notaMax: 10,
      nota: 5.0,
    });
    const p1Id = atual.avaliacoes[0].id;

    atual = await repo.salvarAvaliacao(materia.id, {
      titulo: 'P2',
      data: '2026-12-08',
      peso: 60,
      notaMax: 10,
      nota: null,
    });
    const p2Id = atual.avaliacoes[1].id;
    expect(atual.situacao).toBe('Em curso');

    // Adicionar Trabalho vinculado à P1 (+1.5 -> P1 vira 6.5)
    atual = await repo.salvarTrabalho(materia.id, {
      titulo: 'Lista 1',
      avaliacaoVinculadaId: p1Id,
      notaMax: 2,
      nota: 1.5,
    });
    const t1Id = atual.trabalhos[0].id;

    // Lançar nota da P2 (7.0) -> (6.5*40 + 7.0*60) / 100 = 6.8 -> Aprovado
    atual = await repo.salvarAvaliacao(
      materia.id,
      { titulo: 'P2', data: '2026-12-08', peso: 60, notaMax: 10, nota: 7.0 },
      p2Id,
    );
    expect(calcularMediaFinalMateria(atual)).toBeCloseTo(6.8, 2);
    expect(atual.situacao).toBe('Aprovado');

    // Editar Trabalho vinculado para 0.5 e remover depois
    atual = await repo.salvarTrabalho(
      materia.id,
      { titulo: 'Lista 1 (revisada)', avaliacaoVinculadaId: p1Id, notaMax: 2, nota: 0.5 },
      t1Id,
    );
    expect(atual.trabalhos[0].titulo).toBe('Lista 1 (revisada)');

    atual = await repo.excluirTrabalho(materia.id, t1Id);
    expect(atual.trabalhos).toHaveLength(0);

    // Excluir P2 e verificar persistência em IndexedDB
    atual = await repo.excluirAvaliacao(materia.id, p2Id);
    const recarregado = await repo.carregarEstado();
    const matSalva = recarregado.materias.find((m) => m.id === materia.id)!;
    expect(matSalva.avaliacoes).toHaveLength(1);
    expect(matSalva.avaliacoes[0].id).toBe(p1Id);
  });

  it('permite marcar 1 Avaliação com VR por Matéria, substitui sua nota e limpa ao remover', async () => {
    const { repo, materia } = await criarRepoComMateria('test-notas-vr', 'simples');

    let atual = await repo.salvarAvaliacao(materia.id, { titulo: 'P1', notaMax: 10, nota: null });
    const p1Id = atual.avaliacoes[0].id;
    atual = await repo.salvarAvaliacao(materia.id, { titulo: 'P2', notaMax: 10, nota: 5.0 });
    const p2Id = atual.avaliacoes[1].id;

    // Marca P1 como faltada/substituída pela VR com nota 7.0 -> média (7 + 5)/2 = 6.0 -> Aprovado
    atual = await repo.definirVR(materia.id, { avaliacaoSubstituidaId: p1Id, nota: 7.0 });
    expect(atual.vr?.avaliacaoSubstituidaId).toBe(p1Id);
    expect(atual.avaliacoes.find((a) => a.id === p1Id)?.faltou).toBe(true);
    expect(atual.avaliacoes.find((a) => a.id === p2Id)?.faltou).toBe(false);
    expect(calcularMediaFinalMateria(atual)).toBeCloseTo(6.0, 2);
    expect(atual.situacao).toBe('Aprovado');

    // Trocar VR para P2 substitui a anterior (mantém limite de 1 por Matéria)
    atual = await repo.definirVR(materia.id, { avaliacaoSubstituidaId: p2Id, nota: 8.0 });
    expect(atual.vr?.avaliacaoSubstituidaId).toBe(p2Id);
    expect(atual.avaliacoes.find((a) => a.id === p1Id)?.faltou).toBe(false);
    expect(atual.avaliacoes.find((a) => a.id === p2Id)?.faltou).toBe(true);

    // Remover VR limpa o vínculo
    atual = await repo.definirVR(materia.id, null);
    expect(atual.vr).toBeNull();
    expect(atual.avaliacoes.every((a) => !a.faltou)).toBe(true);
  });

  it('registra VS fechando em 6,0 quando >= 6,0 e atualiza CR Projetado', async () => {
    const { repo, semestreId, materia } = await criarRepoComMateria('test-notas-vs', 'simples');

    await repo.salvarAvaliacao(materia.id, { titulo: 'P1', notaMax: 10, nota: 4.5 });
    let atual = await repo.salvarAvaliacao(materia.id, { titulo: 'P2', notaMax: 10, nota: 5.5 });
    expect(atual.situacao).toBe('Em VS');

    // Lança VS = 7.8 -> fecha em 6.0 e situação Aprovado via VS
    atual = await repo.definirVS(materia.id, { nota: 7.8 });
    expect(atual.situacao).toBe('Aprovado via VS');
    expect(calcularMediaFinalMateria(atual)).toBe(6.0);

    const estado = await repo.carregarEstado();
    const cr = calcularCR(estado.materias, semestreId);
    expect(cr.crProjetado).toBeCloseTo(6.0, 2);

    // Altera VS para 5.2 -> Reprovado por nota
    atual = await repo.definirVS(materia.id, { nota: 5.2 });
    expect(atual.situacao).toBe('Reprovado por nota');
    expect(calcularMediaFinalMateria(atual)).toBeCloseTo(5.0, 2);
  });
});
