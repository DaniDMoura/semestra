import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { REGRAS_APROVACAO_PADRAO, SemestraBackup } from '@/domain/types';
import { MateriaForm } from './MateriaForm';
import { CursoView } from './CursoView';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, back: vi.fn() }),
}));

async function setupComMatriz(dbName: string) {
  const idb = new IDBFactory();
  const repository = createSemestraRepository({ indexedDB: idb, dbName });

  const snapshot: SemestraBackup = {
    schemaVersion: 2,
    exportedAt: '2026-08-20T12:00:00.000Z',
    data: {
      curso: {
        faculdade: 'UFF',
        nome: 'Engenharia de Software',
        cargaHorariaTotal: 3200,
        metaHorasComplementares: 200,
        limiteFaltasPercentual: 25,
        regrasAprovacao: REGRAS_APROVACAO_PADRAO,
      },
      preferencias: { tema: 'light', onboardingConcluido: true },
      semestres: [
        {
          id: 'sem_1',
          nome: '2026.1',
          dataInicio: '2026-03-01',
          dataFim: '2026-07-10',
          ativo: false,
          arquivado: true,
          criadoEm: '2026-03-01T00:00:00.000Z',
        },
        {
          id: 'sem_2',
          nome: '2026.2',
          dataInicio: '2026-08-10',
          dataFim: '2026-12-18',
          ativo: true,
          arquivado: false,
          criadoEm: '2026-08-10T00:00:00.000Z',
        },
      ],
      materias: [
        {
          id: 'm_prog1',
          semestreId: 'sem_1',
          itemMatrizId: 'item_prog1',
          nome: 'Programação I',
          icone: 'code',
          cargaHoraria: 60,
          limiteFaltasPercentual: 25,
          modoMedia: 'simples',
          situacao: 'Aprovado',
          notaFinal: 8.5,
          encontros: [],
          avaliacoes: [],
          trabalhos: [],
          faltas: [],
          tarefas: [],
        },
      ],
      matrizCurricular: {
        origem: 'importada',
        atualizadaEm: '2026-08-20T12:00:00.000Z',
        periodos: [{ numero: 1 }, { numero: 2 }, { numero: 3 }],
        itens: [
          {
            id: 'item_prog1',
            nome: 'Programação I',
            cargaHoraria: 60,
            periodo: 1,
            optativa: false,
            preRequisitos: [],
            planejada: false,
          },
          {
            id: 'item_calc1',
            nome: 'Cálculo I',
            cargaHoraria: 80,
            periodo: 1,
            optativa: false,
            preRequisitos: [],
            planejada: false,
          },
          {
            id: 'item_ed',
            nome: 'Estrutura de Dados',
            cargaHoraria: 90,
            periodo: 2,
            optativa: false,
            preRequisitos: ['item_prog1'],
            planejada: false,
          },
          {
            id: 'item_calc2',
            nome: 'Cálculo II',
            cargaHoraria: 75,
            periodo: 3,
            optativa: false,
            preRequisitos: ['item_calc1', 'item_ed'],
            planejada: false,
          },
          {
            id: 'item_opt_ux',
            nome: 'Design de Interação',
            cargaHoraria: 45,
            periodo: null,
            optativa: true,
            preRequisitos: [],
            planejada: false,
          },
        ],
      },
      atividadesComplementares: [],
    },
  };

  await repository.importarSnapshot(snapshot);
  return { repository };
}

describe('MateriaForm + CursoView — Seletor de Item da Matriz e Soft Override', () => {
  it(
    'seleciona Item da Matriz disponível, preenche nome e carga horária, vincula itemMatrizId e reflete Em curso na aba Curso',
    async () => {
      pushMock.mockReset();
      const user = userEvent.setup({ delay: null });
    const { repository } = await setupComMatriz('ui-test-matriz-picker-link');

    const { unmount } = render(
      <SemestraProvider repository={repository}>
        <MateriaForm />
      </SemestraProvider>,
    );

    const seletor = await screen.findByLabelText(/Item da Matriz Curricular/i);
    const nomeInput = screen.getByLabelText(/Nome da matéria/i);
    expect(
      seletor.compareDocumentPosition(nomeInput) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await user.selectOptions(seletor, 'item_ed');

    expect(nomeInput).toHaveValue('Estrutura de Dados');
    expect(screen.getByLabelText(/Carga horária/i)).toHaveValue(90);

    await user.click(screen.getByRole('button', { name: /Salvar matéria/i }));

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      const criada = persisted.materias.find((m) => m.nome === 'Estrutura de Dados');
      expect(criada).toBeDefined();
      expect(criada?.itemMatrizId).toBe('item_ed');
      expect(criada?.cargaHoraria).toBe(90);
      expect(criada?.situacao).toBe('Em curso');
    });

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/'));
    unmount();

    // Verifica reflexo imediato como "Em curso" na aba Curso
    render(
      <SemestraProvider repository={repository}>
        <CursoView />
      </SemestraProvider>,
    );

    const itemTexto = await screen.findByText('Estrutura de Dados');
    const itemLi = itemTexto.closest('li');
    expect(itemLi).not.toBeNull();
    expect(within(itemLi!).getByText('em curso')).toBeInTheDocument();
    },
    15000,
  );

  it(
    'permite cadastrar uma Matéria avulsa fora da Matriz Curricular mesmo quando a Matriz existe',
    async () => {
      pushMock.mockReset();
      const user = userEvent.setup({ delay: null });
    const { repository } = await setupComMatriz('ui-test-matriz-picker-freeform');

    render(
      <SemestraProvider repository={repository}>
        <MateriaForm />
      </SemestraProvider>,
    );

    const seletor = await screen.findByLabelText(/Item da Matriz Curricular/i);
    expect(seletor).toHaveValue('');

    const nomeInput = screen.getByLabelText(/Nome da matéria/i);
    await user.type(nomeInput, 'Tópicos Especiais em IA');

    const cargaInput = screen.getByLabelText(/Carga horária/i);
    await user.clear(cargaInput);
    await user.type(cargaInput, '45');

    await user.click(screen.getByRole('button', { name: /Salvar matéria/i }));

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      const criada = persisted.materias.find((m) => m.nome === 'Tópicos Especiais em IA');
      expect(criada).toBeDefined();
      expect(criada?.itemMatrizId).toBeUndefined();
      expect(criada?.cargaHoraria).toBe(45);
      expect(criada?.situacao).toBe('Em curso');
    });

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/'));
    },
    15000,
  );

  it(
    'exibe aviso não bloqueante com pré-requisitos pendentes ao selecionar Item Bloqueado e permite confirmar a matrícula (soft override)',
    async () => {
      pushMock.mockReset();
      const user = userEvent.setup({ delay: null });
    const { repository } = await setupComMatriz('ui-test-matriz-picker-soft-override');

    const { unmount } = render(
      <SemestraProvider repository={repository}>
        <MateriaForm />
      </SemestraProvider>,
    );

    const seletor = await screen.findByLabelText(/Item da Matriz Curricular/i);
    await user.selectOptions(seletor, 'item_calc2');

    expect(screen.getByLabelText(/Nome da matéria/i)).toHaveValue('Cálculo II');
    expect(screen.getByLabelText(/Carga horária/i)).toHaveValue(75);

    // Soft warning exibindo os pré-requisitos pendentes
    const aviso = screen.getByRole('status');
    expect(aviso).toHaveTextContent(/Pré-requisitos pendentes/i);
    expect(aviso).toHaveTextContent(/Cálculo I/i);
    expect(aviso).toHaveTextContent(/Estrutura de Dados/i);

    // Botão continua habilitado (não bloqueante)
    const botaoSalvar = screen.getByRole('button', { name: /Salvar matéria/i });
    expect(botaoSalvar).toBeEnabled();

    await user.click(botaoSalvar);

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      const criada = persisted.materias.find((m) => m.nome === 'Cálculo II');
      expect(criada).toBeDefined();
      expect(criada?.itemMatrizId).toBe('item_calc2');
      expect(criada?.cargaHoraria).toBe(75);
      expect(criada?.situacao).toBe('Em curso');
    });

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/'));
    unmount();

    // Verifica reflexo imediato como "Em curso" na aba Curso
    render(
      <SemestraProvider repository={repository}>
        <CursoView />
      </SemestraProvider>,
    );

    const itemTexto = await screen.findByText('Cálculo II');
    const itemLi = itemTexto.closest('li');
    expect(itemLi).not.toBeNull();
    expect(within(itemLi!).getByText('em curso')).toBeInTheDocument();
    },
    15000,
  );

  it(
    'oculta o seletor quando não há Matriz Curricular e remove o aviso ao trocar para item disponível ou avulso',
    async () => {
      const user = userEvent.setup({ delay: null });

    // 1. Sem Matriz Curricular → seletor não aparece
    const idbSemMatriz = new IDBFactory();
    const repoSemMatriz = createSemestraRepository({
      indexedDB: idbSemMatriz,
      dbName: 'ui-test-sem-matriz',
    });
    await repoSemMatriz.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });

    const { unmount } = render(
      <SemestraProvider repository={repoSemMatriz}>
        <MateriaForm />
      </SemestraProvider>,
    );

    await screen.findByLabelText(/Nome da matéria/i);
    expect(screen.queryByLabelText(/Item da Matriz Curricular/i)).not.toBeInTheDocument();
    unmount();

    // 2. Com Matriz Curricular → alternar de Bloqueada para Disponível / avulsa limpa o aviso
    const { repository } = await setupComMatriz('ui-test-matriz-picker-clear-warning');
    render(
      <SemestraProvider repository={repository}>
        <MateriaForm />
      </SemestraProvider>,
    );

    const seletor = await screen.findByLabelText(/Item da Matriz Curricular/i);
    await user.selectOptions(seletor, 'item_calc2');
    expect(screen.getByRole('status')).toHaveTextContent(/Pré-requisitos pendentes/i);

    await user.selectOptions(seletor, 'item_ed');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();

    await user.selectOptions(seletor, 'item_calc2');
    expect(screen.getByRole('status')).toBeInTheDocument();

    await user.selectOptions(seletor, '');
    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    },
    15000,
  );
});
