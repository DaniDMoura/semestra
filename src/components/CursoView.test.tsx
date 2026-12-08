import { describe, it, expect } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { REGRAS_APROVACAO_PADRAO, SemestraBackup } from '@/domain/types';
import { CursoView } from './CursoView';

async function renderCursoComOnboarding(dbName: string) {
  const idb = new IDBFactory();
  const repository = createSemestraRepository({ indexedDB: idb, dbName });
  await repository.salvarOnboarding({
    faculdade: 'Universidade Federal Fluminense',
    nomeCurso: 'Engenharia de Software',
    cargaHorariaTotal: 3200,
    semestreNome: '2026.2',
    semestreInicio: '2026-08-10',
    semestreFim: '2026-12-18',
  });

  const utils = render(
    <SemestraProvider repository={repository}>
      <CursoView />
    </SemestraProvider>,
  );

  return { ...utils, repository };
}

describe('CursoView — Casca da Aba Curso', () => {
  it('exibe seletor segmentado, cabeçalho de integralização e estado vazio Grade não importada para usuário sem Matriz Curricular', async () => {
    const user = userEvent.setup();
    await renderCursoComOnboarding('ui-curso-empty');

    const tabGrade = await screen.findByRole('tab', { name: /Grade Curricular/i });
    const tabComp = screen.getByRole('tab', { name: /Horas Complementares/i });
    expect(tabGrade).toHaveAttribute('aria-selected', 'true');
    expect(tabComp).toHaveAttribute('aria-selected', 'false');

    // Cabeçalho de integralização (aguarda carga assíncrona do IndexedDB)
    expect(await screen.findByText(/0h \/ 3200h/i)).toBeInTheDocument();
    expect(screen.getByText(/Integralização/i)).toBeInTheDocument();
    expect(screen.getByText('0%')).toBeInTheDocument();

    // Estado vazio "Grade não importada" com CTAs
    expect(screen.getByText(/Grade não importada/i)).toBeInTheDocument();
    const importarLink = screen.getByRole('link', { name: /Importar.*com IA/i });
    expect(importarLink).toHaveAttribute('href', '/curso/importar');
    expect(
      screen.getByRole('button', { name: /Adicionar períodos manualmente/i }),
    ).toBeInTheDocument();

    // Alterna para a sub-aba Horas Complementares
    await user.click(tabComp);
    expect(tabComp).toHaveAttribute('aria-selected', 'true');
    expect(
      await screen.findByText(/Nenhuma atividade complementar registrada ainda/i),
    ).toBeInTheDocument();
  });

  it('exibe períodos colapsáveis, Optativas, totais de horas, itens da Matriz auto-gerada e ação Importar com IA', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-curso-demo' });
    await repository.carregarDadosDemonstracao();

    render(
      <SemestraProvider repository={repository}>
        <CursoView />
      </SemestraProvider>,
    );

    // Ação sempre disponível para Importar com IA
    const importarLink = await screen.findByRole('link', { name: /Importar com IA/i });
    expect(importarLink).toHaveAttribute('href', '/curso/importar');

    // Períodos auto-gerados e Optativas com botões colapsáveis
    const btnPeriodo1 = screen.getByRole('button', { name: /1º período/i });
    const btnPeriodo2 = screen.getByRole('button', { name: /2º período/i });
    const btnOptativas = screen.getByRole('button', { name: /Optativas/i });

    expect(btnPeriodo1).toHaveAttribute('aria-expanded', 'true');
    expect(btnPeriodo2).toHaveAttribute('aria-expanded', 'true');
    expect(btnOptativas).toHaveAttribute('aria-expanded', 'true');

    // Totais de horas nos períodos (demo tem 2 matérias de 60h = 120h no 1º período e 3 matérias de 60h = 180h no 2º período)
    expect(btnPeriodo1).toHaveTextContent(/120h/i);
    expect(btnPeriodo2).toHaveTextContent(/180h/i);
    expect(btnOptativas).toHaveTextContent(/0h/i);

    // Itens da Matriz visíveis
    expect(screen.getByText('Estruturas de Dados II')).toBeInTheDocument();
    expect(screen.getByText('Banco de Dados')).toBeInTheDocument();

    // Colapsar e expandir 2º período
    await user.click(btnPeriodo2);
    expect(btnPeriodo2).toHaveAttribute('aria-expanded', 'false');
    await waitFor(() => {
      expect(screen.queryByText('Estruturas de Dados II')).not.toBeInTheDocument();
    });

    await user.click(btnPeriodo2);
    expect(btnPeriodo2).toHaveAttribute('aria-expanded', 'true');
    expect(await screen.findByText('Estruturas de Dados II')).toBeInTheDocument();

    // Filtro sem resultados exibe mensagem amigável e permite limpar
    const grupoFiltros = screen.getByRole('group', { name: /Filtrar matérias por status/i });
    await user.click(within(grupoFiltros).getByRole('button', { name: 'Planejadas' }));
    expect(
      screen.getByText(/Nenhuma matéria encontrada para este filtro/i),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /Mostrar todas as matérias/i }));
    expect(screen.getByRole('button', { name: /1º período/i })).toBeInTheDocument();
  });

  it('deriva pré-requisitos (incluindo recursadas), exibe badges agregados por período e filtra com as 6 pílulas de status', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-curso-prereq-filtros' });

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
            nome: '2026.1',
            dataInicio: '2026-03-01',
            dataFim: '2026-07-10',
            ativo: false,
            arquivado: true,
            criadoEm: '2026-03-01T00:00:00.000Z',
          },
          {
            id: 'sem_2',
            nome: '2026.2',
            dataInicio: '2026-08-10',
            dataFim: '2026-12-18',
            ativo: true,
            arquivado: false,
            criadoEm: '2026-08-10T00:00:00.000Z',
          },
        ],
        materias: [
          // Programação I: reprovou em 2026.1, aprovou via VS em 2026.2 → Concluída
          {
            id: 'm_prog1_rep',
            semestreId: 'sem_1',
            itemMatrizId: 'item_prog1',
            nome: 'Programação I',
            icone: 'code',
            cargaHoraria: 60,
            limiteFaltasPercentual: 25,
            modoMedia: 'simples',
            situacao: 'Reprovado por nota',
            notaFinal: 3.5,
            encontros: [],
            avaliacoes: [],
            trabalhos: [],
            faltas: [],
            tarefas: [],
          },
          {
            id: 'm_prog1_aprov',
            semestreId: 'sem_2',
            itemMatrizId: 'item_prog1',
            nome: 'Programação I',
            icone: 'code',
            cargaHoraria: 60,
            limiteFaltasPercentual: 25,
            modoMedia: 'simples',
            situacao: 'Aprovado via VS',
            notaFinal: 6.0,
            encontros: [],
            avaliacoes: [],
            trabalhos: [],
            faltas: [],
            tarefas: [],
          },
          // Cálculo I: reprovou em 2026.1, cursando novamente em 2026.2 → Em curso (NÃO libera Cálculo II)
          {
            id: 'm_calc1_rep',
            semestreId: 'sem_1',
            itemMatrizId: 'item_calc1',
            nome: 'Cálculo I',
            icone: 'functions',
            cargaHoraria: 60,
            limiteFaltasPercentual: 25,
            modoMedia: 'simples',
            situacao: 'Reprovado por falta',
            notaFinal: 5.0,
            encontros: [],
            avaliacoes: [],
            trabalhos: [],
            faltas: [],
            tarefas: [],
          },
          {
            id: 'm_calc1_atual',
            semestreId: 'sem_2',
            itemMatrizId: 'item_calc1',
            nome: 'Cálculo I',
            icone: 'functions',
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
          periodos: [{ numero: 1 }, { numero: 2 }, { numero: 3 }, { numero: 4 }],
          itens: [
            // 1º período: 1 concluída → concluído (60h)
            {
              id: 'item_prog1',
              nome: 'Programação I',
              cargaHoraria: 60,
              periodo: 1,
              optativa: false,
              preRequisitos: [],
              planejada: false,
            },
            // 2º período: 1 em curso + 1 disponível (com pré-req satisfeito: Programação I) → em curso (120h)
            {
              id: 'item_calc1',
              nome: 'Cálculo I',
              cargaHoraria: 60,
              periodo: 2,
              optativa: false,
              preRequisitos: [],
              planejada: false,
            },
            {
              id: 'item_ed',
              nome: 'Estrutura de Dados',
              cargaHoraria: 60,
              periodo: 2,
              optativa: false,
              preRequisitos: ['item_prog1'],
              planejada: false,
            },
            // 3º período: 1 planejada → 1 planejada (60h)
            {
              id: 'item_bd',
              nome: 'Banco de Dados',
              cargaHoraria: 60,
              periodo: 3,
              optativa: false,
              preRequisitos: ['item_prog1'],
              planejada: true,
              semestrePlanejado: '2027.1',
            },
            // 4º período: 1 bloqueada (falta Cálculo I) → bloqueado (60h)
            {
              id: 'item_calc2',
              nome: 'Cálculo II',
              cargaHoraria: 60,
              periodo: 4,
              optativa: false,
              preRequisitos: ['item_calc1'],
              planejada: false,
            },
          ],
        },
        atividadesComplementares: [],
      },
    };

    await repository.importarSnapshot(snapshot);

    render(
      <SemestraProvider repository={repository}>
        <CursoView />
      </SemestraProvider>,
    );

    // Verifica os badges agregados e horas nos cabeçalhos dos períodos
    const btnP1 = await screen.findByRole('button', { name: /1º período/i });
    const btnP2 = screen.getByRole('button', { name: /2º período/i });
    const btnP3 = screen.getByRole('button', { name: /3º período/i });
    const btnP4 = screen.getByRole('button', { name: /4º período/i });

    expect(btnP1).toHaveTextContent(/60h/i);
    expect(btnP1).toHaveTextContent(/concluído/i);

    expect(btnP2).toHaveTextContent(/120h/i);
    expect(btnP2).toHaveTextContent(/em curso/i);

    expect(btnP3).toHaveTextContent(/60h/i);
    expect(btnP3).toHaveTextContent(/1 planejada/i);

    expect(btnP4).toHaveTextContent(/60h/i);
    expect(btnP4).toHaveTextContent(/bloqueado/i);

    // Verifica pré-requisitos cumpridos na matéria Disponível e pendentes na Bloqueada
    expect(screen.getByText(/Pré-req: Programação I/i)).toBeInTheDocument();
    expect(screen.getByText(/Falta: Cálculo I/i)).toBeInTheDocument();

    // Verifica todas as 6 pílulas de filtro
    const grupoFiltros = screen.getByRole('group', { name: /Filtrar matérias por status/i });
    const pillTodas = within(grupoFiltros).getByRole('button', { name: 'Todas' });
    const pillDisponiveis = within(grupoFiltros).getByRole('button', { name: 'Disponíveis' });
    const pillEmCurso = within(grupoFiltros).getByRole('button', { name: 'Em curso' });
    const pillPlanejadas = within(grupoFiltros).getByRole('button', { name: 'Planejadas' });
    const pillBloqueadas = within(grupoFiltros).getByRole('button', { name: 'Bloqueadas' });
    const pillConcluidas = within(grupoFiltros).getByRole('button', { name: 'Concluídas' });

    expect(pillTodas).toHaveAttribute('aria-pressed', 'true');

    // Filtra por Bloqueadas → apenas 4º período (Cálculo II) fica visível
    await user.click(pillBloqueadas);
    expect(pillBloqueadas).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('Cálculo II')).toBeInTheDocument();
    expect(screen.queryByText('Programação I')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /1º período/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /4º período/i })).toBeInTheDocument();

    // Filtra por Disponíveis → apenas 2º período (Estrutura de Dados) fica visível
    await user.click(pillDisponiveis);
    expect(screen.getByText('Estrutura de Dados')).toBeInTheDocument();
    expect(screen.queryByText('Cálculo I')).not.toBeInTheDocument();
    expect(screen.queryByText('Cálculo II')).not.toBeInTheDocument();

    // Filtra por Em curso → apenas Cálculo I
    await user.click(pillEmCurso);
    expect(screen.getByText('Cálculo I')).toBeInTheDocument();
    expect(screen.queryByText('Estrutura de Dados')).not.toBeInTheDocument();

    // Filtra por Planejadas → apenas Banco de Dados
    await user.click(pillPlanejadas);
    expect(screen.getByText('Banco de Dados')).toBeInTheDocument();
    expect(screen.queryByText('Cálculo I')).not.toBeInTheDocument();

    // Filtra por Concluídas → apenas Programação I
    await user.click(pillConcluidas);
    expect(screen.getByText('Programação I')).toBeInTheDocument();
    expect(screen.queryByText('Banco de Dados')).not.toBeInTheDocument();

    // Volta para Todas → todos os períodos retornam
    await user.click(pillTodas);
    expect(screen.getByRole('button', { name: /1º período/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /4º período/i })).toBeInTheDocument();
  });

  it('permite planejar matéria com rótulo opcional (no rascunho <label> ou planejada), exibe aviso suave em matéria Bloqueada e persiste sem criar semestre rascunho', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-curso-planejadas' });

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
            id: 'm_calc1',
            semestreId: 'sem_1',
            itemMatrizId: 'item_calc1',
            nome: 'Cálculo I',
            icone: 'functions',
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
              id: 'item_calc1',
              nome: 'Cálculo I',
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
              planejada: false,
            },
            {
              id: 'item_calc2',
              nome: 'Cálculo II',
              cargaHoraria: 60,
              periodo: 2,
              optativa: false,
              preRequisitos: ['item_calc1'],
              planejada: false,
            },
          ],
        },
        atividadesComplementares: [],
      },
    };

    await repository.importarSnapshot(snapshot);

    render(
      <SemestraProvider repository={repository}>
        <CursoView />
      </SemestraProvider>,
    );

    // 1) Planejar Banco de Dados (Disponível) com rótulo "2027.1"
    await user.click(await screen.findByRole('button', { name: /Planejar Banco de Dados/i }));
    const dialogBd = await screen.findByRole('dialog', { name: /Planejar Banco de Dados/i });
    expect(within(dialogBd).queryByRole('alert')).not.toBeInTheDocument();

    await user.type(within(dialogBd).getByLabelText(/Semestre alvo/i), '2027.1');
    await user.click(within(dialogBd).getByRole('button', { name: /Marcar como planejada/i }));

    // Badge "no rascunho 2027.1" e contador "1 planejada" no 2º período
    expect(await screen.findByText('no rascunho 2027.1')).toBeInTheDocument();
    const btnP2 = screen.getByRole('button', { name: /2º período/i });
    expect(btnP2).toHaveTextContent(/1 planejada/i);

    // 2) Planejar Cálculo II (Bloqueada por Cálculo I) → aviso suave listando pré-requisito pendente
    await user.click(screen.getByRole('button', { name: /Planejar Cálculo II/i }));
    const dialogCalc2 = await screen.findByRole('dialog', { name: /Planejar Cálculo II/i });
    const alerta = within(dialogCalc2).getByRole('alert');
    expect(alerta).toHaveTextContent(/Cálculo I/i);

    // Confirmar override sem rótulo → exibe badge "planejada" e contador "2 planejadas"
    await user.click(within(dialogCalc2).getByRole('button', { name: /Planejar mesmo assim/i }));

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /2º período/i })).toHaveTextContent(/2 planejadas/i);
    });
    expect(screen.getByText('planejada')).toBeInTheDocument();

    // 3) Filtro Planejadas isola as 2 matérias planejadas
    const grupoFiltros = screen.getByRole('group', { name: /Filtrar matérias por status/i });
    await user.click(within(grupoFiltros).getByRole('button', { name: 'Planejadas' }));
    expect(screen.getByText('Banco de Dados')).toBeInTheDocument();
    expect(screen.getByText('Cálculo II')).toBeInTheDocument();
    expect(screen.queryByText('Cálculo I')).not.toBeInTheDocument();

    // 4) Persistência no IndexedDB sem criar Semestre rascunho nem Matéria extra
    const estadoAposPlanejar = await repository.carregarEstado();
    expect(estadoAposPlanejar.semestres).toHaveLength(1);
    expect(estadoAposPlanejar.materias).toHaveLength(1);
    expect(
      estadoAposPlanejar.matrizCurricular?.itens.find((i) => i.id === 'item_bd'),
    ).toMatchObject({ planejada: true, semestrePlanejado: '2027.1' });
    expect(
      estadoAposPlanejar.matrizCurricular?.itens.find((i) => i.id === 'item_calc2'),
    ).toMatchObject({ planejada: true });

    // 5) Remover Cálculo II do planejamento
    await user.click(screen.getByRole('button', { name: /Editar planejamento de Cálculo II/i }));
    const dialogEditar = await screen.findByRole('dialog', { name: /Planejar Cálculo II/i });
    await user.click(within(dialogEditar).getByRole('button', { name: /Remover do planejamento/i }));

    await waitFor(() => {
      expect(screen.queryByText('Cálculo II')).not.toBeInTheDocument();
    });
    const estadoFinal = await repository.carregarEstado();
    expect(
      estadoFinal.matrizCurricular?.itens.find((i) => i.id === 'item_calc2')?.planejada,
    ).toBe(false);
  });
});
