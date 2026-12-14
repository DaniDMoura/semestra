import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { AppShell } from './AppShell';
import { MotionProvider } from './MotionProvider';
import { GradeAgendaView } from './GradeAgendaView';

vi.mock('next/navigation', () => ({
  usePathname: () => '/grade',
  useRouter: () => ({ push: vi.fn() }),
}));

async function renderGradeDemo(
  dbName: string,
  dataReferencia: Date,
  abaInicial: 'grade' | 'agenda' = 'grade',
  abrirNovaTarefaInicial = false,
) {
  const idb = new IDBFactory();
  const repository = createSemestraRepository({ indexedDB: idb, dbName });
  await repository.carregarDadosDemonstracao();

  const view = render(
    <MotionProvider>
      <SemestraProvider repository={repository}>
        <GradeAgendaView
          dataReferencia={dataReferencia}
          abaInicial={abaInicial}
          abrirNovaTarefaInicial={abrirNovaTarefaInicial}
        />
      </SemestraProvider>
    </MotionProvider>,
  );

  return { ...view, repository };
}

async function renderGradeComRepositorio(
  repository: ReturnType<typeof createSemestraRepository>,
  dataReferencia: Date,
  abaInicial: 'grade' | 'agenda' = 'grade',
) {
  return render(
    <MotionProvider>
      <SemestraProvider repository={repository}>
        <GradeAgendaView dataReferencia={dataReferencia} abaInicial={abaInicial} />
      </SemestraProvider>
    </MotionProvider>,
  );
}

describe('GradeAgendaView — Grade Semanal Bento e Agenda Cronológica', () => {
  it('renderiza card hoje em Forest Green, pares bento de 2 colunas para demais dias e preserva marcação rápida de falta', async () => {
    const user = userEvent.setup();
    // 2026-12-02 é Quarta-feira (diaSemana = 3)
    const { repository } = await renderGradeDemo(
      'ui-test-grade-bento',
      new Date(2026, 11, 2, 9, 0),
      'grade',
    );

    const diaQuarta = await screen.findByTestId('grade-dia-3');
    expect(diaQuarta).toHaveClass('bg-navy');
    expect(within(diaQuarta).getByText(/Quarta · hoje/i)).toBeInTheDocument();

    // Verifica ordenação dos Encontros na Quarta: 08:00 ED2, 14:00 Redes
    const blocosQuarta = within(diaQuarta).getAllByTestId('grade-bloco');
    expect(blocosQuarta).toHaveLength(2);
    expect(blocosQuarta[0]).toHaveTextContent('08:00');
    expect(blocosQuarta[0]).toHaveTextContent('Estruturas de Dados II');
    expect(blocosQuarta[1]).toHaveTextContent('14:00');
    expect(blocosQuarta[1]).toHaveTextContent('Redes de Computadores');

    // Demais dias organizados em pares bento de 2 colunas + sábado
    const pares = screen.getAllByTestId('grade-bento-pair');
    expect(pares).toHaveLength(2);
    expect(within(pares[0]).getByTestId('grade-dia-1')).toHaveTextContent('Segunda');
    expect(within(pares[0]).getByTestId('grade-dia-2')).toHaveTextContent('Terça');
    expect(within(pares[1]).getByTestId('grade-dia-4')).toHaveTextContent('Quinta');
    expect(within(pares[1]).getByTestId('grade-dia-5')).toHaveTextContent('Sexta');
    expect(screen.getByTestId('grade-dia-6')).toHaveTextContent('Sábado');

    // Tocar em Redes de Computadores abre o painel rápido
    await user.click(blocosQuarta[1]);

    const dialog = await screen.findByRole('dialog', { name: /Ações do encontro/i });
    const abrirLink = within(dialog).getByRole('link', { name: /Abrir matéria/i });
    expect(abrirLink).toHaveAttribute('href', '/materias/mat_demo_redes');

    // Marcar falta neste dia registra 4h em 2026-12-02
    await user.click(within(dialog).getByRole('button', { name: /Marcar falta neste dia/i }));

    await waitFor(async () => {
      const estado = await repository.carregarEstado();
      const redes = estado.materias.find((m) => m.id === 'mat_demo_redes')!;
      expect(redes.faltas).toHaveLength(1);
      expect(redes.faltas[0]).toMatchObject({
        data: '2026-12-02',
        horas: 4,
        encontroId: 'enc_redes_1',
      });
    });

    // Toast com Desfazer remove a falta registrada
    const desfazerBtn = await screen.findByRole('button', { name: /Desfazer/i });
    await user.click(desfazerBtn);

    await waitFor(async () => {
      const estado = await repository.carregarEstado();
      const redes = estado.materias.find((m) => m.id === 'mat_demo_redes')!;
      expect(redes.faltas).toHaveLength(0);
    });
  });

  it('exibe Agenda bento sem calendário mensal nem Encontros, com hero próxima avaliação e criação/conclusão de Tarefas', async () => {
    const user = userEvent.setup();
    // 2026-12-02 (Quarta)
    await renderGradeDemo('ui-test-agenda-bento', new Date(2026, 11, 2, 9, 0), 'grade');

    // Alterna para aba Agenda
    const tabAgenda = await screen.findByRole('tab', { name: /^Agenda$/i });
    await user.click(tabAgenda);
    expect(tabAgenda).toHaveAttribute('aria-selected', 'true');

    const painelAgenda = screen.getByRole('tabpanel', { name: /^Agenda$/i });

    // Sem calendário mensal nem Encontros recorrentes na Agenda
    expect(screen.queryByRole('region', { name: /Calendário Mensal/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/Dezembro 2026/i)).not.toBeInTheDocument();
    expect(within(painelAgenda).queryByText(/Encontros do dia/i)).not.toBeInTheDocument();
    expect(within(painelAgenda).queryByText(/08:00/i)).not.toBeInTheDocument();

    // Hero Forest Green "próxima avaliação"
    const heroAvaliacao = within(painelAgenda).getByTestId('agenda-proxima-avaliacao');
    expect(heroAvaliacao).toHaveClass('bg-navy');
    expect(within(heroAvaliacao).getByText(/próxima avaliação/i)).toBeInTheDocument();
    expect(within(heroAvaliacao).getByText(/P2 · Estruturas de Dados II/i)).toBeInTheDocument();
    expect(within(heroAvaliacao).getByText('08/12')).toBeInTheDocument();

    // Demais Avaliações, Trabalhos e Tarefas futuros na Agenda
    expect(within(painelAgenda).getByText(/Modelagem ER & SQL/i)).toBeInTheDocument();
    expect(within(painelAgenda).getByText(/Lista de árvores balanceadas/i)).toBeInTheDocument();
    expect(within(painelAgenda).getByText(/Revisar índices B-Tree/i)).toBeInTheDocument();
    expect(within(painelAgenda).getByText(/P2 · Banco de Dados/i)).toBeInTheDocument();

    // Criar nova Tarefa diretamente na Agenda e marcar como concluída
    await user.click(within(painelAgenda).getByRole('button', { name: /Nova tarefa/i }));
    await user.type(screen.getByLabelText(/Título da tarefa/i), 'Estudar protocolo TCP');
    await user.selectOptions(screen.getByLabelText(/Matéria/i), 'mat_demo_redes');
    await user.type(screen.getByLabelText(/Data \(opcional\)/i), '2026-12-05');
    await user.click(screen.getByRole('button', { name: /Salvar tarefa/i }));

    const novaCheckbox = await screen.findByRole('checkbox', { name: /Estudar protocolo TCP/i });
    expect(novaCheckbox).not.toBeChecked();
    await user.click(novaCheckbox);
    await waitFor(() => {
      expect(screen.getByRole('checkbox', { name: /Estudar protocolo TCP/i })).toBeChecked();
    });
  });

  it('permite escolher entre Tarefa e Avaliação no criador rápido da Agenda e persistir uma nova Avaliação', async () => {
    const user = userEvent.setup();
    const { repository } = await renderGradeDemo(
      'ui-test-agenda-nova-avaliacao',
      new Date(2026, 11, 2, 9, 0),
      'agenda',
      true,
    );

    // Alterna o criador rápido para Avaliação
    await user.click(await screen.findByRole('button', { name: /^Avaliação$/i }));

    await user.type(screen.getByLabelText(/Nome da avaliação/i), 'P3 Substitutiva');
    await user.selectOptions(screen.getByLabelText(/Matéria/i), 'mat_demo_ed2');
    await user.clear(screen.getByLabelText(/Peso/i));
    await user.type(screen.getByLabelText(/Peso/i), '30');
    await user.clear(screen.getByLabelText(/Nota máxima/i));
    await user.type(screen.getByLabelText(/Nota máxima/i), '10');
    await user.type(screen.getByLabelText(/Data \(opcional\)/i), '2026-12-06');

    await user.click(screen.getByRole('button', { name: /Salvar avaliação/i }));

    // Como 06/12 é anterior a 08/12, a nova avaliação assume o destaque de próxima avaliação
    expect(await screen.findByText(/P3 Substitutiva · Estruturas de Dados II/i)).toBeInTheDocument();

    await waitFor(async () => {
      const estado = await repository.carregarEstado();
      const ed2 = estado.materias.find((m) => m.id === 'mat_demo_ed2')!;
      const novaAv = ed2.avaliacoes.find((a) => a.titulo === 'P3 Substitutiva');
      expect(novaAv).toBeDefined();
      expect(novaAv?.peso).toBe(30);
      expect(novaAv?.notaMax).toBe(10);
      expect(novaAv?.data).toBe('2026-12-06');
      expect(novaAv?.nota).toBeNull();
    });
  });

  it('mantém grade semanal e agenda lado a lado no layout desktop e alternáveis por abas no mobile', async () => {
    const user = userEvent.setup();
    await renderGradeDemo('ui-test-grade-desktop-bento', new Date(2026, 11, 2, 9, 0), 'grade');

    const tabGrade = await screen.findByRole('tab', { name: /Grade Semanal/i });
    const tabAgenda = screen.getByRole('tab', { name: /^Agenda$/i });

    expect(tabGrade).toHaveAttribute('aria-selected', 'true');
    expect(tabAgenda).toHaveAttribute('aria-selected', 'false');

    // Ambos os painéis residem no grid desktop de 12 colunas (8 cols Grade + 4 cols Agenda)
    const panelGrade = screen.getByRole('tabpanel', { name: /Grade Semanal/i });
    const panelAgenda = screen.getByRole('tabpanel', { name: /^Agenda$/i });
    expect(panelGrade).toHaveClass('lg:col-span-8');
    expect(panelAgenda).toHaveClass('lg:col-span-4');
    expect(panelGrade).toHaveClass('block');
    expect(panelAgenda).toHaveClass('hidden', 'lg:block');

    // Alternar para Agenda no mobile troca visibilidade
    await user.click(tabAgenda);
    expect(tabAgenda).toHaveAttribute('aria-selected', 'true');
    expect(panelAgenda).toHaveClass('block');
    expect(panelGrade).toHaveClass('hidden', 'lg:block');
  });

  it('exibe estados vazios guiados com CTAs diretos quando não há encontros na semana nem eventos futuros na agenda', async () => {
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-test-grade-agenda-empty',
    });

    await repository.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });

    await renderGradeComRepositorio(repository, new Date(2026, 11, 2, 9, 0), 'grade');

    const emptyGrade = await screen.findByTestId('grade-empty-state');
    expect(within(emptyGrade).getByRole('link', { name: /Adicionar matéria/i })).toHaveAttribute(
      'href',
      '/materias/nova',
    );

    const emptyAgenda = screen.getByTestId('agenda-empty-state');
    expect(within(emptyAgenda).getByRole('link', { name: /Adicionar matéria/i })).toHaveAttribute(
      'href',
      '/materias/nova',
    );
  });

  it('oferece CTAs contextualizados quando existem matérias sem encontros e sem eventos futuros na agenda', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-test-grade-agenda-sem-horarios',
    });

    const estado = await repository.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });
    const semestre = estado.semestres[0]!;

    const materia = await repository.criarMateria({
      semestreId: semestre.id,
      nome: 'Compiladores',
      cargaHoraria: 60,
      limiteFaltasPercentual: 25,
      icone: 'code',
      modoMedia: 'simples',
      encontros: [],
    });

    await renderGradeComRepositorio(repository, new Date(2026, 11, 2, 9, 0), 'grade');

    const emptyGrade = await screen.findByTestId('grade-empty-state');
    expect(within(emptyGrade).getByRole('link', { name: /Configurar encontros/i })).toHaveAttribute(
      'href',
      `/materias/${materia.id}/editar`,
    );

    const emptyAgenda = screen.getByTestId('agenda-empty-state');
    // Não há botão duplicado no cabeçalho + empty state
    const botoesNovaTarefa = screen.getAllByRole('button', { name: /nova tarefa/i });
    expect(botoesNovaTarefa).toHaveLength(1);
    const criarBtn = within(emptyAgenda).getByRole('button', { name: /nova tarefa/i });
    await user.click(criarBtn);
    expect(await screen.findByLabelText(/Título da tarefa/i)).toBeInTheDocument();
  });

  it('mantém cabeçalho da Agenda limpo em 1 linha no desktop sem botão e oferece botão único discreto + nova tarefa no rodapé', async () => {
    const user = userEvent.setup();
    await renderGradeDemo('ui-test-agenda-header-limpo', new Date(2026, 11, 2, 9, 0), 'agenda');

    const painelAgenda = await screen.findByRole('tabpanel', { name: /^Agenda$/i });
    const agendaHeading = within(painelAgenda).getByRole('heading', { level: 2, name: /^agenda$/i });
    const agendaHeader = agendaHeading.closest('header');
    expect(agendaHeader).not.toBeNull();
    expect(agendaHeader).toHaveClass('hidden', 'lg:flex');
    expect(within(agendaHeader!).getByText(/5 eventos/i)).toBeInTheDocument();
    expect(within(agendaHeader!).queryByRole('button')).not.toBeInTheDocument();

    // Um único botão discreto "+ nova tarefa" no rodapé da lista
    const botoesNovaTarefa = within(painelAgenda).getAllByRole('button', { name: /nova tarefa/i });
    expect(botoesNovaTarefa).toHaveLength(1);
    expect(botoesNovaTarefa[0]).toHaveTextContent(/\+\s*nova tarefa/i);

    await user.click(botoesNovaTarefa[0]);
    expect(await screen.findByLabelText(/Título da tarefa/i)).toBeInTheDocument();
  });

  it('projeta a pill resumo de Encontros inline no header desktop do AppShell acima do divisor', async () => {
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-test-grade-header-slot',
    });
    await repository.carregarDadosDemonstracao();

    render(
      <MotionProvider>
        <SemestraProvider repository={repository}>
          <AppShell>
            <GradeAgendaView dataReferencia={new Date(2026, 11, 2, 9, 0)} />
          </AppShell>
        </SemestraProvider>
      </MotionProvider>,
    );

    const heading = await screen.findByRole('heading', { level: 1, name: /^grade & agenda$/i });
    const header = heading.closest('header');
    expect(header).not.toBeNull();

    const slot = header?.querySelector('[data-desktop-header-slot]') as HTMLElement | null;
    expect(slot).not.toBeNull();
    expect(within(slot!).getByText(/5 encontros semanais · 3 matérias/i)).toBeInTheDocument();

    // Não deve existir cópia duplicada fora do slot do header
    expect(screen.getAllByText(/5 encontros semanais · 3 matérias/i)).toHaveLength(1);
  });

  it('aplica rounded-2xl no hero próxima avaliação e layout vertical compacto sem justify-between nos cards de 1 Encontro', async () => {
    // 2026-12-01 é Terça (diaSemana = 2), então Segunda (1 Encontro) e Quarta (2 Encontros) ficam nos pares bento
    await renderGradeDemo('ui-test-grade-bento-refinos', new Date(2026, 11, 1, 9, 0), 'grade');

    const heroAvaliacao = await screen.findByTestId('agenda-proxima-avaliacao');
    expect(heroAvaliacao).toHaveClass('rounded-2xl', 'bg-navy');

    const diaSegunda = screen.getByTestId('grade-dia-1');
    expect(diaSegunda).not.toHaveClass('justify-between');
    const blocoSegunda = within(diaSegunda).getByTestId('grade-bloco');
    expect(blocoSegunda).not.toHaveClass('lg:flex-row');
    const horarioSegunda = within(blocoSegunda).getByText('08:00');
    expect(horarioSegunda).not.toHaveClass('lg:hidden');

    const diaQuarta = screen.getByTestId('grade-dia-3');
    const blocosQuarta = within(diaQuarta).getAllByTestId('grade-bloco');
    expect(blocosQuarta).toHaveLength(2);
    expect(blocosQuarta[0]).toHaveClass('lg:flex-row');
  });
});
