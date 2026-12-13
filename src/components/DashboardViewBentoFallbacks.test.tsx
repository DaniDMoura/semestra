import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { MotionProvider } from './MotionProvider';
import { DashboardView } from './DashboardView';

const DATA_QUARTA = new Date(2026, 11, 2, 9, 0);

function renderWithRepo(repository: ReturnType<typeof createSemestraRepository>) {
  return render(
    <MotionProvider>
      <SemestraProvider repository={repository}>
        <DashboardView dataReferencia={DATA_QUARTA} />
      </SemestraProvider>
    </MotionProvider>,
  );
}

describe('DashboardView — Forest · Metrics Top e Fallbacks Guiados', () => {
  it('posiciona as métricas bento (CR, Progresso, Sua semana) antes do card de foco e Onde focar agora antes de Aulas de Hoje', async () => {
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-test-bento-hierarchy',
    });
    await repository.carregarDadosDemonstracao();

    renderWithRepo(repository);

    const crAtualHeading = await screen.findByRole('heading', { name: /cr atual/i });
    const progressoHeading = screen.getByRole('heading', { name: /progresso do curso/i });
    const crProjetadoHeading = screen.getByRole('heading', { name: /cr projetado/i });
    const suaSemanaRegion = screen.getByRole('region', { name: /Sua semana/i });
    const ondeFocarRegion = screen.getByRole('region', { name: /Onde focar agora/i });
    const aulasHojeRegion = screen.getByRole('region', { name: /Aulas de Hoje/i });
    const materiasRegion = screen.getByRole('region', { name: /Minhas Matérias/i });

    // Metrics Top: todos os 4 cards de métrica aparecem antes do card de foco
    expect(
      crAtualHeading.compareDocumentPosition(ondeFocarRegion) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      progressoHeading.compareDocumentPosition(ondeFocarRegion) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      crProjetadoHeading.compareDocumentPosition(ondeFocarRegion) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      suaSemanaRegion.compareDocumentPosition(ondeFocarRegion) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    // Dentro do card Forest Green: "onde focar agora" vem antes de "aulas de hoje"
    expect(
      ondeFocarRegion.compareDocumentPosition(aulasHojeRegion) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    // Linhas de Matérias aparecem após o card de foco
    expect(
      aulasHojeRegion.compareDocumentPosition(materiasRegion) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    // "faltei o dia todo" permanece acessível dentro de Aulas de Hoje
    expect(
      within(aulasHojeRegion).getByRole('button', { name: /faltei o dia todo/i }),
    ).toBeInTheDocument();
  });

  it('exibe — com legenda explicativa em CR Atual e CR Projetado quando não há notas lançadas', async () => {
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-test-bento-sem-notas',
    });
    await repository.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Ciência da Computação',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });
    const state = await repository.carregarEstado();
    await repository.criarMateria({
      semestreId: state.semestres[0].id,
      nome: 'Algoritmos',
      icone: 'code',
      cargaHoraria: 60,
      limiteFaltasPercentual: 25,
      modoMedia: 'simples',
      encontros: [{ diaSemana: 1, horarioInicio: '08:00', duracaoHoras: 2 }],
    });

    renderWithRepo(repository);

    const crAtualCard = (await screen.findByRole('heading', { name: /cr atual/i })).closest(
      'article',
    )!;
    expect(within(crAtualCard).getByText('—')).toBeInTheDocument();
    expect(within(crAtualCard).getByText(/lance a primeira nota/i)).toBeInTheDocument();

    const crProjetadoCard = screen.getByRole('heading', { name: /cr projetado/i }).closest(
      'article',
    )!;
    expect(within(crProjetadoCard).getByText('—')).toBeInTheDocument();
    expect(within(crProjetadoCard).getByText(/lance a primeira nota/i)).toBeInTheDocument();
  });

  it('renderiza estado vazio guiado em Sua semana sem NaN e com atalho direto quando não há Encontros cadastrados', async () => {
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-test-bento-sem-encontros',
    });
    await repository.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });
    const state = await repository.carregarEstado();
    const materia = await repository.criarMateria({
      semestreId: state.semestres[0].id,
      nome: 'Cálculo I',
      icone: 'functions',
      cargaHoraria: 60,
      limiteFaltasPercentual: 25,
      modoMedia: 'simples',
      encontros: [],
    });

    renderWithRepo(repository);

    const semanaRegion = await screen.findByRole('region', { name: /Sua semana/i });
    expect(within(semanaRegion).getByText(/0 encontros/i)).toBeInTheDocument();
    expect(semanaRegion.textContent).not.toContain('NaN');

    const barras = within(semanaRegion).getAllByTestId('barra-dia-semana');
    expect(barras).toHaveLength(6);
    for (const barra of barras) {
      expect(barra.innerHTML).not.toContain('NaN');
    }

    expect(within(semanaRegion).getByText(/sem encontros/i)).toBeInTheDocument();
    const ctaLink = within(semanaRegion).getByRole('link', { name: /cadastrar encontros/i });
    expect(ctaLink).toHaveAttribute('href', `/materias/${materia.id}/editar`);
  });

  it('exibe fallback guiado com CTAs diretos quando não há Curso configurado', async () => {
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-test-bento-sem-curso',
    });

    renderWithRepo(repository);

    const guiaRegion = await screen.findByRole('region', { name: /Primeiros passos/i });
    expect(
      within(guiaRegion).getByRole('link', { name: /Importar grade com IA/i }),
    ).toHaveAttribute('href', '/curso/importar');
    expect(
      within(guiaRegion).getByRole('link', { name: /Configurar curso/i }),
    ).toHaveAttribute('href', '/ajustes');
    expect(
      within(guiaRegion).getByRole('link', { name: /Cadastrar primeira matéria/i }),
    ).toHaveAttribute('href', '/materias/nova');

    // Progresso do Curso evita exibir 0h / 0h sem contexto
    const progressoCard = screen
      .getByRole('heading', { name: /progresso do curso/i })
      .closest('article')!;
    expect(within(progressoCard).getByText('—')).toBeInTheDocument();
    expect(within(progressoCard).queryByText(/0h \/ 0h/i)).not.toBeInTheDocument();
    expect(
      within(progressoCard).getByRole('link', { name: /Configurar curso/i }),
    ).toHaveAttribute('href', '/ajustes');
  });

  it('exibe fallback guiado na visão geral e na aba Matérias quando o Curso existe mas não há Matérias ativas', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-test-bento-sem-materias',
    });
    await repository.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Sistemas de Informação',
      cargaHorariaTotal: 3000,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });

    renderWithRepo(repository);

    const guiaRegion = await screen.findByRole('region', { name: /Primeiros passos/i });
    expect(
      within(guiaRegion).getByRole('link', { name: /Importar grade com IA/i }),
    ).toHaveAttribute('href', '/curso/importar');
    expect(
      within(guiaRegion).getByRole('link', { name: /Cadastrar primeira matéria/i }),
    ).toHaveAttribute('href', '/materias/nova');

    // Na aba Matérias também oferece ambos os CTAs
    const tabMaterias = screen.getByRole('tab', { name: /Matérias/i });
    await user.click(tabMaterias);

    const panelMaterias = await screen.findByRole('tabpanel', { name: /Matérias/i });
    expect(
      within(panelMaterias).getByRole('link', { name: /Cadastrar primeira matéria/i }),
    ).toHaveAttribute('href', '/materias/nova');
    expect(
      within(panelMaterias).getByRole('link', { name: /Importar grade com IA/i }),
    ).toHaveAttribute('href', '/curso/importar');
  });
});
