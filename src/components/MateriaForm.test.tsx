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
  it(
    'cadastra Matéria com múltiplos Encontros, cópia de horário entre dias e segundo bloco no mesmo dia',
    async () => {
      pushMock.mockReset();
      const user = userEvent.setup({ delay: null });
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

    // Carga horária e sala / bloco na linha principal
    const cargaInput = screen.getByLabelText(/carga horária/i);
    await user.clear(cargaInput);
    await user.type(cargaInput, '80');

    const salaInput = screen.getByLabelText(/sala \/ bloco/i);
    await user.type(salaInput, 'Bloco C, Sala 201');

    // Seleciona Segunda e Quarta pelos pills de inicial única (S T Q Q S S)
    const segundaBtn = screen.getByRole('button', { name: 'Segunda' });
    const quartaBtn = screen.getByRole('button', { name: 'Quarta' });
    expect(segundaBtn).toHaveTextContent('S');
    expect(quartaBtn).toHaveTextContent('Q');
    await user.click(segundaBtn);
    await user.click(quartaBtn);

    // Configura primeiro encontro (Segunda)
    const blocos = screen.getAllByTestId('encontro-item');
    expect(blocos).toHaveLength(2);

    const primeiroBloco = blocos[0];
    const horaInput = within(primeiroBloco).getByLabelText(/horário/i);
    await user.clear(horaInput);
    await user.type(horaInput, '09:00');

    const duracaoInput = within(primeiroBloco).getByLabelText(/duração/i);
    await user.clear(duracaoInput);
    await user.type(duracaoInput, '4');

    const localInput = within(primeiroBloco).getByLabelText(/sala \/ local/i);
    await user.clear(localInput);
    await user.type(localInput, 'Lab 102');

    // Usa o atalho para copiar horário/duração/local para os outros dias marcados
    await user.click(screen.getByRole('button', { name: /copiar horário para outros dias/i }));

    // Adiciona um segundo bloco distinto na mesma Segunda-feira
    await user.click(within(primeiroBloco).getByRole('button', { name: /outro bloco/i }));

    const blocosAtualizados = screen.getAllByTestId('encontro-item');
    expect(blocosAtualizados).toHaveLength(3);

    // Configura o segundo bloco da Segunda (índice 1)
    const segundoBlocoSegunda = blocosAtualizados[1];
    const horaBloco2 = within(segundoBlocoSegunda).getByLabelText(/horário/i);
    await user.clear(horaBloco2);
    await user.type(horaBloco2, '14:00');

    // Opções avançadas iniciam recolhidas; ao expandir, permite configurar limite, modo de média, professor e link
    expect(screen.queryByLabelText(/limite de faltas/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/professor/i)).not.toBeInTheDocument();

    const accordionBtn = screen.getByRole('button', { name: /opções avançadas/i });
    expect(accordionBtn).toHaveAttribute('aria-expanded', 'false');
    await user.click(accordionBtn);
    expect(accordionBtn).toHaveAttribute('aria-expanded', 'true');

    const limiteInput = screen.getByLabelText(/limite de faltas/i);
    await user.clear(limiteInput);
    await user.type(limiteInput, '30');

    await user.click(screen.getByRole('radio', { name: /ponderada/i }));
    await user.type(screen.getByLabelText(/professor/i), 'Prof. Ana Lima');
    await user.type(screen.getByLabelText(/link rápido/i), 'https://classroom.google.com/so');

    await user.click(screen.getByRole('button', { name: /salvar matéria/i }));

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      expect(persisted.materias).toHaveLength(1);
      const materia = persisted.materias[0];
      expect(materia.nome).toBe('Sistemas Operacionais');
      expect(materia.icone).toBe('database');
      expect(materia.cargaHoraria).toBe(80);
      expect(materia.limiteFaltasPercentual).toBe(30);
      expect(materia.modoMedia).toBe('ponderada');
      expect(materia.sala).toBe('Bloco C, Sala 201');
      expect(materia.professor).toBe('Prof. Ana Lima');
      expect(materia.linkRapido).toBe('https://classroom.google.com/so');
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

    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/'));
    },
    15000,
  );

  it(
    'permite editar e excluir uma Matéria existente persistindo no IndexedDB',
    async () => {
      pushMock.mockReset();
      const user = userEvent.setup({ delay: null });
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
    await waitFor(() => expect(pushMock).toHaveBeenCalledWith('/'));
    },
    15000,
  );

  it(
    'exibe os campos na ordem Stitch com vocabulário Matéria, pills S T Q Q S S e preserva opções avançadas na edição',
    async () => {
      pushMock.mockReset();
      const user = userEvent.setup({ delay: null });
    const { repository, semestreId } = await setupComSemestre('ui-test-materia-order-advanced');

    const { unmount } = render(
      <SemestraProvider repository={repository}>
        <MateriaForm />
      </SemestraProvider>,
    );

    const nomeInput = await screen.findByLabelText(/nome da matéria/i);
    expect(screen.queryByText(/disciplina/i)).not.toBeInTheDocument();

    const cargaInput = screen.getByLabelText(/carga horária/i);
    const salaInput = screen.getByLabelText(/sala \/ bloco/i);
    const iconeGroup = screen.getByRole('radiogroup', { name: /ícone identificador/i });
    expect(within(iconeGroup).getAllByRole('radio')).toHaveLength(16);
    const diasHeading = screen.getByText(/dias e horários/i);
    const opcoesBtn = screen.getByRole('button', { name: /opções avançadas/i });

    // Verifica ordem dos elementos no DOM
    expect(nomeInput.compareDocumentPosition(cargaInput) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(cargaInput.compareDocumentPosition(salaInput) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(salaInput.compareDocumentPosition(iconeGroup) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(iconeGroup.compareDocumentPosition(diasHeading) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(diasHeading.compareDocumentPosition(opcoesBtn) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();

    // Verifica os 6 pills de dias com inicial única S T Q Q S S
    const diasEsperados = [
      ['Segunda', 'S'],
      ['Terça', 'T'],
      ['Quarta', 'Q'],
      ['Quinta', 'Q'],
      ['Sexta', 'S'],
      ['Sábado', 'S'],
    ] as const;
    for (const [nomeDia, inicial] of diasEsperados) {
      expect(screen.getByRole('button', { name: nomeDia })).toHaveTextContent(inicial);
    }

    unmount();

    // Edita matéria existente preservando e depois alterando opções avançadas
    const materia = await repository.criarMateria({
      semestreId,
      nome: 'Redes de Computadores',
      icone: 'lan',
      cargaHoraria: 60,
      limiteFaltasPercentual: 20,
      modoMedia: 'ponderada',
      professor: 'Prof. Carlos',
      sala: 'Bloco A, 101',
      linkRapido: 'https://classroom.google.com/redes',
      encontros: [],
    });

    render(
      <SemestraProvider repository={repository}>
        <MateriaForm materiaId={materia.id} />
      </SemestraProvider>,
    );

    const editNome = await screen.findByLabelText(/nome da matéria/i);
    expect(editNome).toHaveValue('Redes de Computadores');
    expect(screen.getByLabelText(/sala \/ bloco/i)).toHaveValue('Bloco A, 101');

    // Expande opções avançadas e verifica valores carregados + edição
    await user.click(screen.getByRole('button', { name: /opções avançadas/i }));
    const editLimite = screen.getByLabelText(/limite de faltas/i);
    expect(editLimite).toHaveValue(20);
    expect(screen.getByRole('radio', { name: /ponderada/i })).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByLabelText(/professor/i)).toHaveValue('Prof. Carlos');
    expect(screen.getByLabelText(/link rápido/i)).toHaveValue('https://classroom.google.com/redes');

    await user.clear(editLimite);
    await user.type(editLimite, '15');
    await user.click(screen.getByRole('button', { name: /salvar alterações/i }));

    await waitFor(async () => {
      const persisted = await repository.carregarEstado();
      const atualizada = persisted.materias.find((m) => m.id === materia.id);
      expect(atualizada?.limiteFaltasPercentual).toBe(15);
      expect(atualizada?.modoMedia).toBe('ponderada');
      expect(atualizada?.professor).toBe('Prof. Carlos');
      expect(atualizada?.linkRapido).toBe('https://classroom.google.com/redes');
    });
    },
    15000,
  );
});
