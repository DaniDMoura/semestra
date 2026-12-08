import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { MotionProvider } from './MotionProvider';
import { HistoricoView } from './HistoricoView';

async function renderHistoricoDemo(dbName: string) {
  const idb = new IDBFactory();
  const repository = createSemestraRepository({ indexedDB: idb, dbName });
  await repository.carregarDadosDemonstracao();

  return render(
    <MotionProvider>
      <SemestraProvider repository={repository}>
        <HistoricoView />
      </SemestraProvider>
    </MotionProvider>,
  );
}

describe('HistoricoView — Histórico & CR, Lançamento Rápido e Semestres Arquivados', () => {
  it('exibe card Navy com CR acumulado, gráfico SVG, card do Semestre ativo e acordeão de Semestres arquivados', async () => {
    await renderHistoricoDemo('ui-historico-view-1');

    // Demo tem 2026.1 arquivado com Cálculo II (8.2, 60h) e POO (8.8, 60h) -> CR 8,50, 120h / 3200h
    await screen.findByText('Cálculo II');
    const hero = screen.getByRole('region', { name: /CR Geral Acumulado/i });
    expect(within(hero).getByTestId('cr-geral-valor')).toHaveTextContent('8,50');
    expect(within(hero).getByText(/2 matérias concluídas/i)).toBeInTheDocument();
    expect(within(hero).getByRole('img', { name: /Evolução do CR/i })).toBeInTheDocument();

    // Card Semestre Ativo
    const ativoCard = screen.getByRole('region', { name: /Semestre Ativo/i });
    expect(within(ativoCard).getByText('2026.2')).toBeInTheDocument();
    expect(within(ativoCard).getByText(/Em andamento/i)).toBeInTheDocument();
    const fecharLink = within(ativoCard).getByRole('link', {
      name: /Fechar Semestre \/ Iniciar Novo/i,
    });
    expect(fecharLink).toHaveAttribute('href', '/semestres/fechar');

    // Acordeão Semestres Anteriores (2026.1 expandido por padrão)
    const arquivadosSection = screen.getByRole('region', { name: /Semestres Anteriores/i });
    expect(within(arquivadosSection).getByText('2026.1')).toBeInTheDocument();
    expect(within(arquivadosSection).getByText('Cálculo II')).toBeInTheDocument();
    expect(within(arquivadosSection).getByText('Programação Orientada a Objetos')).toBeInTheDocument();
  });

  it('permite lançar histórico rápido criando novo Semestre arquivado e atualizando CR, variação e horas imediatamente', async () => {
    const user = userEvent.setup();
    await renderHistoricoDemo('ui-historico-rapido-1');

    await screen.findByText('Cálculo II');

    // Abre modal Lançar histórico rápido
    const botoesRapido = screen.getAllByRole('button', { name: /Lançar histórico rápido/i });
    await user.click(botoesRapido[0]);

    const dialog = await screen.findByRole('dialog', { name: /Lançar histórico rápido/i });
    await user.type(within(dialog).getByLabelText(/Nome da matéria/i), 'Física I');
    await user.type(within(dialog).getByLabelText(/Semestre/i), '2025.2');
    const cargaInput = within(dialog).getByLabelText(/Carga horária/i);
    await user.clear(cargaInput);
    await user.type(cargaInput, '60');
    await user.selectOptions(within(dialog).getByLabelText(/Situação da Matéria/i), 'Aprovado');
    await user.type(within(dialog).getByLabelText(/Nota final/i), '6.5');

    await user.click(within(dialog).getByRole('button', { name: /Salvar no histórico/i }));

    // Novo CR geral: (6.5 + 8.2 + 8.8) / 3 = 7.833... -> 7,83
    // Variação vs 2025.2 (6.50): 7.833 - 6.50 = +1,33 vs 2025.2
    // Horas concluídas: 120 + 60 = 180h / 3200h
    const hero = screen.getByRole('region', { name: /CR Geral Acumulado/i });
    expect(await within(hero).findByText(/\+1,33 vs 2025\.2/i)).toBeInTheDocument();
    expect(within(hero).getByTestId('cr-geral-valor')).toHaveTextContent('7,83');
    expect(within(hero).getByText(/3 matérias concluídas/i)).toBeInTheDocument();
    expect(screen.getByText(/180h \/ 3200h/i)).toBeInTheDocument();
  });

  it('permite editar e excluir registros no acordeão de Semestres arquivados recalculando o CR', async () => {
    const user = userEvent.setup();
    await renderHistoricoDemo('ui-historico-edit-delete-1');

    await screen.findByText('Cálculo II');
    const arquivadosSection = screen.getByRole('region', { name: /Semestres Anteriores/i });

    // Editar Cálculo II (nota 8.2 -> 10.0)
    await user.click(within(arquivadosSection).getByRole('button', { name: /Editar Cálculo II/i }));

    const editDialog = await screen.findByRole('dialog', { name: /Editar registro do histórico/i });
    const notaInput = within(editDialog).getByLabelText(/Nota final/i);
    await user.clear(notaInput);
    await user.type(notaInput, '10');
    await user.click(within(editDialog).getByRole('button', { name: /Salvar alterações/i }));

    // CR agora: (10.0 + 8.8) / 2 = 9,40
    const hero = screen.getByRole('region', { name: /CR Geral Acumulado/i });
    await screen.findByText(/CR 9,40/i);
    expect(within(hero).getByTestId('cr-geral-valor')).toHaveTextContent('9,40');

    // Excluir Programação Orientada a Objetos
    await user.click(
      within(arquivadosSection).getByRole('button', {
        name: /Excluir Programação Orientada a Objetos/i,
      }),
    );

    // CR agora: 10,00 e 1 matéria concluída (60h)
    expect(await within(hero).findByText(/1 matéria concluída/i)).toBeInTheDocument();
    expect(within(hero).getByTestId('cr-geral-valor')).toHaveTextContent('10,00');
    expect(within(arquivadosSection).queryByText('Programação Orientada a Objetos')).not.toBeInTheDocument();
  });

  it('permite recolher e expandir acordeão de semestre arquivado e exibe painel de Integralização', async () => {
    const user = userEvent.setup();
    await renderHistoricoDemo('ui-historico-stitch-v11');

    await screen.findByText('Cálculo II');

    // Painel Integralização (layout Stitch v1.1) exibe horas concluídas, total e percentual
    const integralizacao = screen.getByRole('region', { name: /Integralização/i });
    expect(within(integralizacao).getByText('120h')).toBeInTheDocument();
    expect(within(integralizacao).getByText(/de 3200h/i)).toBeInTheDocument();
    expect(within(integralizacao).getByText('4%')).toBeInTheDocument();

    // Acordeão 2026.1 inicia expandido e pode ser recolhido e reaberto
    const arquivadosSection = screen.getByRole('region', { name: /Semestres Anteriores/i });
    const toggleBtn = within(arquivadosSection).getByRole('button', { name: /2026\.1/i });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');

    await user.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');

    await user.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    expect(await within(arquivadosSection).findByText('Cálculo II')).toBeInTheDocument();
  });

  it('exibe estado vazio do gráfico e de semestres anteriores quando não há histórico arquivado', async () => {
    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-historico-vazio' });
    await repository.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Ciência da Computação',
      cargaHorariaTotal: 3000,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-01',
      semestreFim: '2026-12-18',
    });

    render(
      <MotionProvider>
        <SemestraProvider repository={repository}>
          <HistoricoView />
        </SemestraProvider>
      </MotionProvider>,
    );

    expect(
      await screen.findByRole('img', { name: /Evolução do CR sem semestres concluídos/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Nenhum semestre arquivado ainda/i)).toBeInTheDocument();
  });
});
