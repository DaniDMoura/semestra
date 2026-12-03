import { describe, it, expect } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider, useSemestra } from '@/context/SemestraProvider';
import { DashboardView } from './DashboardView';
import { MateriaNotasTab } from './MateriaNotasTab';
import { calcularMediaAtual } from '@/domain/calculations';
import { formatarNotaPtBr } from '@/domain/formatters';

function NotasHarness({ materiaId }: { materiaId: string }) {
  const { state, loading } = useSemestra();
  if (loading) return null;
  const materia = state.materias.find((m) => m.id === materiaId);
  if (!materia) return null;
  const media = calcularMediaAtual(materia, state.curso?.regrasAprovacao);
  return (
    <div>
      <div data-testid="hero-resumo">
        <span data-testid="hero-situacao">{materia.situacao}</span>
        <span data-testid="hero-media">{media !== null ? formatarNotaPtBr(media) : '—'}</span>
      </div>
      <MateriaNotasTab materia={materia} />
    </div>
  );
}

describe('CR Projetado no Dashboard', () => {
  it('exibe CR Atual, CR Projetado com variação e ignora matérias ativas sem nota lançada', async () => {
    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-test-cr-proj' });
    await repository.carregarDadosDemonstracao();

    // Demo tem:
    // Concluídas (2026.1): Cálculo II (8.2), POO (8.8) -> CR Atual = 8,50
    // Ativas (2026.2): ED2 (5.4), BD (8.75), Redes (7.8)
    // Vamos adicionar uma 4ª matéria ativa SEM notas para garantir que seja ignorada no CR Projetado
    const estado = await repository.carregarEstado();
    const semAtivo = estado.semestres.find((s) => s.ativo)!;
    await repository.criarMateria({
      semestreId: semAtivo.id,
      nome: 'Ética em Computação',
      icone: 'menu_book',
      cargaHoraria: 40,
      limiteFaltasPercentual: 25,
      modoMedia: 'simples',
      encontros: [],
    });

    render(
      <SemestraProvider repository={repository}>
        <DashboardView dataReferencia={new Date(2026, 11, 2, 9, 0)} />
      </SemestraProvider>,
    );

    const hero = await screen.findByRole('region', { name: /Progresso do Curso/i });
    // CR Atual = (8.2 + 8.8) / 2 = 8,50
    // CR Projetado = (8.2 + 8.8 + 5.4 + 8.75 + 7.8) / 5 = 7,79 (-0,71)
    expect(within(hero).getByText(/CR Atual/i)).toBeInTheDocument();
    expect(within(hero).getByText('8,50')).toBeInTheDocument();
    expect(within(hero).getByText(/CR Projetado/i)).toBeInTheDocument();
    expect(within(hero).getByText('7,79')).toBeInTheDocument();
    expect(within(hero).getByText('-0,71')).toBeInTheDocument();
  });
});

describe('MateriaNotasTab — Avaliações, Trabalhos Vinculados, VR, VS e Simuladores', () => {
  it('permite cadastrar Avaliações e Trabalho vinculado, exibe Simulador de Nota e atualiza média', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-test-notas-crud' });
    const estado = await repository.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });
    const materia = await repository.criarMateria({
      semestreId: estado.semestres[0].id,
      nome: 'Algoritmos',
      icone: 'code',
      cargaHoraria: 60,
      limiteFaltasPercentual: 25,
      modoMedia: 'ponderada',
      encontros: [],
    });

    render(
      <SemestraProvider repository={repository}>
        <NotasHarness materiaId={materia.id} />
      </SemestraProvider>,
    );

    // Criar P1 (peso 40, nota 4,0)
    await user.click(await screen.findByRole('button', { name: /Nova Avaliação/i }));
    await user.type(screen.getByLabelText(/Título da avaliação/i), 'P1');
    await user.clear(screen.getByLabelText(/Peso/i));
    await user.type(screen.getByLabelText(/Peso/i), '40');
    await user.type(screen.getByLabelText(/^Nota \(opcional\)/i), '4,0');
    await user.click(screen.getByRole('button', { name: /Salvar avaliação/i }));

    expect(await screen.findByText('P1')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId('hero-media')).toHaveTextContent('4,0');
    });

    // Criar P2 pendente (peso 60, sem nota)
    await user.click(screen.getByRole('button', { name: /Nova Avaliação/i }));
    await user.type(screen.getByLabelText(/Título da avaliação/i), 'P2');
    await user.clear(screen.getByLabelText(/Peso/i));
    await user.type(screen.getByLabelText(/Peso/i), '60');
    await user.click(screen.getByRole('button', { name: /Salvar avaliação/i }));
    expect((await screen.findAllByText('P2')).length).toBeGreaterThanOrEqual(1);

    // Vincular Trabalho (+1,4) na P1 -> P1 vira 5,4; Simulador na P2 = (6.0*100 - 5.4*40)/60 = 6,4
    await user.click(screen.getByRole('button', { name: /Novo Trabalho/i }));
    await user.type(screen.getByLabelText(/Título do trabalho/i), 'Lista 1');
    await user.selectOptions(screen.getByLabelText(/Vincular à avaliação/i), screen.getByRole('option', { name: /Soma na P1/i }));
    await user.type(screen.getByLabelText(/^Nota \(opcional\)/i), '1,4');
    await user.click(screen.getByRole('button', { name: /Salvar trabalho/i }));

    expect(await screen.findByText('Lista 1')).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByTestId('hero-media')).toHaveTextContent('5,4');
    });

    const simulador = screen.getByRole('region', { name: /Simulador de Nota/i });
    expect(within(simulador).getByText(/P2/i)).toBeInTheDocument();
    expect(within(simulador).getByText(/6,4/)).toBeInTheDocument();
  });

  it('permite ativar VR em 1 Avaliação faltada, lançar nota da VR e simular/registrar VS fechando em 6,0', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-test-vr-vs' });
    const estado = await repository.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });
    const materia = await repository.criarMateria({
      semestreId: estado.semestres[0].id,
      nome: 'Redes',
      icone: 'lan',
      cargaHoraria: 60,
      limiteFaltasPercentual: 25,
      modoMedia: 'simples',
      encontros: [],
    });
    await repository.salvarAvaliacao(materia.id, { titulo: 'P1', notaMax: 10, nota: null });
    await repository.salvarAvaliacao(materia.id, { titulo: 'P2', notaMax: 10, nota: 5.0 });

    render(
      <SemestraProvider repository={repository}>
        <NotasHarness materiaId={materia.id} />
      </SemestraProvider>,
    );

    // Marca P1 como faltada/VR
    const vrButtons = await screen.findAllByRole('button', { name: /Faltei \/ VR/i });
    await user.click(vrButtons[0]);

    // O botão VR na P2 deve ficar desabilitado (limite de 1 VR por Matéria)
    const outroVrBtn = await screen.findByRole('button', { name: /VR já utilizada/i });
    expect(outroVrBtn).toBeDisabled();

    // Lança nota da VR = 5,0 -> média (5,0 + 5,0)/2 = 5,0 -> Em VS
    const notaVrInput = await screen.findByLabelText(/Nota da VR/i);
    await user.type(notaVrInput, '5,0');
    await user.click(screen.getByRole('button', { name: /Salvar VR/i }));

    await waitFor(() => {
      expect(screen.getByTestId('hero-situacao')).toHaveTextContent('Em VS');
      expect(screen.getByTestId('hero-media')).toHaveTextContent('5,0');
    });

    // Simula e registra VS = 7,5 -> fecha em 6,0 e situação Aprovado via VS
    const vsSection = await screen.findByRole('region', { name: /Verificação Suplementar/i });
    const notaVsInput = within(vsSection).getByLabelText(/Nota da VS/i);
    await user.type(notaVsInput, '7,5');
    await user.click(within(vsSection).getByRole('button', { name: /Simular VS/i }));
    expect(
      within(vsSection).getByText(/Aprovado via VS — nota final fecha em 6,0/i),
    ).toBeInTheDocument();

    await user.click(within(vsSection).getByRole('button', { name: /Registrar VS/i }));
    await waitFor(() => {
      expect(screen.getByTestId('hero-situacao')).toHaveTextContent('Aprovado via VS');
      expect(screen.getByTestId('hero-media')).toHaveTextContent('6,0');
    });
  });
});

