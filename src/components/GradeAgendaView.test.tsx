import { describe, it, expect } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { MotionProvider } from './MotionProvider';
import { GradeAgendaView } from './GradeAgendaView';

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

describe('GradeAgendaView — Grade Semanal e Agenda (Calendário Mensal + Lista)', () => {
  it('renderiza Grade Semanal de Segunda a Sábado, destaca HOJE e abre painel rápido com Abrir matéria e Marcar falta neste dia', async () => {
    const user = userEvent.setup();
    // 2026-12-02 é Quarta-feira
    const { repository } = await renderGradeDemo(
      'ui-test-grade-semanal',
      new Date(2026, 11, 2, 9, 0),
      'grade',
    );

    const diaQuarta = await screen.findByTestId('grade-dia-3');
    expect(within(diaQuarta).getByText('Quarta')).toBeInTheDocument();
    expect(within(diaQuarta).getByText('HOJE')).toBeInTheDocument();

    // Verifica ordenação dos Encontros na Quarta: 08:00 ED2, 14:00 Redes
    const blocosQuarta = within(diaQuarta).getAllByTestId('grade-bloco');
    expect(blocosQuarta).toHaveLength(2);
    expect(blocosQuarta[0]).toHaveTextContent('08:00');
    expect(blocosQuarta[0]).toHaveTextContent('Estruturas de Dados II');
    expect(blocosQuarta[1]).toHaveTextContent('14:00');
    expect(blocosQuarta[1]).toHaveTextContent('Redes de Computadores');

    // Demais dias presentes (Segunda a Sábado)
    expect(screen.getByTestId('grade-dia-1')).toHaveTextContent('Segunda');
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

  it('exibe Agenda com calendário mensal interativo, filtro por dia, navegação de mês e criação/conclusão de Tarefas', async () => {
    const user = userEvent.setup();
    // 2026-12-02 (Quarta)
    await renderGradeDemo('ui-test-agenda-calendario', new Date(2026, 11, 2, 9, 0), 'grade');

    // Alterna para aba Agenda
    await user.click(await screen.findByRole('tab', { name: /^Agenda$/i }));

    // Calendário mensal em Dezembro 2026
    expect(await screen.findByText(/Dezembro 2026/i)).toBeInTheDocument();

    // Grupos cronológicos presentes
    const estaSemana = screen.getByRole('region', { name: /Esta semana/i });
    expect(within(estaSemana).getByText(/Modelagem ER & SQL/i)).toBeInTheDocument();
    expect(within(estaSemana).getByText(/Lista de árvores balanceadas/i)).toBeInTheDocument();

    const proximaSemana = screen.getByRole('region', { name: /Próxima semana/i });
    expect(within(proximaSemana).getByText(/P2 · Estruturas de Dados II/i)).toBeInTheDocument();
    expect(within(proximaSemana).getByText(/P2 · Banco de Dados/i)).toBeInTheDocument();

    // Tocar no dia 08/12 filtra os itens daquela data
    const dia08Btn = screen.getByRole('button', { name: /08\/12\/2026/i });
    await user.click(dia08Btn);

    const filtroRegion = await screen.findByRole('region', { name: /Itens de 08\/12/i });
    expect(within(filtroRegion).getByText(/P2 · Estruturas de Dados II/i)).toBeInTheDocument();
    expect(within(filtroRegion).getByText(/Banco de Dados/i)).toBeInTheDocument();
    expect(within(filtroRegion).queryByText(/Modelagem ER & SQL/i)).not.toBeInTheDocument();

    // Limpar filtro restaura os grupos
    await user.click(screen.getByRole('button', { name: /Limpar filtro/i }));
    expect(await screen.findByRole('region', { name: /Esta semana/i })).toBeInTheDocument();

    // Navegar para o próximo mês (Janeiro 2027) e voltar
    await user.click(screen.getByRole('button', { name: /Próximo mês/i }));
    expect(screen.getByText(/Janeiro 2027/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Mês anterior/i }));
    expect(screen.getByText(/Dezembro 2026/i)).toBeInTheDocument();

    // Criar nova Tarefa diretamente na Agenda e marcar como concluída
    await user.click(screen.getByRole('button', { name: /Nova tarefa/i }));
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

    // Aparece na Agenda e persiste na Matéria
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

  it('expõe tabpanel acessível ao alternar Grade Semanal e Agenda e exibe painel lateral Próximos trabalhos na Grade', async () => {
    const user = userEvent.setup();
    await renderGradeDemo('ui-test-grade-stitch-v11', new Date(2026, 11, 2, 9, 0), 'grade');

    const tabGrade = await screen.findByRole('tab', { name: /Grade Semanal/i });
    const tabAgenda = screen.getByRole('tab', { name: /^Agenda$/i });

    expect(tabGrade).toHaveAttribute('aria-selected', 'true');
    expect(tabAgenda).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('tabpanel', { name: /Grade Semanal/i })).toBeInTheDocument();

    // Painel lateral Próximos trabalhos (desktop Stitch) exibe próximas avaliações/trabalhos
    const entregasAside = screen.getByRole('complementary', { name: /Próximos trabalhos/i });
    expect(within(entregasAside).getByText(/Modelagem ER & SQL/i)).toBeInTheDocument();

    // Alternar para Agenda atualiza aria-selected e exibe tabpanel Agenda
    await user.click(tabAgenda);
    expect(tabAgenda).toHaveAttribute('aria-selected', 'true');
    expect(tabGrade).toHaveAttribute('aria-selected', 'false');
    expect(await screen.findByRole('tabpanel', { name: /^Agenda$/i })).toBeInTheDocument();
  });
});
