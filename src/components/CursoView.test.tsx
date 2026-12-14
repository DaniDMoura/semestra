import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { analisarJsonMatrizCurricular } from '@/domain/matriz-io';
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
    expect(await screen.findByText(/0h \/ 3\.200h/i)).toBeInTheDocument();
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

  it('permite editar meta, cadastrar, editar, filtrar por categoria e excluir Atividades Complementares com teto no progresso do curso', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-curso-complementares-crud',
    });
    await repository.carregarDadosDemonstracao();
    // Demo tem 120h em matérias aprovadas de 3200h

    render(
      <SemestraProvider repository={repository}>
        <CursoView abaInicial="complementares" />
      </SemestraProvider>,
    );

    // 1. Configura meta via atalho "Editar meta"
    const editarMetaBtn = await screen.findByRole('button', { name: /Editar meta/i });
    await user.click(editarMetaBtn);

    const metaInput = await screen.findByLabelText(/Meta de horas complementares/i);
    await user.clear(metaInput);
    await user.type(metaInput, '100');
    await user.click(screen.getByRole('button', { name: /Salvar meta/i }));

    const resumoComp = screen.getByRole('region', { name: /Resumo de horas complementares/i });
    await waitFor(() => {
      expect(within(resumoComp).getByText('0h')).toBeInTheDocument();
      expect(within(resumoComp).getByText(/\/ 100h/i)).toBeInTheDocument();
      expect(within(resumoComp).getByText(/Faltam 100h/i)).toBeInTheDocument();
    });

    // 2. Cadastra 1ª atividade (Ensino, 60h, com data, certificado e observação)
    await user.click(screen.getByRole('button', { name: /Registrar atividade/i }));
    const dialog = await screen.findByRole('dialog');

    await user.type(within(dialog).getByLabelText(/Título/i), 'Monitoria de Estruturas de Dados');
    await user.selectOptions(within(dialog).getByLabelText(/Categoria/i), 'Ensino');
    await user.type(within(dialog).getByLabelText(/Horas/i), '60');
    await user.type(within(dialog).getByLabelText(/Data/i), '2026-05-12');
    await user.type(
      within(dialog).getByLabelText(/Link do certificado/i),
      'https://certificados.uff.br/ed',
    );
    await user.type(within(dialog).getByLabelText(/Observação/i), 'Monitoria voluntária');
    await user.click(within(dialog).getByRole('button', { name: /Salvar atividade/i }));

    // Verifica exibição imediata, link do certificado e atualização da integralização (120 + 60 = 180h)
    expect(await screen.findByText('Monitoria de Estruturas de Dados')).toBeInTheDocument();
    const certLink = screen.getByRole('link', { name: /Certificado/i });
    expect(certLink).toHaveAttribute('href', 'https://certificados.uff.br/ed');
    expect(screen.getByText('Monitoria voluntária')).toBeInTheDocument();
    expect(within(resumoComp).getByText('60%')).toBeInTheDocument();

    const integralizacao = screen.getByRole('region', { name: /Integralização do Curso/i });
    expect(within(integralizacao).getByText(/180h \/ 3\.200h/i)).toBeInTheDocument();
    expect(within(integralizacao).getByText(/120h matérias \+ 60h compl\./i)).toBeInTheDocument();

    // 3. Cadastra 2ª atividade (Evento, 70h) -> total bruto 130h, mas teto na integralização é 100h (120 + 100 = 220h)
    await user.click(screen.getByRole('button', { name: /Registrar atividade/i }));
    const dialog2 = await screen.findByRole('dialog');
    await user.type(within(dialog2).getByLabelText(/Título/i), 'Semana da Computação UFF');
    await user.selectOptions(within(dialog2).getByLabelText(/Categoria/i), 'Evento');
    await user.type(within(dialog2).getByLabelText(/Horas/i), '70');
    await user.click(within(dialog2).getByRole('button', { name: /Salvar atividade/i }));

    expect(await screen.findByText('Semana da Computação UFF')).toBeInTheDocument();
    await waitFor(() => {
      // Barra de complementares mostra 130h / 100h (100%)
      expect(within(resumoComp).getByText('130h')).toBeInTheDocument();
      expect(within(resumoComp).getByText('100%')).toBeInTheDocument();
      // Integralização aplica teto de 100h: 120 + 100 = 220h / 3200h
      expect(within(integralizacao).getByText(/220h \/ 3\.200h/i)).toBeInTheDocument();
      expect(
        within(integralizacao).getByText(/120h matérias \+ 100h compl\./i),
      ).toBeInTheDocument();
    });

    // 4. Filtra por categoria (Evento vs Todas)
    const filtros = screen.getByRole('group', { name: /Filtrar atividades por categoria/i });
    await user.click(within(filtros).getByRole('button', { name: 'Evento' }));
    expect(screen.getByText('Semana da Computação UFF')).toBeInTheDocument();
    expect(screen.queryByText('Monitoria de Estruturas de Dados')).not.toBeInTheDocument();

    await user.click(within(filtros).getByRole('button', { name: 'Todas' }));
    expect(screen.getByText('Monitoria de Estruturas de Dados')).toBeInTheDocument();
    expect(screen.getByText('Semana da Computação UFF')).toBeInTheDocument();

    // 5. Edita atividade existente
    await user.click(
      screen.getByRole('button', { name: /Editar Semana da Computação UFF/i }),
    );
    const dialogEdit = await screen.findByRole('dialog');
    const horasEditInput = within(dialogEdit).getByLabelText(/Horas/i);
    await user.clear(horasEditInput);
    await user.type(horasEditInput, '20');
    await user.click(within(dialogEdit).getByRole('button', { name: /Salvar alterações/i }));

    // Agora total = 60 + 20 = 80h / 100h (80%) e integralização = 120 + 80 = 200h
    await waitFor(() => {
      expect(within(resumoComp).getByText('80h')).toBeInTheDocument();
      expect(within(resumoComp).getByText('80%')).toBeInTheDocument();
      expect(within(integralizacao).getByText(/200h \/ 3\.200h/i)).toBeInTheDocument();
    });

    // 6. Exclui atividade e confirma persistência no IndexedDB
    await user.click(
      screen.getByRole('button', { name: /Excluir Semana da Computação UFF/i }),
    );
    await waitFor(() => {
      expect(screen.queryByText('Semana da Computação UFF')).not.toBeInTheDocument();
      expect(within(resumoComp).getByText('60h')).toBeInTheDocument();
      expect(within(integralizacao).getByText(/180h \/ 3\.200h/i)).toBeInTheDocument();
    });

    const estadoPersistido = await repository.carregarEstado();
    expect(estadoPersistido.curso?.metaHorasComplementares).toBe(100);
    expect(estadoPersistido.atividadesComplementares).toHaveLength(1);
    expect(estadoPersistido.atividadesComplementares[0].titulo).toBe(
      'Monitoria de Estruturas de Dados',
    );
  });

  it('exibe estados vazios guiados em Horas Complementares quando meta é 0h e não há atividades (sem NaN e com CTAs diretos)', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-curso-comp-empty-zero-meta',
    });
    await repository.salvarOnboarding({
      faculdade: 'Universidade Federal Fluminense',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });

    render(
      <SemestraProvider repository={repository}>
        <CursoView abaInicial="complementares" />
      </SemestraProvider>,
    );

    const resumoComp = await screen.findByRole('region', {
      name: /Resumo de horas complementares/i,
    });
    const barraProgresso = within(resumoComp).getByRole('progressbar', {
      name: /Progresso de horas complementares/i,
    });
    expect(barraProgresso).toHaveAttribute('aria-valuenow', '0');
    expect(within(resumoComp).getByText('0%')).toBeInTheDocument();
    expect(resumoComp.textContent).not.toMatch(/NaN/i);

    // Estado guiado para meta em 0h com CTA direto para abrir o editor inline
    const btnDefinirMeta = within(resumoComp).getByRole('button', { name: /Definir meta/i });
    await user.click(btnDefinirMeta);

    const metaInput = await within(resumoComp).findByLabelText(/Meta de horas complementares/i);
    await user.clear(metaInput);
    await user.type(metaInput, '120');
    await user.click(within(resumoComp).getByRole('button', { name: /Salvar meta/i }));

    await waitFor(() => {
      expect(within(resumoComp).getByText(/\/ 120h/i)).toBeInTheDocument();
      expect(within(resumoComp).getByText(/Faltam 120h/i)).toBeInTheDocument();
    });

    // Estado vazio guiado para 0 atividades com CTA direto que abre o modal de registro
    expect(
      screen.getByText(/Nenhuma atividade complementar registrada ainda/i),
    ).toBeInTheDocument();
    const btnPrimeiraAtividade = screen.getByRole('button', {
      name: /Registrar primeira atividade/i,
    });
    await user.click(btnPrimeiraAtividade);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('usa o layout Bento em Horas Complementares sem qualquer badge de validação e oferece CTA para limpar filtro de categoria sem resultados', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-curso-comp-bento-no-validation',
    });
    await repository.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });
    await repository.atualizarMetaHorasComplementares(200);
    await repository.criarAtividadeComplementar({
      titulo: 'Monitoria de Estruturas de Dados',
      categoria: 'Ensino',
      horas: 60,
      data: '2026-05-12',
    });
    await repository.criarAtividadeComplementar({
      titulo: 'Semana da Computação UFF',
      categoria: 'Evento',
      horas: 20,
      data: '2026-06-04',
    });

    render(
      <SemestraProvider repository={repository}>
        <CursoView abaInicial="complementares" />
      </SemestraProvider>,
    );

    const painel = await screen.findByRole('tabpanel', { name: /Horas Complementares/i });

    // Contagem imediata (80h / 200h = 40%) e ausência estrita de status/fluxo de validação
    expect(await within(painel).findByText('Monitoria de Estruturas de Dados')).toBeInTheDocument();
    expect(within(painel).getByText('80h')).toBeInTheDocument();
    expect(within(painel).getByText('40%')).toBeInTheDocument();
    expect(painel.textContent).not.toMatch(/em validação|validada|aguardando validação/i);

    // Lista em grid bento 2 colunas
    const lista = within(painel).getByRole('list', { name: /Atividades complementares registradas/i });
    expect(lista.className).toContain('grid');
    expect(lista.className).toContain('sm:grid-cols-2');

    // Filtro sem resultados oferece CTA para limpar
    const filtros = within(painel).getByRole('group', {
      name: /Filtrar atividades por categoria/i,
    });
    await user.click(within(filtros).getByRole('button', { name: 'Pesquisa' }));
    expect(
      within(painel).getByText(/Nenhuma atividade registrada na categoria Pesquisa/i),
    ).toBeInTheDocument();

    await user.click(
      within(painel).getByRole('button', { name: /Mostrar todas as categorias/i }),
    );
    expect(within(painel).getByText('Monitoria de Estruturas de Dados')).toBeInTheDocument();
    expect(within(painel).getByText('Semana da Computação UFF')).toBeInTheDocument();
  });

  it('exporta a Matriz Curricular limpa via botão Exportar Matriz sem vazar dados pessoais', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-curso-export' });
    await repository.carregarDadosDemonstracao();

    let blobCapturado: Blob | null = null;
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    const createObjectURLMock = vi.fn((obj: Blob | MediaSource) => {
      blobCapturado = obj as Blob;
      return 'blob:mock-matriz';
    });
    const revokeObjectURLMock = vi.fn();
    URL.createObjectURL = createObjectURLMock;
    URL.revokeObjectURL = revokeObjectURLMock;

    const anchorClickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    try {
      render(
        <SemestraProvider repository={repository}>
          <CursoView />
        </SemestraProvider>,
      );

      const btnExportar = await screen.findByRole('button', { name: /Exportar Matriz/i });
      await user.click(btnExportar);

      await waitFor(() => {
        expect(createObjectURLMock).toHaveBeenCalledTimes(1);
      });
      expect(anchorClickSpy).toHaveBeenCalledTimes(1);
      expect(await screen.findByText(/Matriz exportada/i)).toBeInTheDocument();

      expect(blobCapturado).not.toBeNull();
      const textoExportado = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result ?? ''));
        reader.onerror = () => reject(reader.error);
        reader.readAsText(blobCapturado!);
      });
      expect(textoExportado).not.toContain('avaliacoes');
      expect(textoExportado).not.toContain('faltas');
      expect(textoExportado).not.toContain('semestreId');

      const revalidado = analisarJsonMatrizCurricular(textoExportado);
      expect(revalidado.valido).toBe(true);
    } finally {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
      anchorClickSpy.mockRestore();
    }
  });
});
