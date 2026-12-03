import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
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

describe('DashboardView — Faltas rápidas em Aulas de Hoje', () => {
  it('registra falta com + Falta somando a duração do Encontro, marca como Registrada e permite Desfazer via toast', async () => {
    const user = userEvent.setup();
    // 2026-12-02 é Quarta-feira: ED2 (08:00, 2h — já tem 8h/15h) e Redes (14:00, 4h — tem 0h/15h)
    await renderDashboardDemo('ui-test-faltas-single', new Date(2026, 11, 2, 9, 0));

    const aulasSection = await screen.findByRole('region', { name: /Aulas de Hoje/i });
    const aulasItems = within(aulasSection).getAllByTestId('aula-hoje-item');
    const itemEd2 = aulasItems[0];

    const btnFalta = within(itemEd2).getByRole('button', { name: /\+ Falta/i });
    await user.click(btnFalta);

    // Botão vira "Registrada"
    expect(await within(itemEd2).findByRole('button', { name: /Registrada/i })).toBeInTheDocument();

    // Em Minhas Matérias, ED2 passa de 8h / 15h para 10h / 15h
    const materiasSection = screen.getByRole('region', { name: /Minhas Matérias/i });
    const linkEd2 = within(materiasSection).getByRole('link', { name: /Estruturas de Dados II/i });
    expect(linkEd2).toHaveTextContent('10h / 15h');

    // Toast exibe ação Desfazer
    const toast = screen.getByRole('status');
    expect(toast).toHaveTextContent(/Estruturas de Dados II/i);
    const btnDesfazer = within(toast).getByRole('button', { name: /Desfazer/i });
    await user.click(btnDesfazer);

    // Reverte para + Falta e 8h / 15h
    expect(await within(itemEd2).findByRole('button', { name: /\+ Falta/i })).toBeInTheDocument();
    expect(
      within(materiasSection).getByRole('link', { name: /Estruturas de Dados II/i }),
    ).toHaveTextContent('8h / 15h');
  });

  it('Faltei o dia todo registra apenas os Encontros pendentes de hoje e permite Desfazer o lote inteiro', async () => {
    const user = userEvent.setup();
    await renderDashboardDemo('ui-test-faltas-dia-todo', new Date(2026, 11, 2, 9, 0));

    const aulasSection = await screen.findByRole('region', { name: /Aulas de Hoje/i });
    const btnDiaTodo = within(aulasSection).getByRole('button', { name: /Faltei o dia todo/i });
    await user.click(btnDiaTodo);

    // Ambos os encontros (ED2 2h e Redes 4h) ficam marcados como Registrada
    const botoesRegistrada = await within(aulasSection).findAllByRole('button', {
      name: /Registrada/i,
    });
    expect(botoesRegistrada).toHaveLength(2);

    // Confirma atualização dos totais em Minhas Matérias
    const materiasSection = screen.getByRole('region', { name: /Minhas Matérias/i });
    expect(
      within(materiasSection).getByRole('link', { name: /Estruturas de Dados II/i }),
    ).toHaveTextContent('10h / 15h');
    expect(
      within(materiasSection).getByRole('link', { name: /Redes de Computadores/i }),
    ).toHaveTextContent('4h / 15h');

    // Desfaz o lote via toast
    const toast = screen.getByRole('status');
    await user.click(within(toast).getByRole('button', { name: /Desfazer/i }));

    const botoesMaisFalta = await within(aulasSection).findAllByRole('button', {
      name: /\+ Falta/i,
    });
    expect(botoesMaisFalta).toHaveLength(2);
    expect(
      within(materiasSection).getByRole('link', { name: /Estruturas de Dados II/i }),
    ).toHaveTextContent('8h / 15h');
    expect(
      within(materiasSection).getByRole('link', { name: /Redes de Computadores/i }),
    ).toHaveTextContent('0h / 15h');
  });
});
