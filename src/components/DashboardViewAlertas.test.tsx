import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { DashboardView } from './DashboardView';

async function criarRepositorioBase(dbName: string) {
  const idb = new IDBFactory();
  const repository = createSemestraRepository({ indexedDB: idb, dbName });
  await repository.salvarOnboarding({
    faculdade: 'Universidade Federal Fluminense',
    nomeCurso: 'Engenharia de Software',
    cargaHorariaTotal: 3200,
    semestreNome: '2026.2',
    semestreInicio: '2026-08-10',
    semestreFim: '2026-12-18',
  });
  return repository;
}

describe('DashboardView — Seção Onde focar agora', () => {
  const dataReferencia = new Date(2026, 11, 2, 9, 0); // 2026-12-02

  it('exibe estado positivo limpo quando nenhuma Matéria possui alertas', async () => {
    const repository = await criarRepositorioBase('ui-alertas-sem-alertas');
    const state = await repository.carregarEstado();
    const semId = state.semestres[0].id;

    const materia = await repository.criarMateria({
      semestreId: semId,
      nome: 'Banco de Dados',
      icone: 'database',
      cargaHoraria: 60,
      limiteFaltasPercentual: 25,
      modoMedia: 'simples',
      encontros: [{ diaSemana: 2, horarioInicio: '10:00', duracaoHoras: 2 }],
    });
    await repository.salvarAvaliacao(materia.id, {
      titulo: 'P1',
      data: '2026-10-10',
      nota: 8.5,
    });

    render(
      <SemestraProvider repository={repository}>
        <DashboardView dataReferencia={dataReferencia} />
      </SemestraProvider>,
    );

    const secao = await screen.findByRole('region', { name: /Onde focar agora/i });
    expect(within(secao).getByText(/Tudo em dia/i)).toBeInTheDocument();
    expect(within(secao).getByText(/Tudo sob controle/i)).toBeInTheDocument();
    expect(within(secao).queryAllByTestId('alerta-foco-item')).toHaveLength(0);
  });

  it('exibe contador de alertas, cards semânticos ordenados por criticidade e links para a sub-aba relevante (Faltas ou Notas)', async () => {
    const repository = await criarRepositorioBase('ui-alertas-combinados');
    const state = await repository.carregarEstado();
    const semId = state.semestres[0].id;

    // Matéria 1: Faltas estouradas (error -> tab=faltas) + P2 em 4 dias (warning -> tab=notas)
    const matSO = await repository.criarMateria({
      semestreId: semId,
      nome: 'Sistemas Operacionais',
      icone: 'lan',
      cargaHoraria: 60,
      limiteFaltasPercentual: 25, // limite 15h
      modoMedia: 'simples',
      encontros: [{ diaSemana: 1, horarioInicio: '08:00', duracaoHoras: 2 }],
    });
    await repository.registrarFalta(matSO.id, { data: '2026-11-10', horas: 16 });
    await repository.salvarAvaliacao(matSO.id, {
      titulo: 'P2',
      data: '2026-12-06',
      nota: null,
    });

    // Matéria 2: Média na zona de VS (warning -> tab=notas) + faltas críticas 80% (warning -> tab=faltas)
    const matED2 = await repository.criarMateria({
      semestreId: semId,
      nome: 'Estruturas de Dados II',
      icone: 'account_tree',
      cargaHoraria: 60,
      limiteFaltasPercentual: 25, // limite 15h
      modoMedia: 'simples',
      encontros: [{ diaSemana: 3, horarioInicio: '08:00', duracaoHoras: 2 }],
    });
    await repository.salvarAvaliacao(matED2.id, {
      titulo: 'P1',
      data: '2026-10-05',
      nota: 5.2,
    });
    await repository.registrarFalta(matED2.id, { data: '2026-11-18', horas: 12 });

    render(
      <SemestraProvider repository={repository}>
        <DashboardView dataReferencia={dataReferencia} />
      </SemestraProvider>,
    );

    const secao = await screen.findByRole('region', { name: /Onde focar agora/i });
    expect(within(secao).getByText(/4 alertas/i)).toBeInTheDocument();

    const cards = within(secao).getAllByTestId('alerta-foco-item');
    expect(cards).toHaveLength(4);

    // 1. Faltas estouradas (error) -> /materias/[id]?tab=faltas
    const link0 = within(cards[0]).getByRole('link');
    expect(link0).toHaveAttribute('href', `/materias/${matSO.id}?tab=faltas`);
    expect(link0).toHaveAttribute('data-severidade', 'error');
    expect(link0).toHaveTextContent('Sistemas Operacionais');
    expect(link0).toHaveTextContent(/Reprovado por falta/i);

    // 2. Faltas críticas (warning) -> /materias/[id]?tab=faltas
    const link1 = within(cards[1]).getByRole('link');
    expect(link1).toHaveAttribute('href', `/materias/${matED2.id}?tab=faltas`);
    expect(link1).toHaveAttribute('data-severidade', 'warning');
    expect(link1).toHaveTextContent('Estruturas de Dados II');
    expect(link1).toHaveTextContent(/80%/);

    // 3. Média em VS (warning) -> /materias/[id]?tab=notas
    const link2 = within(cards[2]).getByRole('link');
    expect(link2).toHaveAttribute('href', `/materias/${matED2.id}?tab=notas`);
    expect(link2).toHaveAttribute('data-severidade', 'warning');
    expect(link2).toHaveTextContent('Estruturas de Dados II');
    expect(link2).toHaveTextContent(/5,2/);

    // 4. Avaliação em <= 7 dias (warning) -> /materias/[id]?tab=notas
    const link3 = within(cards[3]).getByRole('link');
    expect(link3).toHaveAttribute('href', `/materias/${matSO.id}?tab=notas`);
    expect(link3).toHaveAttribute('data-severidade', 'warning');
    expect(link3).toHaveTextContent('Sistemas Operacionais');
    expect(link3).toHaveTextContent(/P2/);
  });
});
