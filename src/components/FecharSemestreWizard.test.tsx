import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { MotionProvider } from './MotionProvider';
import { REGRAS_APROVACAO_PADRAO, SemestraBackup } from '@/domain/types';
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

describe('FecharSemestreWizard — Wizard em 3 passos para arquivar Semestre e iniciar novo', () => {
  it('executa os 3 passos, exibe impacto no CR e horas, e arquiva/ativa atomicamente no IndexedDB', async () => {
    const user = userEvent.setup();
    const { repository } = await renderWizardDemo('ui-wizard-fechar-1');

    // Passo 1: Notas finais de 2026.2
    expect(await screen.findByText(/Passo 1 de 3/i)).toBeInTheDocument();
    expect(screen.getByText(/1\. notas/i)).toBeInTheDocument();
    expect(screen.getByText(/2\. impacto cr/i)).toBeInTheDocument();
    expect(screen.getByText(/3\. próximo/i)).toBeInTheDocument();
    expect(screen.getByText(/semestra · 2026\.2 · Universidade Federal Fluminense/i)).toBeInTheDocument();
    expect(screen.getByText(/Confirme as notas de 2026\.2/i)).toBeInTheDocument();

    const rowEd2 = screen.getByTestId('fechar-materia-mat_demo_ed2');
    const rowBd = screen.getByTestId('fechar-materia-mat_demo_bd');
    const rowRedes = screen.getByTestId('fechar-materia-mat_demo_redes');

    // Ajustar ED2 -> Aprovado via VS com nota 6.0
    await user.selectOptions(within(rowEd2).getByLabelText(/Situação/i), 'Aprovado via VS');
    const notaEd2 = within(rowEd2).getByLabelText(/Nota final/i);
    await user.clear(notaEd2);
    await user.type(notaEd2, '6.0');

    // Ajustar BD -> Aprovado com nota 9.0
    await user.selectOptions(within(rowBd).getByLabelText(/Situação/i), 'Aprovado');
    const notaBd = within(rowBd).getByLabelText(/Nota final/i);
    await user.clear(notaBd);
    await user.type(notaBd, '9.0');

    // Ajustar Redes -> Trancado (nota fica desabilitada/vazia)
    await user.selectOptions(within(rowRedes).getByLabelText(/Situação/i), 'Trancado');
    expect(within(rowRedes).getByLabelText(/Nota final/i)).toBeDisabled();

    // Avançar para Passo 2
    await user.click(screen.getByRole('button', { name: /Ver impacto no CR/i }));

    // Passo 2: Impacto no CR e Conclusão do Curso
    // Antes: 2026.1 (8.2, 8.8) -> CR 8,50, 120h / 3200h (4%)
    // Depois: + ED2 (6.0, 60h) + BD (9.0, 60h) + Redes (Trancado, 0h) -> CR 8,00 (-0,50), 240h / 3200h (8%, +120h)
    expect(screen.getByText(/Passo 2 de 3/i)).toBeInTheDocument();
    const impactCard = screen.getByRole('region', { name: /Impacto no seu histórico/i });
    expect(within(impactCard).getByText('8,00')).toBeInTheDocument();
    expect(within(impactCard).getByText('-0,50')).toBeInTheDocument();
    expect(within(impactCard).getByText('8%')).toBeInTheDocument();
    expect(within(impactCard).getByRole('progressbar')).toHaveAttribute('aria-valuenow', '8');
    expect(within(impactCard).getByText(/240h \/ 3\.200h/i)).toBeInTheDocument();
    expect(within(impactCard).getByText(/\+120h neste semestre/i)).toBeInTheDocument();

    // Avançar para Passo 3
    await user.click(screen.getByRole('button', { name: /Próximo semestre/i }));

    // Passo 3: Iniciar próximo semestre (pré-preenchido com 2027.1)
    expect(screen.getByText(/Passo 3 de 3/i)).toBeInTheDocument();
    const nomeInput = screen.getByLabelText(/Nome do novo semestre/i) as HTMLInputElement;
    expect(nomeInput.value).toBe('2027.1');

    const inicioInput = screen.getByLabelText(/Início/i);
    const fimInput = screen.getByLabelText(/Término/i);
    await user.clear(inicioInput);
    await user.type(inicioInput, '2027-03-08');
    await user.clear(fimInput);
    await user.type(fimInput, '2027-07-16');

    await user.click(screen.getByRole('button', { name: /Arquivar e iniciar/i }));

    // Verifica persistência atômica no IndexedDB e redirecionamento para /historico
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

  it('detecta matérias planejadas no Passo 3 e permite matriculá-las em 1 clique no próximo semestre limpando a marcação', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-wizard-planejadas' });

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
        preferencias: { tema: 'light', onboardingConcluido: true },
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

    // Passo 1 -> Passo 2 -> Passo 3
    expect(await screen.findByText(/Passo 1 de 3/i)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Ver impacto no CR/i }));
    await user.click(screen.getByRole('button', { name: /Próximo semestre/i }));

    // Passo 3: exibe opção de matrícula em 1 clique das 2 planejadas
    const checkbox = await screen.findByRole('checkbox', {
      name: /Matricular 2 matérias planejadas neste semestre/i,
    });
    expect(checkbox).toBeChecked();
    expect(screen.getByText('Banco de Dados')).toBeInTheDocument();
    expect(screen.getByText('Engenharia de Software')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Arquivar e iniciar/i }));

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
