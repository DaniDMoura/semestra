import { describe, it, expect } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider, useSemestra } from '@/context/SemestraProvider';
import { MateriaFaltasTab } from './MateriaFaltasTab';

function MateriaFaltasHarness({ materiaId }: { materiaId: string }) {
  const { state, loading } = useSemestra();
  if (loading) return null;
  const materia = state.materias.find((m) => m.id === materiaId);
  if (!materia) return null;
  return (
    <div>
      <span data-testid="situacao-atual">{materia.situacao}</span>
      <MateriaFaltasTab materia={materia} dataReferencia={new Date(2026, 11, 2, 9, 0)} />
    </div>
  );
}

describe('MateriaFaltasTab — Sub-aba Faltas no Detalhe da Matéria', () => {
  it('exibe consumo, saldo restante, registra falta avulsa que estoura o limite para Reprovado por falta, edita e desfaz', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-test-materia-faltas-crud',
    });
    await repository.carregarDadosDemonstracao();

    // mat_demo_ed2: 60h, 25% (15h limite), encontros de 2h, já tem 8h faltadas -> restam 7h (3 encontros)
    render(
      <SemestraProvider repository={repository}>
        <MateriaFaltasHarness materiaId="mat_demo_ed2" />
      </SemestraProvider>,
    );

    const consumoSection = await screen.findByRole('region', { name: /Consumo de Faltas/i });
    expect(consumoSection).toHaveTextContent('8h / 15h');
    expect(consumoSection).toHaveTextContent('53%');
    expect(consumoSection).toHaveTextContent(/7h/);
    expect(consumoSection).toHaveTextContent(/3 encontros/i);

    const progressbar = within(consumoSection).getByRole('progressbar');
    expect(progressbar).toHaveAttribute('aria-valuenow', '53');

    // Abre formulário "Registrar falta" (sem ícone "+" duplicado no texto)
    const btnRegistrar = within(consumoSection).getByRole('button', { name: /^Registrar falta$/i });
    expect(btnRegistrar).not.toHaveTextContent('+ Registrar falta');
    await user.click(btnRegistrar);

    // Seleciona modo "Horas avulsas"
    await user.click(screen.getByRole('button', { name: /Horas avulsas/i }));

    const inputHoras = screen.getByLabelText(/Horas faltadas/i);
    await user.clear(inputHoras);
    await user.type(inputHoras, '8');

    const inputData = screen.getByLabelText(/Data da falta/i);
    await user.clear(inputData);
    await user.type(inputData, '2026-11-25');

    const inputObs = screen.getByLabelText(/Observação/i);
    await user.type(inputObs, 'Viagem acadêmica');

    await user.click(screen.getByRole('button', { name: /Salvar falta/i }));

    // 8h + 8h = 16h > 15h -> Reprovado por falta!
    await waitFor(() => {
      expect(screen.getByTestId('situacao-atual')).toHaveTextContent('Reprovado por falta');
    });
    expect(consumoSection).toHaveTextContent('16h / 15h');
    expect(consumoSection).toHaveTextContent(/Reprovado por falta/i);

    // Histórico exibe o registro datado com observação, sem botões CRUD expostos antes do toque
    const historicoSection = screen.getByRole('region', { name: /Histórico de Faltas/i });
    expect(within(historicoSection).queryByRole('button', { name: /^Editar$/i })).not.toBeInTheDocument();
    const itemNovo = within(historicoSection).getByText('Viagem acadêmica').closest('li')!;
    expect(itemNovo).toHaveTextContent('25/11/2026');
    expect(itemNovo).toHaveTextContent('8h');

    // Toca no registro para abrir ações e edita 8h -> 4h (total 12h <= 15h -> volta para Em curso)
    await user.click(within(itemNovo).getByRole('button', { name: /25\/11\/2026/i }));
    await user.click(within(itemNovo).getByRole('button', { name: /^Editar$/i }));

    const editHoras = within(itemNovo).getByLabelText(/Horas/i);
    await user.clear(editHoras);
    await user.type(editHoras, '4');

    const editObs = within(itemNovo).getByLabelText(/Observação/i);
    await user.clear(editObs);
    await user.type(editObs, 'Faltei apenas um bloco');

    await user.click(within(itemNovo).getByRole('button', { name: /Salvar/i }));

    await waitFor(() => {
      expect(screen.getByTestId('situacao-atual')).toHaveTextContent('Em curso');
    });
    expect(consumoSection).toHaveTextContent('12h / 15h');
    expect(within(historicoSection).getByText('Faltei apenas um bloco')).toBeInTheDocument();

    // Toca no registro editado e desfaz (volta para 8h / 15h)
    const itemEditado = within(historicoSection)
      .getByText('Faltei apenas um bloco')
      .closest('li')!;
    await user.click(within(itemEditado).getByRole('button', { name: /25\/11\/2026/i }));
    await user.click(within(itemEditado).getByRole('button', { name: /Desfazer/i }));

    expect(await within(consumoSection).findByText(/8h \/ 15h/i)).toBeInTheDocument();
    expect(within(historicoSection).queryByText('Faltei apenas um bloco')).not.toBeInTheDocument();
  });

  it('permite registrar falta por Encontro somando automaticamente a duração do bloco (4h)', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-test-materia-faltas-encontro',
    });
    await repository.carregarDadosDemonstracao();

    // mat_demo_redes: 60h, 25% (15h limite), 1 encontro de 4h (Quarta 14:00), 0h faltadas
    render(
      <SemestraProvider repository={repository}>
        <MateriaFaltasHarness materiaId="mat_demo_redes" />
      </SemestraProvider>,
    );

    const consumoSection = await screen.findByRole('region', { name: /Consumo de Faltas/i });
    expect(consumoSection).toHaveTextContent('0h / 15h');
    expect(consumoSection).toHaveTextContent(/3 encontros/i);

    await user.click(within(consumoSection).getByRole('button', { name: /^Registrar falta$/i }));

    // Por padrão abre em "Por encontro" já selecionando o encontro de 4h
    await user.click(screen.getByRole('button', { name: /Salvar falta/i }));

    // 4h de 15h -> restam 11h -> floor(11/4) = 2 encontros
    expect(await within(consumoSection).findByText(/4h \/ 15h/i)).toBeInTheDocument();
    expect(consumoSection).toHaveTextContent(/11h/);
    expect(consumoSection).toHaveTextContent(/2 encontros/i);
  });
});
