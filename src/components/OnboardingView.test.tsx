import { describe, it, expect } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { MotionProvider } from './MotionProvider';
import { OnboardingView } from './OnboardingView';

function renderOnboarding(dbName: string) {
  const idb = new IDBFactory();
  const repository = createSemestraRepository({ indexedDB: idb, dbName });
  render(
    <MotionProvider>
      <SemestraProvider repository={repository}>
        <OnboardingView />
      </SemestraProvider>
    </MotionProvider>,
  );
  return { repository };
}

describe('OnboardingView — fluxo em 3 etapas com Importação IA e atalhos', () => {
  it('Etapa 1 -> Etapa 2 (Adicionar matérias depois) pula a Etapa 3 e conclui com regras personalizadas', async () => {
    const user = userEvent.setup();
    const { repository } = renderOnboarding('ui-onboarding-manual-skip-step3');

    // Etapa 1
    expect(await screen.findByText('1 / 3')).toBeInTheDocument();

    const inputFaculdade = screen.getByLabelText(/faculdade/i);
    const inputCurso = screen.getByLabelText(/^curso$/i);
    const inputSemestre = screen.getByLabelText(/semestre atual/i);
    const inputFaltas = screen.getByLabelText(/limite de faltas/i);

    await user.type(inputFaculdade, 'UFF');
    await user.type(inputCurso, 'Ciência da Computação');
    await user.clear(inputSemestre);
    await user.type(inputSemestre, '2026.2');
    await user.clear(inputFaltas);
    await user.type(inputFaltas, '20');

    await user.click(screen.getByRole('button', { name: /continuar/i }));

    // Etapa 2
    expect(await screen.findByText('2 / 3')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Monte sua grade em segundos/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Adicionar matérias depois/i }));

    const inputMedia = screen.getByLabelText(/média aprovação/i);
    const inputVs = screen.getByLabelText(/mínimo para vs/i);
    await user.clear(inputMedia);
    await user.type(inputMedia, '7,0');
    await user.clear(inputVs);
    await user.type(inputVs, '5,0');

    await user.click(screen.getByRole('button', { name: /começar semestre|concluir/i }));

    await waitFor(async () => {
      const estado = await repository.carregarEstado();
      expect(estado.preferencias.onboardingConcluido).toBe(true);
    });

    const estadoFinal = await repository.carregarEstado();
    expect(estadoFinal.curso).toMatchObject({
      faculdade: 'UFF',
      nome: 'Ciência da Computação',
      limiteFaltasPercentual: 20,
      regrasAprovacao: {
        mediaDireta: 7,
        faixaVsMin: 5,
        notaMinimaVs: 7,
      },
    });
    expect(estadoFinal.semestres).toHaveLength(1);
    expect(estadoFinal.semestres[0]?.nome).toBe('2026.2');
    expect(estadoFinal.materias).toEqual([]);
    expect(estadoFinal.matrizCurricular).toBeNull();
  });

  it('Etapa 1 -> Etapa 2 (Importar grade com IA) -> Etapa 3 matricula matérias selecionadas e marca períodos anteriores como Dispensado', async () => {
    const user = userEvent.setup();
    const { repository } = renderOnboarding('ui-onboarding-ai-3steps');

    // Etapa 1
    await user.type(await screen.findByLabelText(/faculdade/i), 'UFF');
    await user.type(screen.getByLabelText(/^curso$/i), 'Eng. Software');
    const inputSemestre = screen.getByLabelText(/semestre atual/i);
    await user.clear(inputSemestre);
    await user.type(inputSemestre, '2026.2');
    await user.click(screen.getByRole('button', { name: /continuar/i }));

    // Etapa 2 (modo IA selecionado por padrão)
    expect(await screen.findByText('2 / 3')).toBeInTheDocument();
    const btnContinuarEtapa2 = screen.getByRole('button', { name: /continuar/i });
    expect(btnContinuarEtapa2).toBeDisabled();

    const jsonMatriz = JSON.stringify({
      curso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      metaHorasComplementares: 200,
      periodos: [
        {
          numero: 1,
          materias: [{ nome: 'Programação I', ch: 60, prereq: [] }],
        },
        {
          numero: 2,
          materias: [{ nome: 'Cálculo I', ch: 60, prereq: [] }],
        },
        {
          numero: 3,
          materias: [
            { nome: 'Estruturas de Dados II', ch: 60, prereq: ['Programação I'] },
            { nome: 'Banco de Dados', ch: 60, prereq: ['Programação I'] },
          ],
        },
      ],
    });

    const textarea = screen.getByLabelText(/cole o json gerado/i);
    await user.click(textarea);
    await user.paste(jsonMatriz);

    // Prévia exibe metadados extraídos
    expect(await screen.findByText(/pronto para importar/i)).toBeInTheDocument();
    expect(screen.getByText('Engenharia de Software')).toBeInTheDocument();
    expect(screen.getByText('3.200h')).toBeInTheDocument();
    expect(screen.getByText('200h')).toBeInTheDocument();
    expect(btnContinuarEtapa2).toBeEnabled();

    await user.click(btnContinuarEtapa2);

    // Etapa 3
    expect(await screen.findByText('3 / 3')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Tudo pronto para 2026\.2/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/1º período/i)).toBeInTheDocument();
    expect(screen.getByText(/2º período/i)).toBeInTheDocument();
    expect(screen.getByText(/3º período/i)).toBeInTheDocument();

    // Seleciona as matérias do 3º período
    await user.click(screen.getByRole('button', { name: /Estruturas de Dados II/i }));
    await user.click(screen.getByRole('button', { name: /Banco de Dados/i }));

    // Ativa atalho opcional de marcar períodos anteriores como Dispensado
    const toggleAnteriores = await screen.findByRole('switch', {
      name: /períodos anteriores/i,
    });
    await user.click(toggleAnteriores);

    await user.click(screen.getByRole('button', { name: /começar semestre/i }));

    await waitFor(async () => {
      const estado = await repository.carregarEstado();
      expect(estado.preferencias.onboardingConcluido).toBe(true);
    });

    const estadoFinal = await repository.carregarEstado();
    expect(estadoFinal.curso).toMatchObject({
      faculdade: 'UFF',
      nome: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      metaHorasComplementares: 200,
    });
    expect(estadoFinal.matrizCurricular?.origem).toBe('importada');

    const semAtivo = estadoFinal.semestres.find((s) => s.ativo && !s.arquivado)!;
    const matriculadas = estadoFinal.materias.filter((m) => m.semestreId === semAtivo.id);
    expect(matriculadas.map((m) => m.nome).sort()).toEqual([
      'Banco de Dados',
      'Estruturas de Dados II',
    ]);
    expect(matriculadas.every((m) => m.situacao === 'Em curso' && m.encontros.length === 0)).toBe(
      true,
    );

    const semAnterior = estadoFinal.semestres.find((s) => s.arquivado)!;
    const dispensadas = estadoFinal.materias.filter((m) => m.semestreId === semAnterior.id);
    expect(dispensadas.map((m) => m.nome).sort()).toEqual(['Cálculo I', 'Programação I']);
    expect(dispensadas.every((m) => m.situacao === 'Dispensado' && m.notaFinal === null)).toBe(
      true,
    );
  });

  it('Etapa 3 calcula período de referência pela moda quando há dependência de período anterior e mantém a dependência matriculada', async () => {
    const user = userEvent.setup();
    const { repository } = renderOnboarding('ui-onboarding-ai-retake-cutoff');

    // Etapa 1
    await user.type(await screen.findByLabelText(/faculdade/i), 'UFF');
    await user.type(screen.getByLabelText(/^curso$/i), 'Eng. Software');
    const inputSemestre = screen.getByLabelText(/semestre atual/i);
    await user.clear(inputSemestre);
    await user.type(inputSemestre, '2026.2');
    await user.click(screen.getByRole('button', { name: /continuar/i }));

    // Etapa 2
    expect(await screen.findByText('2 / 3')).toBeInTheDocument();
    const jsonMatriz = JSON.stringify({
      curso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      periodos: [
        {
          numero: 1,
          materias: [{ nome: 'Programação I', ch: 60, prereq: [] }],
        },
        {
          numero: 2,
          materias: [
            { nome: 'Cálculo II', ch: 60, prereq: [] },
            { nome: 'Álgebra Linear', ch: 60, prereq: [] },
          ],
        },
        {
          numero: 3,
          materias: [{ nome: 'Estruturas de Dados', ch: 60, prereq: [] }],
        },
        {
          numero: 4,
          materias: [
            { nome: 'Banco de Dados', ch: 60, prereq: [] },
            { nome: 'Sistemas Operacionais', ch: 60, prereq: [] },
          ],
        },
      ],
    });

    const textarea = screen.getByLabelText(/cole o json gerado/i);
    await user.click(textarea);
    await user.paste(jsonMatriz);
    expect(await screen.findByText(/pronto para importar/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /continuar/i }));

    // Etapa 3: estudante do 4º período puxando Cálculo II (2º período) como dependência
    expect(await screen.findByText('3 / 3')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Banco de Dados/i }));
    await user.click(screen.getByRole('button', { name: /Sistemas Operacionais/i }));
    await user.click(screen.getByRole('button', { name: /Cálculo II/i }));

    // Deve sugerir 1º ao 3º período (3 matérias não selecionadas: Programação I, Álgebra Linear, Estruturas de Dados)
    expect(screen.getByText(/1º ao 3º período \(3 matérias\)/i)).toBeInTheDocument();

    const toggleAnteriores = screen.getByRole('switch', {
      name: /períodos anteriores/i,
    });
    await user.click(toggleAnteriores);

    await user.click(screen.getByRole('button', { name: /começar semestre/i }));

    await waitFor(async () => {
      const estado = await repository.carregarEstado();
      expect(estado.preferencias.onboardingConcluido).toBe(true);
    });

    const estadoFinal = await repository.carregarEstado();
    const semAtivo = estadoFinal.semestres.find((s) => s.ativo && !s.arquivado)!;
    const matriculadas = estadoFinal.materias.filter((m) => m.semestreId === semAtivo.id);
    expect(matriculadas.map((m) => m.nome).sort()).toEqual([
      'Banco de Dados',
      'Cálculo II',
      'Sistemas Operacionais',
    ]);
    expect(matriculadas.every((m) => m.situacao === 'Em curso')).toBe(true);

    const semAnterior = estadoFinal.semestres.find((s) => s.arquivado)!;
    const dispensadas = estadoFinal.materias.filter((m) => m.semestreId === semAnterior.id);
    expect(dispensadas.map((m) => m.nome).sort()).toEqual([
      'Estruturas de Dados',
      'Programação I',
      'Álgebra Linear',
    ]);
    expect(dispensadas.every((m) => m.situacao === 'Dispensado' && m.notaFinal === null)).toBe(
      true,
    );
  });

  it('mantém atalhos discretos na Etapa 1 para carregar demonstração e importar backup JSON', async () => {
    const user = userEvent.setup();
    const { repository } = renderOnboarding('ui-onboarding-demo-shortcut');

    const btnDemo = await screen.findByRole('button', { name: /demonstração/i });
    await user.click(btnDemo);

    await waitFor(async () => {
      const estado = await repository.carregarEstado();
      expect(estado.preferencias.onboardingConcluido).toBe(true);
      expect(estado.materias.length).toBeGreaterThanOrEqual(4);
    });
  });

  it('permite importar backup JSON pelo atalho discreto na Etapa 1', async () => {
    const user = userEvent.setup();

    // Gera um backup válido usando um repositório auxiliar
    const repoOrigem = createSemestraRepository({
      indexedDB: new IDBFactory(),
      dbName: 'ui-onboarding-backup-source',
    });
    await repoOrigem.carregarDadosDemonstracao();
    const snapshot = await repoOrigem.exportarSnapshot();

    const { repository } = renderOnboarding('ui-onboarding-backup-shortcut');

    const fileInput = (await screen.findByLabelText(
      /Selecionar arquivo de backup JSON/i,
    )) as HTMLInputElement;
    const arquivo = new File([JSON.stringify(snapshot)], 'semestra-backup.json', {
      type: 'application/json',
    });

    await user.upload(fileInput, arquivo);

    const btnConfirmar = await screen.findByRole('button', { name: /Confirmar restauração/i });
    await user.click(btnConfirmar);

    await waitFor(async () => {
      const estado = await repository.carregarEstado();
      expect(estado.preferencias.onboardingConcluido).toBe(true);
      expect(estado.curso?.nome).toBe('Engenharia de Software');
    });
  });
});
