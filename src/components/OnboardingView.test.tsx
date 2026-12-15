import { describe, it, expect } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { ReleasesProvider } from '@/context/ReleasesProvider';
import { MotionProvider } from './MotionProvider';
import { OnboardingView } from './OnboardingView';

function renderOnboarding(dbName: string, currentVersion?: string) {
  const idb = new IDBFactory();
  const repository = createSemestraRepository({ indexedDB: idb, dbName });
  render(
    <MotionProvider>
      <SemestraProvider repository={repository}>
        {currentVersion ? (
          <ReleasesProvider currentVersion={currentVersion} releases={[]}>
            <OnboardingView />
          </ReleasesProvider>
        ) : (
          <OnboardingView />
        )}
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

    // Etapa 2 (escolha limpa em 1 viewport, modo IA selecionado por padrão)
    expect(await screen.findByText('2 / 3')).toBeInTheDocument();
    expect(screen.queryByLabelText(/cole o json gerado/i)).not.toBeInTheDocument();
    const btnContinuarEscolha = screen.getByRole('button', { name: /continuar/i });
    expect(btnContinuarEscolha).toBeEnabled();

    // Avançar no modo IA abre a sub-etapa dedicada de importação
    await user.click(btnContinuarEscolha);
    expect(screen.getByText('2 / 3')).toBeInTheDocument();

    const btnContinuarSubEtapa = screen.getByRole('button', { name: /continuar/i });
    expect(btnContinuarSubEtapa).toBeDisabled();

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
    expect(btnContinuarSubEtapa).toBeEnabled();

    await user.click(btnContinuarSubEtapa);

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

    // Etapa 2 -> sub-etapa IA
    expect(await screen.findByText('2 / 3')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /continuar/i }));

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

  it('permite voltar da sub-etapa de importação IA para a escolha limpa da Etapa 2 preservando as regras', async () => {
    const user = userEvent.setup();
    renderOnboarding('ui-onboarding-step2-substep-back');

    // Etapa 1
    await user.type(await screen.findByLabelText(/faculdade/i), 'UFF');
    await user.type(screen.getByLabelText(/^curso$/i), 'Engenharia de Software');
    await user.click(screen.getByRole('button', { name: /continuar/i }));

    // Etapa 2 — escolha limpa
    expect(await screen.findByText('2 / 3')).toBeInTheDocument();
    expect(screen.queryByLabelText(/cole o json gerado/i)).not.toBeInTheDocument();

    const inputMedia = screen.getByLabelText(/média aprovação/i);
    await user.clear(inputMedia);
    await user.type(inputMedia, '7,0');

    // Entra na sub-etapa de importação IA
    await user.click(screen.getByRole('button', { name: /continuar/i }));
    expect(screen.getByLabelText(/cole o json gerado/i)).toBeInTheDocument();

    // Volta para a escolha da Etapa 2
    await user.click(screen.getByRole('button', { name: /voltar/i }));
    expect(screen.queryByLabelText(/cole o json gerado/i)).not.toBeInTheDocument();
    expect(screen.getByLabelText(/média aprovação/i)).toHaveValue('7,0');
  });

  it('Etapa 3 destaca apenas o círculo de seleção em linhas neutras e suporta seleção por período e optativas', async () => {
    const user = userEvent.setup();
    renderOnboarding('ui-onboarding-step3-row-style');

    await user.type(await screen.findByLabelText(/faculdade/i), 'UFF');
    await user.type(screen.getByLabelText(/^curso$/i), 'Engenharia de Software');
    await user.click(screen.getByRole('button', { name: /continuar/i }));

    // Etapa 2 -> sub-etapa IA -> Etapa 3
    await user.click(await screen.findByRole('button', { name: /continuar/i }));
    const jsonMatriz = JSON.stringify({
      curso: 'Engenharia de Software',
      periodos: [
        {
          numero: 1,
          materias: [
            { nome: 'Algoritmos', ch: 60, prereq: [] },
            { nome: 'Cálculo I', ch: 60, prereq: [] },
          ],
        },
      ],
      optativas: [{ nome: 'Tópicos em IA', ch: 60, prereq: [] }],
    });

    const textarea = screen.getByLabelText(/cole o json gerado/i);
    await user.click(textarea);
    await user.paste(jsonMatriz);
    await user.click(screen.getByRole('button', { name: /continuar/i }));

    expect(await screen.findByText('3 / 3')).toBeInTheDocument();

    const headingPeriodo = screen.getByRole('heading', { name: /1º período/i });
    const headingOptativas = screen.getByRole('heading', { name: /optativas/i });
    expect(headingPeriodo.className).not.toContain('uppercase');
    expect(headingOptativas.className).not.toContain('uppercase');

    const rowAlgoritmos = screen.getByRole('button', { name: /Algoritmos/i });
    expect(rowAlgoritmos).toHaveAttribute('aria-pressed', 'false');

    await user.click(rowAlgoritmos);
    expect(rowAlgoritmos).toHaveAttribute('aria-pressed', 'true');
    // Linha selecionada preserva superfície neutra (charcoal/white) em vez de bg-navy
    expect(rowAlgoritmos.className).not.toContain('bg-navy');
    expect(rowAlgoritmos.className).toContain('dark:bg-charcoal');

    // Círculo direito de seleção recebe bg-blue-tint
    const circulo = rowAlgoritmos.querySelector('span.rounded-full');
    expect(circulo?.className).toContain('bg-blue-tint');

    // Permite selecionar optativa também
    const rowOptativa = screen.getByRole('button', { name: /Tópicos em IA/i });
    await user.click(rowOptativa);
    expect(rowOptativa).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText(/2 matérias · 120h/i)).toBeInTheDocument();
  });

  it('exibe dinamicamente a versão major.minor do ReleasesProvider no cabeçalho', async () => {
    renderOnboarding('ui-onboarding-dynamic-version', '2.4.1');

    expect(await screen.findByText('semestra · v2.4')).toBeInTheDocument();
  });
});
