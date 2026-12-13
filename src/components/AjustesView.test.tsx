import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import {
  openSemestraDatabase,
  STORE_META,
  transactionComplete,
} from '@/storage/indexeddb-adapter';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider, TEMA_STORAGE_KEY } from '@/context/SemestraProvider';
import { MotionProvider } from './MotionProvider';
import { AjustesView } from './AjustesView';
import { OnboardingView } from './OnboardingView';

vi.mock('next/navigation', () => ({
  usePathname: () => '/ajustes',
  useRouter: () => ({ push: vi.fn() }),
}));

beforeEach(() => {
  document.documentElement.classList.remove('dark');
  window.localStorage.clear();
});

async function renderAjustesComDemo(dbName: string) {
  const idb = new IDBFactory();
  const repository = createSemestraRepository({ indexedDB: idb, dbName });
  await repository.carregarDadosDemonstracao();

  const utils = render(
    <MotionProvider>
      <SemestraProvider repository={repository}>
        <AjustesView />
      </SemestraProvider>
    </MotionProvider>,
  );

  // Aguarda carregamento do curso no formulário
  await screen.findByDisplayValue('Universidade Federal Fluminense');
  return { ...utils, repository, idb };
}

describe('AjustesView — Meu Curso, Semestre Ativo, Tema, Backup JSON e Reset', () => {
  it('edita dados do Curso e Regras de Aprovação salvando no IndexedDB', async () => {
    const user = userEvent.setup();
    const { repository } = await renderAjustesComDemo('ui-ajustes-curso');

    const faculdadeInput = screen.getByLabelText(/Nome da faculdade/i);
    await user.clear(faculdadeInput);
    await user.type(faculdadeInput, 'UFRJ');

    const cursoInput = screen.getByLabelText(/Nome do curso/i);
    await user.clear(cursoInput);
    await user.type(cursoInput, 'Ciência da Computação');

    const inicioInput = screen.getByLabelText(/Início do curso/i);
    fireEvent.change(inicioInput, { target: { value: '2024-03-01' } });

    const terminoInput = screen.getByLabelText(/Previsão de término/i);
    fireEvent.change(terminoInput, { target: { value: '2028-12-15' } });

    const cargaInput = screen.getByLabelText(/Carga horária total/i);
    await user.clear(cargaInput);
    await user.type(cargaInput, '3600');

    const faltasInput = screen.getByLabelText(/Limite de faltas/i);
    await user.clear(faltasInput);
    await user.type(faltasInput, '20');

    const mediaDiretaInput = screen.getByLabelText(/Média direta/i);
    await user.clear(mediaDiretaInput);
    await user.type(mediaDiretaInput, '7');

    const faixaVsMinInput = screen.getByLabelText(/Mínimo para VS/i);
    await user.clear(faixaVsMinInput);
    await user.type(faixaVsMinInput, '5');

    const notaMinimaVsInput = screen.getByLabelText(/Nota mínima na VS/i);
    await user.clear(notaMinimaVsInput);
    await user.type(notaMinimaVsInput, '6');

    await user.click(screen.getByRole('button', { name: /Salvar configurações/i }));

    expect(await screen.findByText(/Configurações do Curso salvas/i)).toBeInTheDocument();

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      expect(persisted.curso).toMatchObject({
        faculdade: 'UFRJ',
        nome: 'Ciência da Computação',
        inicioCurso: '2024-03-01',
        previsaoTermino: '2028-12-15',
        cargaHorariaTotal: 3600,
        limiteFaltasPercentual: 20,
        regrasAprovacao: {
          mediaDireta: 7,
          faixaVsMin: 5,
          notaMinimaVs: 6,
        },
      });
    });
  });

  it('configura Meta de horas complementares (h) em Meu Curso salvando no IndexedDB', async () => {
    const user = userEvent.setup();
    const { repository } = await renderAjustesComDemo('ui-ajustes-meta-comp');

    const metaInput = screen.getByLabelText(/Meta de horas complementares/i);
    await user.clear(metaInput);
    await user.type(metaInput, '200');

    await user.click(screen.getByRole('button', { name: /Salvar configurações/i }));

    expect(await screen.findByText(/Configurações do Curso salvas/i)).toBeInTheDocument();

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      expect(persisted.curso?.metaHorasComplementares).toBe(200);
    });
  });

  it('organiza Ajustes no layout enxuto (meu curso, aparência & dados, novidades) sem o card de edição do Semestre ativo', async () => {
    await renderAjustesComDemo('ui-ajustes-layout-enxuto');

    expect(screen.getByRole('heading', { name: /^meu curso$/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^regras de aprovação$/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^aparência & dados$/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^novidades$/i })).toBeInTheDocument();

    // Card de Semestre ativo foi movido para Histórico & CR
    expect(screen.queryByRole('heading', { name: /^semestre ativo$/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Nome do semestre/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Salvar semestre/i })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /Fechar Semestre \/ Iniciar Novo/i }),
    ).not.toBeInTheDocument();

    // Sem bloco separado de zona de perigo
    expect(screen.queryByRole('heading', { name: /zona de perigo/i })).not.toBeInTheDocument();
  });

  it('alterna tema (Claro | Escuro) sem opção Sistema, aplicando classe dark imediatamente e persistindo no IndexedDB e localStorage', async () => {
    const user = userEvent.setup();
    const { repository } = await renderAjustesComDemo('ui-ajustes-tema');

    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(2);
    expect(screen.queryByRole('radio', { name: /Sistema/i })).not.toBeInTheDocument();

    const escuroBtn = screen.getByRole('radio', { name: /Escuro/i });
    await user.click(escuroBtn);

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem(TEMA_STORAGE_KEY)).toBe('dark');

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      expect(persisted.preferencias.tema).toBe('dark');
    });

    const claroBtn = screen.getByRole('radio', { name: /Claro/i });
    await user.click(claroBtn);

    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(window.localStorage.getItem(TEMA_STORAGE_KEY)).toBe('light');

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      expect(persisted.preferencias.tema).toBe('light');
    });
  });

  it('normaliza preferência legada "system" ao carregar Ajustes no SemestraProvider', async () => {
    const idb = new IDBFactory();
    const dbName = 'ui-ajustes-legacy-system-theme';
    const repository = createSemestraRepository({ indexedDB: idb, dbName });
    await repository.carregarDadosDemonstracao();

    const db = await openSemestraDatabase({ indexedDB: idb, dbName });
    try {
      const tx = db.transaction([STORE_META], 'readwrite');
      tx.objectStore(STORE_META).put({
        key: 'preferencias',
        value: { tema: 'system', onboardingConcluido: true },
      });
      await transactionComplete(tx);
    } finally {
      db.close();
    }

    render(
      <MotionProvider>
        <SemestraProvider repository={repository}>
          <AjustesView />
        </SemestraProvider>
      </MotionProvider>,
    );

    await screen.findByDisplayValue('Universidade Federal Fluminense');

    const escuroBtn = screen.getByRole('radio', { name: /Escuro/i });
    expect(escuroBtn).toHaveAttribute('aria-checked', 'true');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem(TEMA_STORAGE_KEY)).toBe('dark');
  });

  it('rejeita arquivo JSON inválido com mensagem clara e restaura backup válido após resumo de confirmação', async () => {
    const user = userEvent.setup();
    const { repository } = await renderAjustesComDemo('ui-ajustes-backup');

    const fileInput = screen.getByLabelText(/Selecionar arquivo de backup JSON/i);

    // 1. Rejeita arquivo malformado
    const invalidFile = new File(['{ "schemaVersion": 99 }'], 'invalido.json', {
      type: 'application/json',
    });
    await user.upload(fileInput, invalidFile);

    expect(await screen.findByRole('alert')).toHaveTextContent(/Versão de backup não suportada/i);

    // 2. Importa backup válido via modal de confirmação comparativo
    const backupValido = {
      schemaVersion: 1,
      exportedAt: '2026-12-01T10:00:00.000Z',
      data: {
        curso: {
          faculdade: 'USP',
          nome: 'Sistemas de Informação',
          cargaHorariaTotal: 3000,
          limiteFaltasPercentual: 25,
          regrasAprovacao: { mediaDireta: 5, faixaVsMin: 3, notaMinimaVs: 5 },
        },
        preferencias: { tema: 'light', onboardingConcluido: true },
        semestres: [
          {
            id: 'sem_usp_1',
            nome: '2027.1',
            dataInicio: '2027-02-20',
            dataFim: '2027-07-05',
            ativo: true,
            arquivado: false,
            criadoEm: '2027-02-01T00:00:00.000Z',
          },
        ],
        materias: [
          {
            id: 'mat_usp_1',
            semestreId: 'sem_usp_1',
            nome: 'Banco de Dados Avançado',
            icone: 'database',
            cargaHoraria: 60,
            limiteFaltasPercentual: 25,
            modoMedia: 'simples',
            situacao: 'Em curso',
            encontros: [],
            avaliacoes: [],
            trabalhos: [],
            faltas: [],
            tarefas: [],
          },
        ],
      },
    };

    const validFile = new File([JSON.stringify(backupValido)], 'backup-usp.json', {
      type: 'application/json',
    });
    await user.upload(fileInput, validFile);

    const dialog = await screen.findByRole('dialog', { name: /Confirmar restauração de backup/i });
    expect(dialog).toBeInTheDocument();
    expect(dialog).toHaveTextContent(/Sistemas de Informação/i);

    // Desmarca backup automático para não acionar download de blob no JSDOM
    const autoBackupCheckbox = screen.getByRole('checkbox', {
      name: /Baixar backup automático do estado atual/i,
    });
    expect(autoBackupCheckbox).toBeChecked();
    await user.click(autoBackupCheckbox);

    await user.click(screen.getByRole('button', { name: /Confirmar restauração/i }));

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      expect(persisted.curso?.faculdade).toBe('USP');
      expect(persisted.curso?.nome).toBe('Sistemas de Informação');
      expect(persisted.semestres).toHaveLength(1);
      expect(persisted.materias).toHaveLength(1);
      expect(persisted.materias[0].nome).toBe('Banco de Dados Avançado');
    });
  });

  it('exibe resumo de armazenamento local e limpa todos os dados após confirmação explícita', async () => {
    const user = userEvent.setup();
    const { repository } = await renderAjustesComDemo('ui-ajustes-reset');

    expect(screen.getByText(/matérias/i)).toBeInTheDocument();
    expect(screen.getByText(/semestres/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Limpar todos os dados/i }));

    const dialog = await screen.findByRole('dialog', { name: /Limpar todos os dados locais/i });
    expect(dialog).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Confirmar exclusão/i }));

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      expect(persisted.curso).toBeNull();
      expect(persisted.semestres).toEqual([]);
      expect(persisted.materias).toEqual([]);
      expect(persisted.preferencias.onboardingConcluido).toBe(false);
    });
  });

  it('no Onboarding, valida backup JSON e exige confirmação antes de restaurar', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-onboarding-backup' });

    render(
      <MotionProvider>
        <SemestraProvider repository={repository}>
          <OnboardingView />
        </SemestraProvider>
      </MotionProvider>,
    );

    const fileInput = await screen.findByLabelText(/Selecionar arquivo de backup JSON/i);

    const invalidFile = new File(['not-json'], 'quebrado.json', { type: 'application/json' });
    await user.upload(fileInput, invalidFile);
    expect(await screen.findByRole('alert')).toBeInTheDocument();

    const backupValido = {
      schemaVersion: 1,
      exportedAt: '2026-12-01T10:00:00.000Z',
      data: {
        curso: {
          faculdade: 'UNICAMP',
          nome: 'Engenharia de Computação',
          cargaHorariaTotal: 3600,
          limiteFaltasPercentual: 25,
          regrasAprovacao: { mediaDireta: 5, faixaVsMin: 2.5, notaMinimaVs: 5 },
        },
        preferencias: { tema: 'system', onboardingConcluido: true },
        semestres: [
          {
            id: 'sem_uni',
            nome: '2026.2',
            dataInicio: '2026-08-01',
            dataFim: '2026-12-10',
            ativo: true,
            arquivado: false,
            criadoEm: '2026-08-01T00:00:00.000Z',
          },
        ],
        materias: [],
      },
    };

    const validFile = new File([JSON.stringify(backupValido)], 'unicamp.json', {
      type: 'application/json',
    });
    await user.upload(fileInput, validFile);

    const dialog = await screen.findByRole('dialog', { name: /Confirmar restauração de backup/i });
    expect(dialog).toHaveTextContent(/Engenharia de Computação/i);

    await user.click(screen.getByRole('button', { name: /Confirmar restauração/i }));

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      expect(persisted.curso?.faculdade).toBe('UNICAMP');
      expect(persisted.preferencias.onboardingConcluido).toBe(true);
    });
  });

  it('omite controles adiados de regras multi-universidade (fórmula do CR, prova final, rótulos e toggles VR/VS)', async () => {
    await renderAjustesComDemo('ui-ajustes-scope-guardrail');

    expect(screen.queryByRole('heading', { level: 1 })).not.toBeInTheDocument();
    expect(screen.queryByText(/fórmula do cr/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/ponderado por carga horária/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/fórmula da prova final/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/média com a final/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/usar prova substitutiva/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/usar prova final/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('switch')).not.toBeInTheDocument();
  });

  it('restaura backup v2 com metaHorasComplementares, matrizCurricular e atividadesComplementares', async () => {
    const user = userEvent.setup();
    const { repository } = await renderAjustesComDemo('ui-ajustes-backup-v2');

    const fileInput = screen.getByLabelText(/Selecionar arquivo de backup JSON/i);

    const backupV2 = {
      schemaVersion: 2,
      exportedAt: '2026-12-05T12:00:00.000Z',
      data: {
        curso: {
          faculdade: 'UFMG',
          nome: 'Ciência da Computação',
          cargaHorariaTotal: 3200,
          metaHorasComplementares: 180,
          limiteFaltasPercentual: 25,
          regrasAprovacao: { mediaDireta: 6, faixaVsMin: 4, notaMinimaVs: 6 },
        },
        preferencias: { tema: 'dark', onboardingConcluido: true },
        semestres: [
          {
            id: 'sem_ufmg_1',
            nome: '2026.2',
            dataInicio: '2026-08-03',
            dataFim: '2026-12-12',
            ativo: true,
            arquivado: false,
            criadoEm: '2026-08-01T00:00:00.000Z',
          },
        ],
        materias: [],
        matrizCurricular: {
          origem: 'manual',
          periodos: [{ numero: 1, nome: '1º Período' }],
          itens: [
            {
              id: 'item_alg',
              nome: 'Algoritmos I',
              cargaHoraria: 60,
              periodo: 1,
              optativa: false,
              preRequisitos: [],
              planejada: false,
            },
          ],
          atualizadaEm: '2026-08-01T00:00:00.000Z',
        },
        atividadesComplementares: [
          {
            id: 'ativ_1',
            titulo: 'Semana da Computação',
            categoria: 'Evento',
            horas: 20,
            criadoEm: '2026-09-10T00:00:00.000Z',
          },
        ],
      },
    };

    const validFile = new File([JSON.stringify(backupV2)], 'backup-v2.json', {
      type: 'application/json',
    });
    await user.upload(fileInput, validFile);

    const dialog = await screen.findByRole('dialog', { name: /Confirmar restauração de backup/i });
    expect(dialog).toHaveTextContent(/Ciência da Computação/i);

    const autoBackupCheckbox = screen.getByRole('checkbox', {
      name: /Baixar backup automático do estado atual/i,
    });
    await user.click(autoBackupCheckbox);
    await user.click(screen.getByRole('button', { name: /Confirmar restauração/i }));

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      expect(persisted.curso?.faculdade).toBe('UFMG');
      expect(persisted.curso?.metaHorasComplementares).toBe(180);
      expect(persisted.matrizCurricular?.itens).toHaveLength(1);
      expect(persisted.atividadesComplementares).toHaveLength(1);
    });
  });

  it('no Onboarding, valida campos obrigatórios e conclui configuração inicial salvando no IndexedDB', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-onboarding-submit' });

    render(
      <MotionProvider>
        <SemestraProvider repository={repository}>
          <OnboardingView />
        </SemestraProvider>
      </MotionProvider>,
    );

    const faculdadeInput = await screen.findByLabelText(/faculdade/i);
    await user.type(faculdadeInput, 'UFF');
    await user.type(screen.getByLabelText(/^curso$/i), 'Engenharia de Software');

    await user.click(screen.getByRole('button', { name: /continuar/i }));
    await user.click(await screen.findByRole('button', { name: /Adicionar matérias depois/i }));
    await user.click(screen.getByRole('button', { name: /começar semestre/i }));

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      expect(persisted.curso?.faculdade).toBe('UFF');
      expect(persisted.curso?.nome).toBe('Engenharia de Software');
      expect(persisted.preferencias.onboardingConcluido).toBe(true);
    });
  });
});
