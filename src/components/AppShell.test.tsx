import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { REGRAS_APROVACAO_PADRAO, SemestraBackup } from '@/domain/types';
import { AppShell, DesktopHeaderSlot } from './AppShell';
import { CursoView } from './CursoView';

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

    expect(await screen.findByText(/Seu semestre sem surpresas/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/faculdade/i), 'Universidade Federal Fluminense');
    await user.type(screen.getByLabelText(/^curso$/i), 'Engenharia de Software');

    const semestreInput = screen.getByLabelText(/semestre atual/i);
    await user.clear(semestreInput);
    await user.type(semestreInput, '2026.2');

    await user.click(screen.getByRole('button', { name: /continuar/i }));

    await user.click(await screen.findByRole('button', { name: /Adicionar matérias depois/i }));
    await user.click(screen.getByRole('button', { name: /começar semestre/i }));

    expect(await screen.findByText('Conteúdo do Início')).toBeInTheDocument();
    expect(screen.getAllByText('2026.2').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Universidade Federal Fluminense').length).toBeGreaterThanOrEqual(1);

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      expect(persisted.curso?.nome).toBe('Engenharia de Software');
      expect(persisted.semestres[0]?.nome).toBe('2026.2');
    });
  });

  it('entra no shell com as 4 abas principais (Início, Grade, Curso, Histórico) e engrenagem de Ajustes no cabeçalho após concluir o Onboarding', async () => {
    const user = userEvent.setup();
    renderApp('ui-test-skip');

    await user.click(await screen.findByRole('button', { name: /explorar demonstração/i }));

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

    // Ajustes acessível pelo ícone de engrenagem no cabeçalho
    const ajustesLinks = screen.getAllByRole('link', { name: /Ajustes/i });
    expect(ajustesLinks.length).toBeGreaterThanOrEqual(1);
    for (const link of ajustesLinks) {
      expect(link).toHaveAttribute('href', '/ajustes');
    }
  });

  it('permite carregar dados de demonstração e alternar Semestre pela pílula do cabeçalho', async () => {
    const user = userEvent.setup();
    renderApp('ui-test-demo-switch');

    await user.click(
      await screen.findByRole('button', { name: /explorar demonstração/i }),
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
      await screen.findByRole('button', { name: /explorar demonstração/i }),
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

  afterEach(() => {
    mockPathname = '/';
    document.title = '';
  });

  it('posiciona Ajustes à esquerda e + à direita lado a lado no cabeçalho das telas principais', async () => {
    mockPathname = '/';
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-test-header-horizontal',
    });
    await repository.carregarDadosDemonstracao();

    render(
      <SemestraProvider repository={repository}>
        <AppShell>
          <div>Conteúdo do Início</div>
        </AppShell>
      </SemestraProvider>,
    );

    expect(await screen.findByText('Conteúdo do Início')).toBeInTheDocument();

    const header = screen.getByRole('banner');
    const ajustesLink = within(header).getByRole('link', { name: /Ajustes/i });
    const addButton = within(header).getByRole('button', { name: /Abrir menu rápido/i });

    expect(ajustesLink.parentElement).toBe(addButton.parentElement);
    expect(ajustesLink.parentElement).toHaveClass('flex-row');
    expect(ajustesLink.parentElement).not.toHaveClass('flex-col');
    expect(
      ajustesLink.compareDocumentPosition(addButton) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('exibe + à esquerda e botão fechar (X) à direita lado a lado no cabeçalho em /ajustes', async () => {
    mockPathname = '/ajustes';
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-test-header-ajustes',
    });
    await repository.carregarDadosDemonstracao();

    render(
      <SemestraProvider repository={repository}>
        <AppShell>
          <div>Conteúdo de Ajustes</div>
        </AppShell>
      </SemestraProvider>,
    );

    expect(await screen.findByText('Conteúdo de Ajustes')).toBeInTheDocument();

    const header = screen.getByRole('banner');
    const addButton = within(header).getByRole('button', { name: /Abrir menu rápido/i });
    const closeLink = within(header).getByRole('link', { name: /Fechar ajustes/i });

    expect(closeLink).toHaveAttribute('href', '/');
    expect(within(header).queryByRole('link', { name: /^Ajustes$/i })).not.toBeInTheDocument();
    expect(addButton.parentElement).toBe(closeLink.parentElement);
    expect(addButton.parentElement).toHaveClass('flex-row');
    expect(
      addButton.compareDocumentPosition(closeLink) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('projeta controles de cabeçalho inline no header desktop via DesktopHeaderSlot com divisor inferior', async () => {
    mockPathname = '/';
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-test-desktop-header-slot',
    });
    await repository.carregarDadosDemonstracao();

    render(
      <SemestraProvider repository={repository}>
        <AppShell>
          <div>
            <DesktopHeaderSlot>
              <div role="tablist" aria-label="Alternar visão">
                <button type="button" role="tab" aria-selected="true">
                  visão geral
                </button>
                <button type="button" role="tab" aria-selected="false">
                  matérias
                </button>
              </div>
            </DesktopHeaderSlot>
            <p>Corpo da tela</p>
          </div>
        </AppShell>
      </SemestraProvider>,
    );

    expect(await screen.findByText('Corpo da tela')).toBeInTheDocument();

    const header = screen.getByRole('banner');
    expect(header).toHaveClass('lg:border-b');

    const tablist = await within(header).findByRole('tablist', { name: /Alternar visão/i });
    const ajustesLink = within(header).getByRole('link', { name: /Ajustes/i });
    expect(
      tablist.compareDocumentPosition(ajustesLink) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getAllByRole('tablist', { name: /Alternar visão/i })).toHaveLength(1);
  });

  it('não duplica nem falha quando DesktopHeaderSlot é montado fora do AppShell', () => {
    render(
      <div>
        <DesktopHeaderSlot>
          <button type="button">Controle desktop</button>
        </DesktopHeaderSlot>
        <button type="button">Controle mobile</button>
      </div>,
    );

    expect(screen.queryByRole('button', { name: 'Controle desktop' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Controle mobile' })).toBeInTheDocument();
  });

  it('projeta segmented tabs e ações importar/exportar de CursoView inline no header desktop em /curso e oculta ações na aba horas complementares', async () => {
    const user = userEvent.setup();
    mockPathname = '/curso';
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-test-curso-desktop-header-slot',
    });
    await repository.carregarDadosDemonstracao();

    render(
      <SemestraProvider repository={repository}>
        <AppShell>
          <CursoView />
        </AppShell>
      </SemestraProvider>,
    );

    const header = await screen.findByRole('banner');
    expect(within(header).getByRole('heading', { name: /^curso$/i })).toBeInTheDocument();

    const tablistHeader = await within(header).findByRole('tablist', {
      name: /Seções do Curso/i,
    });
    expect(
      within(tablistHeader).getByRole('tab', { name: /grade curricular/i }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(within(header).getByRole('link', { name: /importar com ia/i })).toHaveAttribute(
      'href',
      '/curso/importar',
    );
    expect(within(header).getByRole('button', { name: /exportar matriz/i })).toBeInTheDocument();

    // Ao alternar para horas complementares, importar/exportar saem do header desktop
    await user.click(within(tablistHeader).getByRole('tab', { name: /horas complementares/i }));
    expect(within(header).queryByRole('link', { name: /importar com ia/i })).not.toBeInTheDocument();
    expect(within(header).queryByRole('button', { name: /exportar matriz/i })).not.toBeInTheDocument();
  });

  async function verificarTitulosPorRota(
    casos: Array<[string, string]>,
    prefixoDb: string,
  ) {
    for (const [rota, tituloEsperado] of casos) {
      mockPathname = rota;
      const idb = new IDBFactory();
      const repository = createSemestraRepository({
        indexedDB: idb,
        dbName: `${prefixoDb}-${rota}`,
      });
      await repository.carregarDadosDemonstracao();

      const { unmount } = render(
        <SemestraProvider repository={repository}>
          <AppShell>
            <div>Tela {rota}</div>
          </AppShell>
        </SemestraProvider>,
      );

      expect(await screen.findByText(`Tela ${rota}`)).toBeInTheDocument();
      await waitFor(() => {
        expect(document.title).toBe(tituloEsperado);
      });
      unmount();
    }
  }

  it('sincroniza document.title conforme a aba ativa, mantendo apenas "Semestra" no Início', async () => {
    await verificarTitulosPorRota(
      [
        ['/', 'Semestra'],
        ['/grade', 'Semestra - Grade & Agenda'],
        ['/curso', 'Semestra - Curso'],
        ['/historico', 'Semestra - Histórico'],
        ['/ajustes', 'Semestra - Ajustes'],
      ],
      'ui-test-title',
    );
  });

  it('mantém document.title como "Semestra" durante o Onboarding mesmo em outra rota', async () => {
    mockPathname = '/grade';
    renderApp('ui-test-title-onboarding');

    expect(await screen.findByText(/Seu semestre sem surpresas/i)).toBeInTheDocument();
    await waitFor(() => {
      expect(document.title).toBe('Semestra');
    });
  });

  it('sincroniza document.title nas rotas secundárias e exibe o nome da matéria em /materias/[id]', async () => {
    await verificarTitulosPorRota(
      [
        ['/curso/importar', 'Semestra - Importar Matriz'],
        ['/materias/nova', 'Semestra - Nova Matéria'],
        ['/materias/mat_demo_ed2', 'Semestra - Estruturas de Dados II'],
        ['/materias/inexistente', 'Semestra - Matéria'],
        ['/materias/mat_demo_ed2/editar', 'Semestra - Editar Matéria'],
        ['/semestres/fechar', 'Semestra - Fechar Semestre'],
      ],
      'ui-test-secondary-title',
    );
  });

  it('restaura o título dinâmico caso o <title> no head seja sobrescrito tardiamente (ex.: streaming metadata)', async () => {
    mockPathname = '/materias/mat_demo_ed2';
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-test-title-overwrite',
    });
    await repository.carregarDadosDemonstracao();

    render(
      <SemestraProvider repository={repository}>
        <AppShell>
          <div>Detalhe da matéria</div>
        </AppShell>
      </SemestraProvider>,
    );

    expect(await screen.findByText('Detalhe da matéria')).toBeInTheDocument();
    await waitFor(() => {
      expect(document.title).toBe('Semestra - Estruturas de Dados II');
    });

    // Simula metadata estática da rota sobrescrevendo <title> após hidratação
    document.title = 'Semestra - Matéria';
    await waitFor(() => {
      expect(document.title).toBe('Semestra - Estruturas de Dados II');
    });
  });
});
