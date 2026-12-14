import { describe, it, expect } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider, useSemestra } from '@/context/SemestraProvider';
import { MateriaTarefasInfoTab } from './MateriaTarefasInfoTab';

function Harness({ materiaId }: { materiaId: string }) {
  const { state, loading } = useSemestra();
  if (loading) return null;
  const materia = state.materias.find((m) => m.id === materiaId);
  if (!materia) return null;
  return <MateriaTarefasInfoTab materia={materia} />;
}

describe('MateriaTarefasInfoTab — Checklist de Tarefas e Informações da Matéria', () => {
  it('permite criar, marcar/desmarcar e excluir Tarefas com data opcional vinculadas à Matéria', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-test-tarefas-materia',
    });
    await repository.carregarDadosDemonstracao();

    render(
      <SemestraProvider repository={repository}>
        <Harness materiaId="mat_demo_ed2" />
      </SemestraProvider>,
    );

    // Tarefa existente no demo
    const checkboxExistente = await screen.findByRole('checkbox', {
      name: /Lista de árvores balanceadas/i,
    });
    expect(checkboxExistente).not.toBeChecked();

    // Cria nova tarefa com data
    const inputTitulo = screen.getByLabelText(/Nova tarefa/i);
    const inputData = screen.getByLabelText(/Data opcional/i);
    await user.type(inputTitulo, 'Revisar complexidade de grafos');
    await user.type(inputData, '2026-12-07');
    await user.click(screen.getByRole('button', { name: /Adicionar tarefa/i }));

    const checkboxNova = await screen.findByRole('checkbox', {
      name: /Revisar complexidade de grafos/i,
    });
    expect(checkboxNova).not.toBeChecked();
    expect(screen.getByText('07/12')).toBeInTheDocument();

    // Marca como concluída
    await user.click(checkboxNova);
    await waitFor(() => {
      expect(
        screen.getByRole('checkbox', { name: /Revisar complexidade de grafos/i }),
      ).toBeChecked();
    });

    // Desmarca
    await user.click(screen.getByRole('checkbox', { name: /Revisar complexidade de grafos/i }));
    await waitFor(() => {
      expect(
        screen.getByRole('checkbox', { name: /Revisar complexidade de grafos/i }),
      ).not.toBeChecked();
    });

    // Ação de excluir fica oculta até tocar no item
    expect(
      screen.queryByRole('button', { name: /Excluir tarefa Revisar complexidade de grafos/i }),
    ).not.toBeInTheDocument();

    // Toca na tarefa para abrir ações e exclui
    await user.click(screen.getByRole('button', { name: /Revisar complexidade de grafos/i }));
    await user.click(
      screen.getByRole('button', { name: /Excluir tarefa Revisar complexidade de grafos/i }),
    );
    await waitFor(() => {
      expect(
        screen.queryByRole('checkbox', { name: /Revisar complexidade de grafos/i }),
      ).not.toBeInTheDocument();
    });

    // Verifica informações da matéria e encontros semanais (heading em lowercase)
    expect(screen.getByRole('heading', { name: 'encontros semanais' })).toBeInTheDocument();
    expect(screen.getByText('Segunda')).toBeInTheDocument();
    expect(screen.getByText('Quarta')).toBeInTheDocument();
  });
});
