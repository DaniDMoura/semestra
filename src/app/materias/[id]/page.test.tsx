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

    const abaFaltas = await screen.findByRole('tab', { name: 'faltas' });
    expect(abaFaltas).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'notas' })).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('heading', { name: 'consumo de faltas' })).toBeInTheDocument();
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

    const abaNotas = await screen.findByRole('tab', { name: 'notas' });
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

    // Alterna para faltas e depois para tarefas & info (sub-abas e headings em lowercase)
    await user.click(screen.getByRole('tab', { name: 'faltas' }));
    expect(await screen.findByRole('heading', { name: 'consumo de faltas' })).toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'tarefas & info' }));
    expect(await screen.findByRole('heading', { name: 'checklist da matéria' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'encontros semanais' })).toBeInTheDocument();
  });

  it('exibe topo aberto com encontros resumidos, situação em texto limpo e pill tátil registrar falta integrado à persistência', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-detalhe-pill-tactile',
    });
    await repository.carregarDadosDemonstracao();

    // mat_demo_ed2: Seg e Qua · 08:00 · Bloco B, Sala 304 · 60h; 8h / 15h; Em VS; encontros de 2h
    render(
      <MotionProvider>
        <SemestraProvider repository={repository}>
          <DetalheMateriaPage />
        </SemestraProvider>
      </MotionProvider>,
    );

    expect(await screen.findByRole('heading', { name: 'Estruturas de Dados II' })).toBeInTheDocument();
    expect(screen.getByText(/Seg e Qua · 08:00/i)).toBeInTheDocument();

    const situacaoEl = screen.getByText('Em VS');
    expect(situacaoEl.className).toContain('text-danger');
    expect(situacaoEl.className).not.toContain('bg-');

    const statusStrip = screen.getByRole('region', { name: /Resumo da Matéria/i });
    expect(statusStrip).toHaveTextContent('8h / 15h');

    const pillFalta = screen.getByRole('region', { name: /Registro rápido de falta/i });
    expect(pillFalta).toHaveTextContent(/registrar falta/i);
    expect(pillFalta).toHaveTextContent(/1 encontro = 2h/i);

    // Clicar em + registra uma falta de 2h (8h -> 10h)
    await user.click(within(pillFalta).getByRole('button', { name: /Registrar falta de 2h/i }));
    expect(await within(statusStrip).findByText('10h / 15h')).toBeInTheDocument();

    // Clicar em − desfaz a última falta (10h -> 8h)
    await user.click(within(pillFalta).getByRole('button', { name: /Desfazer última falta/i }));
    expect(await within(statusStrip).findByText('8h / 15h')).toBeInTheDocument();
  });
});
