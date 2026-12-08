import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { MotionProvider } from '@/components/MotionProvider';
import DetalheMateriaPage from './page';

let mockMateriaId = 'mat_demo_ed2';
let mockTabParam: string | null = null;

vi.mock('next/navigation', () => ({
  useParams: () => ({ id: mockMateriaId }),
  useSearchParams: () => ({
    get: (key: string) => (key === 'tab' ? mockTabParam : null),
  }),
}));

describe('DetalheMateriaPage — sub-aba via query param (?tab=)', () => {
  beforeEach(() => {
    mockMateriaId = 'mat_demo_ed2';
    mockTabParam = null;
  });

  it('abre automaticamente a sub-aba Faltas quando acessado com ?tab=faltas a partir de um alerta', async () => {
    mockTabParam = 'faltas';
    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-detalhe-tab-faltas' });
    await repository.carregarDadosDemonstracao();

    render(
      <SemestraProvider repository={repository}>
        <DetalheMateriaPage />
      </SemestraProvider>,
    );

    const abaFaltas = await screen.findByRole('tab', { name: 'Faltas' });
    expect(abaFaltas).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Notas' })).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByText(/Consumo de Faltas/i)).toBeInTheDocument();
  });

  it('abre automaticamente a sub-aba Notas quando acessado com ?tab=notas', async () => {
    mockTabParam = 'notas';
    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-detalhe-tab-notas' });
    await repository.carregarDadosDemonstracao();

    render(
      <SemestraProvider repository={repository}>
        <DetalheMateriaPage />
      </SemestraProvider>,
    );

    const abaNotas = await screen.findByRole('tab', { name: 'Notas' });
    expect(abaNotas).toHaveAttribute('aria-selected', 'true');
  });

  it('exibe resumo de média com meta e barra de faltas no cabeçalho e alterna entre Notas, Faltas e Tarefas & Info', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-detalhe-stitch-v11' });
    await repository.carregarDadosDemonstracao();

    render(
      <MotionProvider>
        <SemestraProvider repository={repository}>
          <DetalheMateriaPage />
        </SemestraProvider>
      </MotionProvider>,
    );

    const statusStrip = await screen.findByRole('region', { name: /Resumo da Matéria/i });
    expect(within(statusStrip).getByText(/meta 6,0/i)).toBeInTheDocument();
    expect(within(statusStrip).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '53');

    // Alterna para Faltas e depois para Tarefas & Info
    await user.click(screen.getByRole('tab', { name: 'Faltas' }));
    expect(await screen.findByRole('region', { name: /Consumo de Faltas/i })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Tarefas & Info' }));
    expect(await screen.findByRole('region', { name: /Checklist da Matéria/i })).toBeInTheDocument();
  });
});
