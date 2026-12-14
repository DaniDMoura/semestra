import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { MotionProvider } from './MotionProvider';
import {
  REGRAS_APROVACAO_PADRAO,
  SITUACOES_HISTORICO,
  SemestraBackup,
} from '@/domain/types';
import { FecharSemestreWizard } from './FecharSemestreWizard';

const pushMock = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: pushMock }),
}));

beforeEach(() => {
  pushMock.mockReset();
});

async function renderWizardDemo(dbName: string) {
  const idb = new IDBFactory();
  const repository = createSemestraRepository({ indexedDB: idb, dbName });
  await repository.carregarDadosDemonstracao();

  const view = render(
    <MotionProvider>
      <SemestraProvider repository={repository}>
        <FecharSemestreWizard />
      </SemestraProvider>
    </MotionProvider>,
  );

  return { ...view, repository };
}

describe('FecharSemestreWizard — Tela única para arquivar Semestre e iniciar próximo', () => {
  it('renderiza em tela única sem stepper de 3 passos, com métricas abertas e conferência final compacta', async () => {
    await renderWizardDemo('ui-fechar-tela-unica');

    // Aguarda carregamento do estado do IndexedDB
    expect(
      await screen.findByText(/semestra · 2026\.2 · Universidade Federal Fluminense/i),
    ).toBeInTheDocument();

    const heading = screen.getByRole('heading', { name: /fechar semestre/i });
    const header = heading.closest('header');
    expect(header).not.toBeNull();
    expect(header?.className).not.toContain('border-b');

    // Sem stepper de 3 passos
    expect(screen.queryByText(/Passo 1 de 3/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/1\. notas/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/2\. impacto cr/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/3\. próximo/i)).not.toBeInTheDocument();

    // Faixa de métricas abertas no topo
    const metricsRegion = screen.getByRole('region', { name: /Impacto no seu histórico/i });
    expect(within(metricsRegion).getByText(/novo cr estimado/i)).toBeInTheDocument();
    expect(within(metricsRegion).getByText(/carga integralizada/i)).toBeInTheDocument();
    expect(within(metricsRegion).getByText(/\/ 3\.200h/i)).toBeInTheDocument();

    // Card conferência final em superfície escura bg-charcoal no dark mode
    const conferenciaHeading = screen.getByRole('heading', { name: /conferência final/i });
    const conferenciaSection = conferenciaHeading.closest('section');
    expect(conferenciaSection).not.toBeNull();
    const rowEd2 = screen.getByTestId('fechar-materia-mat_demo_ed2');
    const cardContainer = rowEd2.parentElement;
    expect(cardContainer?.className).toContain('dark:bg-charcoal');
    expect(cardContainer?.className).not.toContain('dark:bg-offwhite');

    // Linhas compactas sem inputs visíveis inicialmente e sem situação "Em VS"
    expect(within(rowEd2).queryByLabelText(/Nota final/i)).not.toBeInTheDocument();
    expect(within(rowEd2).queryByText(/^Em VS$/i)).not.toBeInTheDocument();

    // CTA final único em lowercase já visível na tela única
    expect(
      screen.getByRole('button', { name: /arquivar 2026\.2 e iniciar 2027\.1/i }),
    ).toBeInTheDocument();
  });

  it('expande edição inline ao tocar na matéria, atualiza CR/carga em tempo real e arquiva/ativa atomicamente no IndexedDB', async () => {
    const user = userEvent.setup();
    const { repository } = await renderWizardDemo('ui-fechar-inline-cr');

    expect(
      await screen.findByText(/semestra · 2026\.2 · Universidade Federal Fluminense/i),
    ).toBeInTheDocument();

    const rowEd2 = screen.getByTestId('fechar-materia-mat_demo_ed2');
    const rowBd = screen.getByTestId('fechar-materia-mat_demo_bd');
    const rowRedes = screen.getByTestId('fechar-materia-mat_demo_redes');

    // Tocar em ED2 expande edição inline e exibe apenas situações válidas do histórico (nunca "Em VS")
    await user.click(within(rowEd2).getByRole('button'));
    const selectEd2 = within(rowEd2).getByLabelText(/Situação/i) as HTMLSelectElement;
    const opcoes = Array.from(selectEd2.options).map((o) => o.value);
    expect(opcoes).toEqual([...SITUACOES_HISTORICO]);
    expect(opcoes).not.toContain('Em VS');
    expect(opcoes).not.toContain('Em curso');

    await user.selectOptions(selectEd2, 'Aprovado via VS');
    const notaEd2 = within(rowEd2).getByLabelText(/Nota final/i);
    await user.clear(notaEd2);
    await user.type(notaEd2, '6.0');

    // Tocar em BD expande e permite ajustar para Aprovado com nota 9.0
    await user.click(within(rowBd).getByRole('button'));
    await user.selectOptions(within(rowBd).getByLabelText(/Situação/i), 'Aprovado');
    const notaBd = within(rowBd).getByLabelText(/Nota final/i);
    await user.clear(notaBd);
    await user.type(notaBd, '9.0');

    // Tocar em Redes e ajustar para Trancado (nota fica desabilitada/vazia)
    await user.click(within(rowRedes).getByRole('button'));
    await user.selectOptions(within(rowRedes).getByLabelText(/Situação/i), 'Trancado');
    expect(within(rowRedes).getByLabelText(/Nota final/i)).toBeDisabled();

    // Métricas abertas no topo reagem em tempo real:
    // Antes: 2026.1 (8.2, 8.8) -> CR 8,50, 120h / 3200h (4%)
    // Depois: + ED2 (6.0, 60h) + BD (9.0, 60h) + Redes (Trancado, 0h) -> CR 8,00 (-0,50), 240h / 3.200h (8%)
    const metricsRegion = screen.getByRole('region', { name: /Impacto no seu histórico/i });
    expect(within(metricsRegion).getByText('8,00')).toBeInTheDocument();
    expect(within(metricsRegion).getByText('-0,50')).toBeInTheDocument();
    expect(within(metricsRegion).getByText('8%')).toBeInTheDocument();
    expect(within(metricsRegion).getByText('240h / 3.200h')).toBeInTheDocument();

    // Configurar datas do próximo semestre (pré-preenchido com 2027.1)
    const nomeInput = screen.getByLabelText(/Nome do novo semestre/i) as HTMLInputElement;
    expect(nomeInput.value).toBe('2027.1');

    const inicioInput = screen.getByLabelText(/Início/i);
    const fimInput = screen.getByLabelText(/Término/i);
    await user.clear(inicioInput);
    await user.type(inicioInput, '2027-03-08');
    await user.clear(fimInput);
    await user.type(fimInput, '2027-07-16');

    await user.click(
      screen.getByRole('button', { name: /arquivar 2026\.2 e iniciar 2027\.1/i }),
    );

    await vi.waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith('/historico');
    });

    const estadoFinal = await repository.carregarEstado();
    const sem20262 = estadoFinal.semestres.find((s) => s.nome === '2026.2')!;
    const sem20271 = estadoFinal.semestres.find((s) => s.nome === '2027.1')!;

    expect(sem20262.arquivado).toBe(true);
    expect(sem20262.ativo).toBe(false);
    expect(sem20271.ativo).toBe(true);
    expect(sem20271.arquivado).toBe(false);
    expect(sem20271.dataInicio).toBe('2027-03-08');
    expect(sem20271.dataFim).toBe('2027-07-16');

    const ed2Final = estadoFinal.materias.find((m) => m.id === 'mat_demo_ed2')!;
    const bdFinal = estadoFinal.materias.find((m) => m.id === 'mat_demo_bd')!;
    const redesFinal = estadoFinal.materias.find((m) => m.id === 'mat_demo_redes')!;

    expect(ed2Final.situacao).toBe('Aprovado via VS');
    expect(ed2Final.notaFinal).toBe(6.0);
    expect(bdFinal.situacao).toBe('Aprovado');
    expect(bdFinal.notaFinal).toBe(9.0);
    expect(redesFinal.situacao).toBe('Trancado');
    expect(redesFinal.notaFinal).toBeNull();
  });

  it('detecta matérias planejadas na tela única e permite matriculá-las em 1 clique no próximo semestre limpando a marcação', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-fechar-planejadas' });

    const snapshot: SemestraBackup = {
      schemaVersion: 2,
      exportedAt: '2026-08-20T12:00:00.000Z',
      data: {
        curso: {
          faculdade: 'UFF',
          nome: 'Engenharia de Software',
          cargaHorariaTotal: 3200,
          metaHorasComplementares: 200,
          limiteFaltasPercentual: 25,
          regrasAprovacao: REGRAS_APROVACAO_PADRAO,
        },
        preferencias: { tema: 'dark', onboardingConcluido: true },
        semestres: [
          {
            id: 'sem_1',
            nome: '2026.2',
            dataInicio: '2026-08-10',
            dataFim: '2026-12-18',
            ativo: true,
            arquivado: false,
            criadoEm: '2026-08-10T00:00:00.000Z',
          },
        ],
        materias: [
          {
            id: 'mat_prog1',
            semestreId: 'sem_1',
            itemMatrizId: 'item_prog1',
            nome: 'Programação I',
            icone: 'code',
            cargaHoraria: 60,
            limiteFaltasPercentual: 25,
            modoMedia: 'simples',
            situacao: 'Em curso',
            notaFinal: null,
            encontros: [],
            avaliacoes: [],
            trabalhos: [],
            faltas: [],
            tarefas: [],
          },
        ],
        matrizCurricular: {
          origem: 'importada',
          atualizadaEm: '2026-08-20T12:00:00.000Z',
          periodos: [{ numero: 1 }, { numero: 2 }],
          itens: [
            {
              id: 'item_prog1',
              nome: 'Programação I',
              cargaHoraria: 60,
              periodo: 1,
              optativa: false,
              preRequisitos: [],
              planejada: false,
            },
            {
              id: 'item_bd',
              nome: 'Banco de Dados',
              cargaHoraria: 60,
              periodo: 2,
              optativa: false,
              preRequisitos: [],
              planejada: true,
              semestrePlanejado: '2027.1',
            },
            {
              id: 'item_es',
              nome: 'Engenharia de Software',
              cargaHoraria: 60,
              periodo: 2,
              optativa: false,
              preRequisitos: [],
              planejada: true,
            },
          ],
        },
        atividadesComplementares: [],
      },
    };
    await repository.importarSnapshot(snapshot);

    render(
      <SemestraProvider repository={repository}>
        <FecharSemestreWizard />
      </SemestraProvider>,
    );

    const checkbox = await screen.findByRole('checkbox', {
      name: /Matricular 2 matérias planejadas neste semestre/i,
    });
    expect(checkbox).toBeChecked();
    expect(screen.getByText('Banco de Dados')).toBeInTheDocument();
    expect(screen.getByText('Engenharia de Software')).toBeInTheDocument();

    // Alterar nome do próximo semestre atualiza o CTA dinamicamente
    const nomeInput = screen.getByLabelText(/Nome do novo semestre/i);
    await user.clear(nomeInput);
    await user.type(nomeInput, '2027.1');

    await user.click(
      screen.getByRole('button', { name: /arquivar 2026\.2 e iniciar 2027\.1/i }),
    );

    await vi.waitFor(() => {
      expect(pushMock).toHaveBeenCalledWith('/historico');
    });

    const estadoFinal = await repository.carregarEstado();
    const sem20271 = estadoFinal.semestres.find((s) => s.nome === '2027.1' && s.ativo)!;
    const materiasNovo = estadoFinal.materias.filter((m) => m.semestreId === sem20271.id);
    expect(materiasNovo).toHaveLength(2);
    expect(materiasNovo.map((m) => m.itemMatrizId).sort()).toEqual(['item_bd', 'item_es']);

    const itensMatriz = estadoFinal.matrizCurricular?.itens ?? [];
    expect(itensMatriz.every((i) => !i.planejada && !i.semestrePlanejado)).toBe(true);
  });
});
