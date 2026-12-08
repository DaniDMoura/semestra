import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { REGRAS_APROVACAO_PADRAO, SemestraBackup } from '@/domain/types';
import { AppShell } from './AppShell';

let mockPathname = '/';

vi.mock('next/navigation', () => ({
  usePathname: () => mockPathname,
  useRouter: () => ({ push: vi.fn() }),
}));

function renderApp(dbName: string) {
  const idb = new IDBFactory();
  const repository = createSemestraRepository({ indexedDB: idb, dbName });
  const utils = render(
    <SemestraProvider repository={repository}>
      <AppShell>
        <div>Conteúdo do Início</div>
      </AppShell>
    </SemestraProvider>,
  );
  return { ...utils, repository, idb };
}

describe('Fluxo de Onboarding e Shell Principal', () => {
  it('exibe o Onboarding automaticamente sem dados locais e persiste Curso e Semestre ao concluir', async () => {
    const user = userEvent.setup();
    const { repository } = renderApp('ui-test-onboarding');

    expect(
      await screen.findByText(/Seu semestre sob controle, sem planilhas/i),
    ).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Nome da faculdade/i), 'Universidade Federal Fluminense');
    await user.type(screen.getByLabelText(/Nome do curso/i), 'Engenharia de Software');

    const cargaInput = screen.getByLabelText(/Carga horária total/i);
    await user.clear(cargaInput);
    await user.type(cargaInput, '3200');

    const semestreInput = screen.getByLabelText(/Semestre atual/i);
    await user.clear(semestreInput);
    await user.type(semestreInput, '2026.2');

    const inicioInput = screen.getByLabelText(/Início/i);
    await user.clear(inicioInput);
    await user.type(inicioInput, '2026-08-10');

    const fimInput = screen.getByLabelText(/Término/i);
    await user.clear(fimInput);
    await user.type(fimInput, '2026-12-18');

    await user.click(screen.getByRole('button', { name: /Começar no Semestra/i }));

    expect(await screen.findByText('Conteúdo do Início')).toBeInTheDocument();
    expect(screen.getAllByText('2026.2').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Universidade Federal Fluminense').length).toBeGreaterThanOrEqual(1);

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      expect(persisted.curso?.nome).toBe('Engenharia de Software');
      expect(persisted.semestres[0]?.nome).toBe('2026.2');
    });
  });

  it('permite pular o Onboarding entrando no shell com as 4 abas principais (Início, Grade, Curso, Histórico) e engrenagem de Ajustes no cabeçalho', async () => {
    const user = userEvent.setup();
    renderApp('ui-test-skip');

    await user.click(await screen.findByRole('button', { name: /Pular por agora/i }));

    expect(await screen.findByText('Conteúdo do Início')).toBeInTheDocument();

    const bottomNav = screen.getByRole('navigation', { name: /Navegação inferior/i });
    const sidebar = screen.getByRole('complementary', { name: /Navegação principal/i });

    // 4 abas principais na barra inferior mobile e na barra lateral desktop
    for (const container of [bottomNav, sidebar]) {
      const links = Array.from(container.querySelectorAll('a'));
      const hrefs = links.map((a) => a.getAttribute('href'));
      expect(hrefs).toEqual(expect.arrayContaining(['/', '/grade', '/curso', '/historico']));
      expect(hrefs).not.toContain('/ajustes');
    }

    expect(screen.getAllByRole('link', { name: /Início/i }).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByRole('link', { name: /Grade/i }).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByRole('link', { name: /Curso/i }).length).toBeGreaterThanOrEqual(2);
    expect(screen.getAllByRole('link', { name: /Histórico/i }).length).toBeGreaterThanOrEqual(2);

    // Ajustes acessível pelo ícone de engrenagem no cabeçalho (mobile e desktop)
    const ajustesLinks = screen.getAllByRole('link', { name: /Ajustes/i });
    expect(ajustesLinks.length).toBeGreaterThanOrEqual(2);
    for (const link of ajustesLinks) {
      expect(link).toHaveAttribute('href', '/ajustes');
    }
  });

  it('permite carregar dados de demonstração e alternar Semestre pela pílula do cabeçalho', async () => {
    const user = userEvent.setup();
    renderApp('ui-test-demo-switch');

    await user.click(
      await screen.findByRole('button', { name: /Carregar dados de demonstração/i }),
    );

    expect(await screen.findByText('Conteúdo do Início')).toBeInTheDocument();

    // Abre seletor de semestre pela pílula do cabeçalho mobile
    await user.click(screen.getByRole('button', { name: /^Semestre 2026\.2$/i }));

    expect(await screen.findByRole('dialog', { name: /Gerenciar Semestres/i })).toBeInTheDocument();

    // Alterna para o semestre arquivado 2026.1
    await user.click(screen.getByRole('button', { name: /2026\.1/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^Semestre 2026\.1$/i })).toBeInTheDocument();
    });
  });

  it('abre menu rápido pelo botão + com as 3 opções e permite criar um novo Semestre', async () => {
    const user = userEvent.setup();
    const { repository } = renderApp('ui-test-quick-menu');

    await user.click(
      await screen.findByRole('button', { name: /Carregar dados de demonstração/i }),
    );
    expect(await screen.findByText('Conteúdo do Início')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Abrir menu rápido/i }));

    const dialog = await screen.findByRole('dialog', { name: /Ações rápidas/i });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Nova matéria/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Nova tarefa\/avaliação/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Novo semestre/i })).toBeInTheDocument();

    // Cria novo semestre a partir do menu rápido
    await user.click(screen.getByRole('button', { name: /Novo semestre/i }));

    expect(await screen.findByRole('dialog', { name: /Gerenciar Semestres/i })).toBeInTheDocument();
    await user.type(screen.getByLabelText(/Nome do semestre/i), '2027.1');
    await user.click(screen.getByRole('button', { name: /Salvar semestre/i }));

    await waitFor(async () => {
      expect(screen.getByRole('button', { name: /^Semestre 2027\.1$/i })).toBeInTheDocument();
      const persisted = await repository.carregarEstado();
      expect(persisted.semestres.some((s) => s.nome === '2027.1' && s.ativo)).toBe(true);
    });
  });

  it('oculta a barra de navegação inferior mobile em rotas de fluxo dedicado (/materias/nova, /materias/[id]/editar, /semestres/fechar, /curso/importar)', async () => {
    const rotasFluxo = [
      '/materias/nova',
      '/materias/mat_123/editar',
      '/semestres/fechar',
      '/curso/importar',
    ];

    for (const rota of rotasFluxo) {
      mockPathname = rota;
      const idb = new IDBFactory();
      const repository = createSemestraRepository({
        indexedDB: idb,
        dbName: `ui-test-task-flow-${rota}`,
      });
      await repository.carregarDadosDemonstracao();

      const { unmount } = render(
        <SemestraProvider repository={repository}>
          <AppShell>
            <div>Fluxo {rota}</div>
          </AppShell>
        </SemestraProvider>,
      );

      expect(await screen.findByText(`Fluxo ${rota}`)).toBeInTheDocument();
      expect(screen.queryByRole('navigation', { name: /Navegação inferior/i })).not.toBeInTheDocument();
      expect(screen.getByRole('complementary', { name: /Navegação principal/i })).toBeInTheDocument();
      unmount();
    }

    // Restaura rota principal e confirma que a barra inferior reaparece
    mockPathname = '/';
    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-test-main-nav' });
    await repository.carregarDadosDemonstracao();
    render(
      <SemestraProvider repository={repository}>
        <AppShell>
          <div>Conteúdo principal</div>
        </AppShell>
      </SemestraProvider>,
    );

    expect(await screen.findByText('Conteúdo principal')).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: /Navegação inferior/i })).toBeInTheDocument();
  });

  it('detecta matérias planejadas ao criar um novo Semestre pelo seletor e oferece matrícula em 1 clique vinculada à Matriz', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-test-shell-planejadas',
    });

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
            nome: '2026.2',
            dataInicio: '2026-08-10',
            dataFim: '2026-12-18',
            ativo: true,
            arquivado: false,
            criadoEm: '2026-08-10T00:00:00.000Z',
          },
        ],
        materias: [],
        matrizCurricular: {
          origem: 'importada',
          atualizadaEm: '2026-08-20T12:00:00.000Z',
          periodos: [{ numero: 1 }],
          itens: [
            {
              id: 'item_bd',
              nome: 'Banco de Dados',
              cargaHoraria: 60,
              periodo: 1,
              optativa: false,
              preRequisitos: [],
              planejada: true,
              semestrePlanejado: '2027.1',
            },
            {
              id: 'item_ed',
              nome: 'Estruturas de Dados',
              cargaHoraria: 90,
              periodo: 1,
              optativa: false,
              preRequisitos: [],
              planejada: true,
            },
          ],
        },
        atividadesComplementares: [],
      },
    };
    await repository.importarSnapshot(snapshot);

    render(
      <SemestraProvider repository={repository}>
        <AppShell>
          <div>Conteúdo principal</div>
        </AppShell>
      </SemestraProvider>,
    );

    expect(await screen.findByText('Conteúdo principal')).toBeInTheDocument();

    // Abre seletor de semestre -> Criar novo semestre
    await user.click(screen.getByRole('button', { name: /^Semestre 2026\.2$/i }));
    await user.click(await screen.findByRole('button', { name: /Criar novo semestre/i }));

    // Verifica detecção das 2 planejadas e opção de matrícula em 1 clique
    const checkbox = await screen.findByRole('checkbox', {
      name: /Matricular 2 matérias planejadas neste semestre/i,
    });
    expect(checkbox).toBeChecked();
    expect(screen.getByText('Banco de Dados')).toBeInTheDocument();
    expect(screen.getByText('Estruturas de Dados')).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Nome do semestre/i), '2027.1');
    await user.click(screen.getByRole('button', { name: /Salvar semestre/i }));

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      const novoSem = persisted.semestres.find((s) => s.nome === '2027.1' && s.ativo);
      expect(novoSem).toBeDefined();

      const materiasNovo = persisted.materias.filter((m) => m.semestreId === novoSem!.id);
      expect(materiasNovo).toHaveLength(2);
      expect(materiasNovo.map((m) => m.itemMatrizId).sort()).toEqual(['item_bd', 'item_ed']);

      const itensMatriz = persisted.matrizCurricular?.itens ?? [];
      expect(itensMatriz.every((i) => !i.planejada && !i.semestrePlanejado)).toBe(true);
    });
  });
});
