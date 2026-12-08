import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { MotionProvider } from './MotionProvider';
import { MateriaForm } from './MateriaForm';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock, back: vi.fn() }),
}));

async function setupComSemestre(dbName: string) {
  const idb = new IDBFactory();
  const repository = createSemestraRepository({ indexedDB: idb, dbName });
  const estado = await repository.salvarOnboarding({
    faculdade: 'Universidade Federal Fluminense',
    nomeCurso: 'Engenharia de Software',
    cargaHorariaTotal: 3200,
    semestreNome: '2026.2',
    semestreInicio: '2026-08-10',
    semestreFim: '2026-12-18',
  });
  return { repository, idb, semestreId: estado.semestres[0].id };
}

describe('MateriaForm — Cadastro, edição e exclusão de Matéria com múltiplos Encontros', () => {
  it('cadastra Matéria com múltiplos Encontros, cópia de horário entre dias e segundo bloco no mesmo dia', async () => {
    pushMock.mockReset();
    const user = userEvent.setup();
    const { repository } = await setupComSemestre('ui-test-materia-create');

    render(
      <MotionProvider>
        <SemestraProvider repository={repository}>
          <MateriaForm />
        </SemestraProvider>
      </MotionProvider>,
    );

    const nomeInput = await screen.findByLabelText(/Nome da matéria/i);
    expect(
      await screen.findByText(/semestra · 2026\.2 · Universidade Federal Fluminense/i),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Fechar formulário/i })).toBeInTheDocument();
    await user.type(nomeInput, 'Sistemas Operacionais');

    // Seleciona ícone Banco de Dados
    await user.click(screen.getByRole('radio', { name: /Banco de Dados/i }));

    // Carga horária e modo de média ponderada
    const cargaInput = screen.getByLabelText(/Carga horária/i);
    await user.clear(cargaInput);
    await user.type(cargaInput, '80');

    await user.click(screen.getByRole('radio', { name: /Ponderada/i }));

    // Seleciona Segunda e Quarta
    await user.click(screen.getByRole('button', { name: 'Seg' }));
    await user.click(screen.getByRole('button', { name: 'Qua' }));

    // Configura primeiro encontro (Segunda)
    const blocos = screen.getAllByTestId('encontro-item');
    expect(blocos).toHaveLength(2);

    const primeiroBloco = blocos[0];
    const horaInput = within(primeiroBloco).getByLabelText(/Horário/i);
    await user.clear(horaInput);
    await user.type(horaInput, '09:00');

    const duracaoInput = within(primeiroBloco).getByLabelText(/Duração/i);
    await user.clear(duracaoInput);
    await user.type(duracaoInput, '4');

    const localInput = within(primeiroBloco).getByLabelText(/Sala \/ Local/i);
    await user.type(localInput, 'Lab 102');

    // Usa o atalho para copiar horário/duração/local para os outros dias marcados
    await user.click(screen.getByRole('button', { name: /Copiar horário para outros dias/i }));

    // Adiciona um segundo bloco distinto na mesma Segunda-feira
    await user.click(within(primeiroBloco).getByRole('button', { name: /Outro bloco/i }));

    const blocosAtualizados = screen.getAllByTestId('encontro-item');
    expect(blocosAtualizados).toHaveLength(3);

    // Configura o segundo bloco da Segunda (índice 1)
    const segundoBlocoSegunda = blocosAtualizados[1];
    const horaBloco2 = within(segundoBlocoSegunda).getByLabelText(/Horário/i);
    await user.clear(horaBloco2);
    await user.type(horaBloco2, '14:00');

    // Professor, sala padrão e link rápido
    await user.type(screen.getByLabelText(/Professor/i), 'Prof. Ana Lima');
    await user.type(screen.getByLabelText(/Sala \/ Bloco padrão/i), 'Bloco C, Sala 201');
    await user.type(screen.getByLabelText(/Link rápido/i), 'https://classroom.google.com/so');

    await user.click(screen.getByRole('button', { name: /Salvar matéria/i }));

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      expect(persisted.materias).toHaveLength(1);
      const materia = persisted.materias[0];
      expect(materia.nome).toBe('Sistemas Operacionais');
      expect(materia.icone).toBe('database');
      expect(materia.cargaHoraria).toBe(80);
      expect(materia.modoMedia).toBe('ponderada');
      expect(materia.professor).toBe('Prof. Ana Lima');
      expect(materia.encontros).toHaveLength(3);

      // Encontro da Quarta herdou horário, duração e local da cópia
      const encontroQuarta = materia.encontros.find((e) => e.diaSemana === 3);
      expect(encontroQuarta).toMatchObject({
        diaSemana: 3,
        horarioInicio: '09:00',
        duracaoHoras: 4,
        local: 'Lab 102',
      });

      // Dois blocos distintos na Segunda
      const encontrosSegunda = materia.encontros.filter((e) => e.diaSemana === 1);
      expect(encontrosSegunda).toHaveLength(2);
      expect(encontrosSegunda.map((e) => e.horarioInicio)).toEqual(['09:00', '14:00']);
    });

    expect(pushMock).toHaveBeenCalledWith('/');
  });

  it('permite editar e excluir uma Matéria existente persistindo no IndexedDB', async () => {
    pushMock.mockReset();
    const user = userEvent.setup();
    const { repository, semestreId } = await setupComSemestre('ui-test-materia-edit-delete');

    const materia = await repository.criarMateria({
      semestreId,
      nome: 'Compiladores',
      icone: 'code',
      cargaHoraria: 60,
      limiteFaltasPercentual: 25,
      modoMedia: 'simples',
      professor: 'Prof. Paulo',
      sala: 'Sala 105',
      encontros: [{ diaSemana: 2, horarioInicio: '10:00', duracaoHoras: 2, local: 'Sala 105' }],
    });

    const { unmount } = render(
      <SemestraProvider repository={repository}>
        <MateriaForm materiaId={materia.id} />
      </SemestraProvider>,
    );

    const nomeInput = await screen.findByLabelText(/Nome da matéria/i);
    expect(nomeInput).toHaveValue('Compiladores');

    await user.clear(nomeInput);
    await user.type(nomeInput, 'Compiladores I');
    await user.click(screen.getByRole('button', { name: /Salvar alterações/i }));

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      expect(persisted.materias[0].nome).toBe('Compiladores I');
    });

    unmount();

    // Reabre em modo edição e exclui a matéria
    render(
      <SemestraProvider repository={repository}>
        <MateriaForm materiaId={materia.id} />
      </SemestraProvider>,
    );

    await screen.findByDisplayValue('Compiladores I');
    await user.click(screen.getByRole('button', { name: /Excluir matéria/i }));
    await user.click(screen.getByRole('button', { name: /Confirmar exclusão/i }));

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      expect(persisted.materias).toHaveLength(0);
    });
    expect(pushMock).toHaveBeenCalledWith('/');
  });
});
