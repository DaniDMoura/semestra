import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { DashboardView } from './DashboardView';

async function renderDashboardDemo(dbName: string, dataReferencia: Date) {
  const idb = new IDBFactory();
  const repository = createSemestraRepository({ indexedDB: idb, dbName });
  await repository.carregarDadosDemonstracao();

  return render(
    <SemestraProvider repository={repository}>
      <DashboardView dataReferencia={dataReferencia} />
    </SemestraProvider>,
  );
}

describe('DashboardView — Progresso do Curso, Aulas de Hoje e Minhas Matérias', () => {
  it('exibe Progresso do Curso, barra temporal do Semestre ativo, Aulas de Hoje ordenadas e Minhas Matérias com links', async () => {
    // 2026-12-02 é Quarta-feira (diaSemana = 3)
    // Demo tem 2026.2 (2026-08-10 a 2026-12-18) -> 114/130 dias = 88%
    // Demo tem 2 matérias aprovadas em 2026.1 (60h + 60h = 120h de 3200h -> 4%, faltam 3080h)
    await renderDashboardDemo('ui-test-dashboard-quarta', new Date(2026, 11, 2, 9, 0));

    // Card Progresso do Curso
    const hero = await screen.findByRole('region', { name: /Progresso do Curso/i });
    expect(within(hero).getByText('Engenharia de Software')).toBeInTheDocument();
    expect(within(hero).getByText('4%')).toBeInTheDocument();
    expect(within(hero).getByText(/120h \/ 3200h/i)).toBeInTheDocument();
    expect(within(hero).getByText(/Faltam 3080h/i)).toBeInTheDocument();
    expect(within(hero).getByText(/2026\.2/)).toBeInTheDocument();
    expect(within(hero).getByText(/10\/08 a 18\/12/)).toBeInTheDocument();
    expect(within(hero).getByText('88%')).toBeInTheDocument();

    // Seção Aulas de Hoje (Quarta: 08:00 Estruturas de Dados II 2h, 14:00 Redes 4h)
    const aulasSection = screen.getByRole('region', { name: /Aulas de Hoje/i });
    const aulasItems = within(aulasSection).getAllByTestId('aula-hoje-item');
    expect(aulasItems).toHaveLength(2);
    expect(aulasItems[0]).toHaveTextContent('Estruturas de Dados II');
    expect(aulasItems[0]).toHaveTextContent('08:00');
    expect(aulasItems[0]).toHaveTextContent('Bloco B, Sala 304');
    expect(aulasItems[0]).toHaveTextContent('2h');

    expect(aulasItems[1]).toHaveTextContent('Redes de Computadores');
    expect(aulasItems[1]).toHaveTextContent('14:00');
    expect(aulasItems[1]).toHaveTextContent('Bloco A, Sala 201');
    expect(aulasItems[1]).toHaveTextContent('4h');

    // Seção Minhas Matérias (3 ativas em 2026.2)
    const materiasSection = screen.getByRole('region', { name: /Minhas Matérias/i });
    expect(within(materiasSection).getByText(/3 ativas/i)).toBeInTheDocument();

    const linkEd2 = within(materiasSection).getByRole('link', { name: /Estruturas de Dados II/i });
    expect(linkEd2).toHaveAttribute('href', '/materias/mat_demo_ed2');
    expect(linkEd2).toHaveTextContent('Em VS');
    expect(linkEd2).toHaveTextContent('5,4');

    const linkBd = within(materiasSection).getByRole('link', { name: /Banco de Dados/i });
    expect(linkBd).toHaveAttribute('href', '/materias/mat_demo_bd');
    expect(linkBd).toHaveTextContent('Em curso');
    expect(linkBd).toHaveTextContent('8,8');
  });

  it('exibe estado vazio amigável em Aulas de Hoje quando não há aula no dia atual', async () => {
    // 2026-12-06 é Domingo
    await renderDashboardDemo('ui-test-dashboard-domingo', new Date(2026, 11, 6, 10, 0));

    const aulasSection = await screen.findByRole('region', { name: /Aulas de Hoje/i });
    expect(within(aulasSection).getByText(/Nenhuma aula agendada para hoje/i)).toBeInTheDocument();
  });

  it('exibe Próximas Avaliações ordenadas por data com link direto para a Agenda', async () => {
    // 2026-12-02: 04/12 Modelagem ER & SQL (BD), 08/12 P2 (ED2), 10/12 P2 (BD)
    await renderDashboardDemo('ui-test-dashboard-proximas', new Date(2026, 11, 2, 9, 0));

    const proximasSection = await screen.findByRole('region', { name: /Próximas Avaliações/i });
    const verAgendaLink = within(proximasSection).getByRole('link', { name: /Ver agenda/i });
    expect(verAgendaLink).toHaveAttribute('href', '/grade?tab=agenda');

    const itens = within(proximasSection).getAllByTestId('proxima-avaliacao-item');
    expect(itens).toHaveLength(3);
    expect(itens[0]).toHaveTextContent('Modelagem ER & SQL · Banco de Dados');
    expect(itens[0]).toHaveTextContent('04/12');
    expect(itens[1]).toHaveTextContent('P2 · Estruturas de Dados II');
    expect(itens[1]).toHaveTextContent('08/12');
    expect(itens[2]).toHaveTextContent('P2 · Banco de Dados');
    expect(itens[2]).toHaveTextContent('10/12');
  });

  it('exibe Progresso do Curso combinado com Atividades Complementares respeitando o teto da meta e detalhamento explícito', async () => {
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-test-dashboard-progresso-combinado',
    });
    await repository.carregarDadosDemonstracao();
    // Demo tem 120h em matérias aprovadas (de 3200h)
    await repository.atualizarMetaHorasComplementares(200);
    await repository.criarAtividadeComplementar({
      titulo: 'Monitoria de ED',
      categoria: 'Ensino',
      horas: 160,
    });
    await repository.criarAtividadeComplementar({
      titulo: 'Curso de Arquitetura',
      categoria: 'Curso',
      horas: 100,
    });
    // Total bruto = 260h, mas teto é 200h -> combinado = 120 + 200 = 320h / 3200h (10%, faltam 2880h)

    render(
      <SemestraProvider repository={repository}>
        <DashboardView dataReferencia={new Date(2026, 11, 2, 9, 0)} />
      </SemestraProvider>,
    );

    const hero = await screen.findByRole('region', { name: /Progresso do Curso/i });
    expect(within(hero).getByText('10%')).toBeInTheDocument();
    expect(within(hero).getByText(/320h \/ 3200h/i)).toBeInTheDocument();
    expect(within(hero).getByText(/Faltam 2880h/i)).toBeInTheDocument();
    expect(within(hero).getByText(/120h matérias \+ 200h compl\./i)).toBeInTheDocument();
  });
});
