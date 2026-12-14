import { describe, it, expect } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { calcularCR } from '@/domain/calculations';
import { CursoView } from './CursoView';

async function setupCursoVazio(dbName: string) {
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

  return { ...utils, idb, repository };
}

describe('CursoView — Edição Manual da Matriz Curricular (CRUD) e Cadastro Retroativo', () => {
  it('cria matriz manual a partir de Grade não importada, adiciona/edita/exclui períodos e matérias (obrigatórias e optativas)', async () => {
    const user = userEvent.setup();
    const { idb, repository } = await setupCursoVazio('ui-curso-crud-manual');

    // Estado vazio -> clica em "Adicionar períodos manualmente"
    const btnIniciarManual = await screen.findByRole('button', {
      name: /Adicionar períodos manualmente/i,
    });
    await user.click(btnIniciarManual);

    // 1º período aparece imediatamente
    expect(await screen.findByRole('button', { name: /1º período/i })).toBeInTheDocument();

    // Adiciona 2º período via botão "+ Período"
    await user.click(screen.getByRole('button', { name: /\+ Período/i }));
    const modalPeriodo = await screen.findByRole('dialog', { name: /Novo período/i });
    await user.type(within(modalPeriodo).getByLabelText(/Nome opcional/i), 'Núcleo');
    await user.click(within(modalPeriodo).getByRole('button', { name: /Salvar período/i }));

    expect(await screen.findByRole('button', { name: /Núcleo/i })).toBeInTheDocument();

    // Edita o 1º período
    await user.click(screen.getByRole('button', { name: /Editar período 1/i }));
    const modalEditarPeriodo = await screen.findByRole('dialog', { name: /Editar período/i });
    const inputNomePeriodo = within(modalEditarPeriodo).getByLabelText(/Nome opcional/i);
    await user.clear(inputNomePeriodo);
    await user.type(inputNomePeriodo, 'Ciclo Básico');
    await user.click(within(modalEditarPeriodo).getByRole('button', { name: /Salvar período/i }));
    expect(await screen.findByRole('button', { name: /Ciclo Básico/i })).toBeInTheDocument();

    // Adiciona matéria obrigatória no 1º período
    await user.click(screen.getByRole('button', { name: /\+ Matéria/i }));
    const modalNovaMateria = await screen.findByRole('dialog', { name: /Nova matéria da matriz/i });
    await user.type(within(modalNovaMateria).getByLabelText(/Nome da matéria/i), 'Programação I');
    const inputCH = within(modalNovaMateria).getByLabelText(/Carga horária/i);
    await user.clear(inputCH);
    await user.type(inputCH, '60');
    await user.click(within(modalNovaMateria).getByRole('button', { name: /Salvar matéria/i }));

    expect(await screen.findByText('Programação I')).toBeInTheDocument();

    // Adiciona Optativa
    await user.click(screen.getByRole('button', { name: /\+ Matéria/i }));
    const modalOptativa = await screen.findByRole('dialog', { name: /Nova matéria da matriz/i });
    await user.type(within(modalOptativa).getByLabelText(/Nome da matéria/i), 'Tópicos em IA');
    await user.click(within(modalOptativa).getByRole('button', { name: /^Optativa$/i }));
    await user.click(within(modalOptativa).getByRole('button', { name: /Salvar matéria/i }));

    // Expande Optativas para confirmar Tópicos em IA
    await user.click(screen.getByRole('button', { name: /Optativas/i }));
    expect(await screen.findByRole('button', { name: /Tópicos em IA/i })).toBeInTheDocument();

    // Expande o 2º período (Núcleo) e exclui
    await user.click(screen.getByRole('button', { name: /Núcleo/i }));
    await user.click(await screen.findByRole('button', { name: /Excluir período 2/i }));
    await waitFor(() => {
      expect(screen.queryByRole('button', { name: /Núcleo/i })).not.toBeInTheDocument();
    });

    // Verifica persistência no IndexedDB reabrindo repositório
    const repoCheck = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-curso-crud-manual',
    });
    const estado = await repoCheck.carregarEstado();
    expect(estado.matrizCurricular?.periodos).toEqual([{ numero: 1, nome: 'Ciclo Básico' }]);
    expect(estado.matrizCurricular?.itens.map((i) => i.nome)).toEqual([
      'Programação I',
      'Tópicos em IA',
    ]);
    expect(estado.matrizCurricular?.itens.find((i) => i.nome === 'Tópicos em IA')?.optativa).toBe(
      true,
    );
    expect(repository).toBeDefined();
  });

  it('impede ciclos de pré-requisitos ao editar matéria com feedback claro e limpa referências ao excluir sem apagar matéria histórica', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-curso-ciclo-e-delete' });
    await repository.salvarOnboarding({
      faculdade: 'Universidade Federal Fluminense',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });

    await repository.criarPeriodoMatriz();
    await repository.criarPeriodoMatriz();
    const { item: a } = await repository.criarItemMatriz({
      nome: 'Algoritmos',
      cargaHoraria: 60,
      periodo: 1,
      optativa: false,
      preRequisitos: [],
    });
    const { item: b } = await repository.criarItemMatriz({
      nome: 'Estruturas de Dados',
      cargaHoraria: 60,
      periodo: 2,
      optativa: false,
      preRequisitos: [a.id],
    });

    // Vincula matéria histórica a "Algoritmos"
    const estadoInicial = await repository.carregarEstado();
    const matHistorica = await repository.criarMateria({
      semestreId: estadoInicial.semestres[0].id,
      itemMatrizId: a.id,
      nome: 'Algoritmos',
      icone: 'code',
      cargaHoraria: 60,
      limiteFaltasPercentual: 25,
      modoMedia: 'simples',
      encontros: [],
    });

    render(
      <SemestraProvider repository={repository}>
        <CursoView />
      </SemestraProvider>,
    );

    // 1º período está ativo (Algoritmos em curso); seleciona Algoritmos e abre edição via painel de detalhe
    await user.click(await screen.findByRole('button', { name: /^Algoritmos/i }));
    const btnEditarAlg = await screen.findByRole('button', { name: /Editar Algoritmos/i });
    await user.click(btnEditarAlg);

    const modalEditar = await screen.findByRole('dialog', { name: /Editar matéria da matriz/i });
    const checkboxED = within(modalEditar).getByRole('checkbox', {
      name: /Estruturas de Dados/i,
    });
    await user.click(checkboxED);

    // Deve exibir alerta claro de dependência circular e manter desmarcado
    expect(await within(modalEditar).findByRole('alert')).toHaveTextContent(/circular/i);
    expect(checkboxED).not.toBeChecked();

    await user.click(within(modalEditar).getByRole('button', { name: /Cancelar/i }));

    // Agora exclui "Algoritmos" da matriz
    await user.click(screen.getByRole('button', { name: /Excluir Algoritmos/i }));

    await waitFor(async () => {
      const estado = await repository.carregarEstado();
      expect(estado.matrizCurricular?.itens.map((i) => i.id)).toEqual([b.id]);
      expect(estado.matrizCurricular?.itens[0].preRequisitos).toEqual([]);
      // Matéria histórica preservada, apenas desvinculada
      const preservada = estado.materias.find((m) => m.id === matHistorica.id);
      expect(preservada).toBeDefined();
      expect(preservada?.itemMatrizId).toBeNull();
    });
  });

  it('permite marcar matéria como Dispensada (sem alterar CR) ou Já cursada com nota e semestre (atualizando CR) e desbloqueia dependentes imediatamente', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-curso-retroativo' });
    await repository.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });

    await repository.criarPeriodoMatriz();
    await repository.criarPeriodoMatriz();
    const { item: calc1 } = await repository.criarItemMatriz({
      nome: 'Cálculo I',
      cargaHoraria: 60,
      periodo: 1,
      optativa: false,
      preRequisitos: [],
    });
    const { item: prog1 } = await repository.criarItemMatriz({
      nome: 'Programação I',
      cargaHoraria: 60,
      periodo: 1,
      optativa: false,
      preRequisitos: [],
    });
    await repository.criarItemMatriz({
      nome: 'Cálculo II',
      cargaHoraria: 60,
      periodo: 2,
      optativa: false,
      preRequisitos: [calc1.id],
    });
    await repository.criarItemMatriz({
      nome: 'Programação II',
      cargaHoraria: 60,
      periodo: 2,
      optativa: false,
      preRequisitos: [prog1.id],
    });

    render(
      <SemestraProvider repository={repository}>
        <CursoView />
      </SemestraProvider>,
    );

    // Expande 2º período para observar matérias bloqueadas inicialmente (Falta: Cálculo I / Programação I)
    await user.click(await screen.findByRole('button', { name: /2º período/i }));
    expect(await screen.findByText(/falta: Cálculo I/i)).toBeInTheDocument();
    expect(screen.getByText(/falta: Programação I/i)).toBeInTheDocument();

    // 1. Seleciona Cálculo I e marca como Dispensada via painel de detalhe
    await user.click(screen.getByRole('button', { name: /^Cálculo I\b/i }));
    await user.click(
      await screen.findByRole('button', { name: /^Já cursada \/ Dispensada: Cálculo I$/i }),
    );
    const modalRetro1 = await screen.findByRole('dialog', { name: /Já cursada \/ Dispensada/i });
    await user.click(within(modalRetro1).getByRole('button', { name: /^Dispensada$/i }));
    await user.click(within(modalRetro1).getByRole('button', { name: /Confirmar conclusão/i }));

    // Cálculo II é desbloqueada imediatamente e horas sobem para 60h
    await waitFor(() => {
      expect(screen.queryByText(/falta: Cálculo I/i)).not.toBeInTheDocument();
    });
    const integralizacao = screen.getByRole('region', { name: /Integralização do Curso/i });
    expect(await within(integralizacao).findByText(/^60h$/i)).toBeInTheDocument();

    let estado = await repository.carregarEstado();
    const semAtivoId = estado.semestres.find((s) => s.ativo)?.id ?? null;
    expect(calcularCR(estado.materias, semAtivoId).crAtual).toBeNull();

    // 2. Seleciona Programação I e marca como Já cursada com nota 9.0 em 2025.2
    await user.click(screen.getByRole('button', { name: /^Programação I\b/i }));
    await user.click(
      await screen.findByRole('button', { name: /^Já cursada \/ Dispensada: Programação I$/i }),
    );
    const modalRetro2 = await screen.findByRole('dialog', { name: /Já cursada \/ Dispensada/i });
    await user.type(within(modalRetro2).getByLabelText(/Nota final/i), '9');
    await user.type(within(modalRetro2).getByLabelText(/Semestre/i), '2025.2');
    await user.click(within(modalRetro2).getByRole('button', { name: /Confirmar conclusão/i }));

    // Programação II é desbloqueada imediatamente e horas sobem para 120h
    await waitFor(() => {
      expect(screen.queryByText(/falta: Programação I/i)).not.toBeInTheDocument();
    });
    expect(await within(integralizacao).findByText(/^120h$/i)).toBeInTheDocument();

    estado = await repository.carregarEstado();
    expect(calcularCR(estado.materias, semAtivoId).crAtual).toBeCloseTo(9.0, 2);
    expect(estado.semestres.some((s) => s.nome === '2025.2' && s.arquivado)).toBe(true);
  });
});
