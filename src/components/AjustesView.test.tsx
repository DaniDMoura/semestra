import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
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
  it('edita os 5 campos compactos de meu curso e Regras de Aprovação preservando datas existentes no IndexedDB', async () => {
    const user = userEvent.setup();
    const { repository } = await renderAjustesComDemo('ui-ajustes-curso');

    const estadoInicial = await repository.carregarEstado();
    expect(estadoInicial.curso?.inicioCurso).toBeTruthy();
    expect(estadoInicial.curso?.previsaoTermino).toBeTruthy();

    // Sem inputs de data na UI
    expect(screen.queryByLabelText(/Início do curso/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/Previsão de término/i)).not.toBeInTheDocument();

    // Metadado conciso v1.1 PWA (sem "Armazenamento local")
    expect(screen.getByText(/^v\d+\.\d+ PWA$/)).toBeInTheDocument();
    expect(screen.queryByText(/Armazenamento local/i)).not.toBeInTheDocument();

    const faculdadeInput = screen.getByLabelText(/^faculdade$/i);
    await user.clear(faculdadeInput);
    await user.type(faculdadeInput, 'UFRJ');

    const cursoInput = screen.getByLabelText(/^curso$/i);
    await user.clear(cursoInput);
    await user.type(cursoInput, 'Ciência da Computação');

    const cargaInput = screen.getByLabelText(/^carga horária$/i);
    expect(cargaInput).toHaveValue('3.200h');
    await user.clear(cargaInput);
    await user.type(cargaInput, '3.600h');

    const faltasInput = screen.getByLabelText(/^limite de faltas$/i);
    expect(faltasInput).toHaveValue('25%');
    await user.clear(faltasInput);
    await user.type(faltasInput, '20%');

    const mediaDiretaInput = screen.getByLabelText(/média/i);
    await user.clear(mediaDiretaInput);
    await user.type(mediaDiretaInput, '7,0');

    const faixaVsMinInput = screen.getByLabelText(/mínimo vs/i);
    await user.clear(faixaVsMinInput);
    await user.type(faixaVsMinInput, '5,0');

    const notaMinimaVsInput = screen.getByLabelText(/nota na vs/i);
    await user.clear(notaMinimaVsInput);
    await user.type(notaMinimaVsInput, '6,0');

    await user.click(screen.getByRole('button', { name: 'salvar configurações' }));

    expect(await screen.findByText(/Configurações do Curso salvas/i)).toBeInTheDocument();

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      expect(persisted.curso).toMatchObject({
        faculdade: 'UFRJ',
        nome: 'Ciência da Computação',
        inicioCurso: estadoInicial.curso?.inicioCurso,
        previsaoTermino: estadoInicial.curso?.previsaoTermino,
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

  it('configura meta de horas complementares com unidade inline h e preserva separador de milhar pt-BR (3.200h, 1.920h, 200h) no IndexedDB', async () => {
    const user = userEvent.setup();
    const { repository } = await renderAjustesComDemo('ui-ajustes-meta-comp');

    // Label sem "(h)" e valor formatado com sufixo inline "h"
    expect(screen.queryByLabelText(/meta de horas complementares \(h\)/i)).not.toBeInTheDocument();
    const metaInput = screen.getByLabelText(/^meta de horas complementares$/i);
    expect(metaInput).toHaveValue('200h');

    // Digitar valores formatados em pt-BR com ponto de milhar não pode corromper 3.200h -> 3.2
    const cargaInput = screen.getByLabelText(/^carga horária$/i);
    await user.clear(cargaInput);
    await user.type(cargaInput, '3.200h');
    await user.tab();
    expect(cargaInput).toHaveValue('3.200h');

    await user.clear(metaInput);
    await user.type(metaInput, '200h');
    await user.tab();
    expect(metaInput).toHaveValue('200h');

    await user.click(screen.getByRole('button', { name: /Salvar configurações/i }));
    expect(await screen.findByText(/Configurações do Curso salvas/i)).toBeInTheDocument();

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      expect(persisted.curso?.cargaHorariaTotal).toBe(3200);
      expect(persisted.curso?.metaHorasComplementares).toBe(200);
    });

    // Também aceita 1.920h e número puro sem sufixo (ex.: 150 -> 150h)
    await user.clear(cargaInput);
    await user.type(cargaInput, '1.920h');
    await user.clear(metaInput);
    await user.type(metaInput, '150');
    await user.tab();
    expect(metaInput).toHaveValue('150h');

    await user.click(screen.getByRole('button', { name: /Salvar configurações/i }));

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      expect(persisted.curso?.cargaHorariaTotal).toBe(1920);
      expect(persisted.curso?.metaHorasComplementares).toBe(150);
    });
  });

  it('organiza Ajustes no layout enxuto Stitch (meu curso, regras de aprovação pt-BR sem preview, aparência & dados limpa, novidades)', async () => {
    await renderAjustesComDemo('ui-ajustes-layout-enxuto');

    expect(screen.getByRole('heading', { name: /^meu curso$/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^regras de aprovação$/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^aparência & dados$/i })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /^novidades$/i })).toBeInTheDocument();

    // Regras de aprovação em pt-BR sem parágrafo de preview abaixo
    expect(screen.getByLabelText(/^média$/i)).toHaveValue('6,0');
    expect(screen.getByLabelText(/^mínimo vs$/i)).toHaveValue('4,0');
    expect(screen.getByLabelText(/^nota na vs$/i)).toHaveValue('6,0');
    expect(screen.queryByText(/Aprovado direto/i)).not.toBeInTheDocument();

    // Aparência & dados sem contador em KB, sem ícones sol/lua no toggle e sem resumo de armazenamento
    expect(screen.queryByText(/\bKB\b|\bMB\b/)).not.toBeInTheDocument();
    expect(screen.queryByText(/concluídas/i)).not.toBeInTheDocument();
    expect(screen.queryByText('light_mode')).not.toBeInTheDocument();
    expect(screen.queryByText('dark_mode')).not.toBeInTheDocument();

    // Labels e CTAs em lowercase consistente
    expect(screen.getByRole('radio', { name: 'claro' })).toBeInTheDocument();
    expect(screen.getByRole('radio', { name: 'escuro' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'exportar backup json' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'importar backup json' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'salvar configurações' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'ver novidades' })).toBeInTheDocument();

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

  it('alterna tema (claro | escuro) sem opção Sistema, exibe toast centralizado sem translate-x conflitante e persiste no IndexedDB e localStorage', async () => {
    const user = userEvent.setup();
    const { repository } = await renderAjustesComDemo('ui-ajustes-tema');

    const radios = screen.getAllByRole('radio');
    expect(radios).toHaveLength(2);
    expect(screen.queryByRole('radio', { name: /Sistema/i })).not.toBeInTheDocument();

    const escuroBtn = screen.getByRole('radio', { name: 'escuro' });
    await user.click(escuroBtn);

    expect(document.documentElement.classList.contains('dark')).toBe(true);
    expect(window.localStorage.getItem(TEMA_STORAGE_KEY)).toBe('dark');

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      expect(persisted.preferencias.tema).toBe('dark');
    });

    const claroBtn = screen.getByRole('radio', { name: 'claro' });
    await user.click(claroBtn);

    expect(document.documentElement.classList.contains('dark')).toBe(false);
    expect(window.localStorage.getItem(TEMA_STORAGE_KEY)).toBe('light');

    await waitFor(() => {
      const toast = screen.getByRole('status');
      expect(toast).toHaveTextContent(/Aparência alterada para claro/i);
      expect(toast.className).not.toContain('-translate-x-1/2');
      expect(toast.parentElement?.className).toContain('inset-x-0');
      expect(toast.parentElement?.className).toContain('justify-center');
    });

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

  it('mantém link discreto limpar dados fora do card de aparência & dados e limpa todos os dados após confirmação explícita', async () => {
    const user = userEvent.setup();
    const { repository } = await renderAjustesComDemo('ui-ajustes-reset');

    const limparBtn = screen.getByRole('button', { name: 'limpar dados' });
    const aparenciaHeading = screen.getByRole('heading', { name: /^aparência & dados$/i });
    const aparenciaSection = aparenciaHeading.closest('section');
    expect(aparenciaSection).not.toBeNull();
    expect(aparenciaSection?.contains(limparBtn)).toBe(false);

    await user.click(limparBtn);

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
