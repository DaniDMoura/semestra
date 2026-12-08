import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider, TEMA_STORAGE_KEY } from '@/context/SemestraProvider';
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
    <SemestraProvider repository={repository}>
      <AjustesView />
    </SemestraProvider>,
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

  it('edita nome e datas do Semestre Ativo e mantém link para Fechar Semestre / Iniciar Novo', async () => {
    const user = userEvent.setup();
    const { repository } = await renderAjustesComDemo('ui-ajustes-semestre');

    const linkFechar = screen.getByRole('link', { name: /Fechar Semestre \/ Iniciar Novo/i });
    expect(linkFechar).toHaveAttribute('href', '/semestres/fechar');

    const nomeSemestreInput = screen.getByLabelText(/Nome do semestre/i);
    await user.clear(nomeSemestreInput);
    await user.type(nomeSemestreInput, '2026.2-Retificado');

    const fimSemestreInput = screen.getByLabelText(/Término do semestre/i);
    fireEvent.change(fimSemestreInput, { target: { value: '2026-12-23' } });

    await user.click(screen.getByRole('button', { name: /Salvar semestre/i }));

    expect(await screen.findByText(/Semestre atualizado/i)).toBeInTheDocument();

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      const ativo = persisted.semestres.find((s) => s.ativo);
      expect(ativo?.nome).toBe('2026.2-Retificado');
      expect(ativo?.dataFim).toBe('2026-12-23');
    });
  });

  it('alterna tema (Claro / Escuro / Sistema) aplicando classe dark imediatamente e persistindo no IndexedDB e localStorage', async () => {
    const user = userEvent.setup();
    const { repository } = await renderAjustesComDemo('ui-ajustes-tema');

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

    expect(screen.getByText(/Matérias salvas/i)).toBeInTheDocument();
    expect(screen.getByText(/Histórico registrado/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Apagar todos os dados/i }));

    const dialog = await screen.findByRole('dialog', { name: /Apagar todos os dados locais/i });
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
      <SemestraProvider repository={repository}>
        <OnboardingView />
      </SemestraProvider>,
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
});
