import { describe, it, expect } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { MotionProvider } from './MotionProvider';
import { HistoricoView } from './HistoricoView';

async function renderHistoricoDemo(dbName: string) {
  const idb = new IDBFactory();
  const repository = createSemestraRepository({ indexedDB: idb, dbName });
  await repository.carregarDadosDemonstracao();

  return render(
    <MotionProvider>
      <SemestraProvider repository={repository}>
        <HistoricoView />
      </SemestraProvider>
    </MotionProvider>,
  );
}

describe('HistoricoView — Histórico & CR, Lançamento Rápido e Semestres Arquivados', () => {
  it('exibe bento superior (CR acumulado, concluídas só no mobile, gráfico e semestre ativo compacto), semestres arquivados e integralização só no desktop', async () => {
    await renderHistoricoDemo('ui-historico-view-1');

    // Demo tem 2026.1 arquivado com Cálculo II (8.2, 60h) e POO (8.8, 60h) -> CR 8,50, 120h / 3200h
    await screen.findByText('Cálculo II');
    const hero = screen.getByRole('region', { name: /CR Geral Acumulado/i });
    expect(within(hero).getByTestId('cr-geral-valor')).toHaveTextContent('8,50');
    expect(within(hero).getByRole('img', { name: /Evolução do CR/i })).toBeInTheDocument();

    // Card Concluídas existe apenas no mobile (lg:hidden) com subtítulo de 1 linha
    const concluidasCard = within(hero).getByTestId('card-concluidas-mobile');
    expect(concluidasCard.className).toContain('lg:hidden');
    expect(within(concluidasCard).getByText('120h')).toBeInTheDocument();
    expect(within(concluidasCard).getByText(/2 matérias · 4%/i)).toBeInTheDocument();
    expect(within(concluidasCard).queryByText(/120h \/ 3\.200h/i)).not.toBeInTheDocument();

    // Card Semestre Ativo integra a 1ª linha no desktop, sem pill "Em andamento" e sem botão lançar histórico
    const ativoCard = within(hero).getByRole('region', { name: /Semestre Ativo/i });
    expect(within(ativoCard).getAllByText(/2026\.2/).length).toBeGreaterThanOrEqual(1);
    expect(within(ativoCard).queryByText(/Em andamento/i)).not.toBeInTheDocument();
    expect(
      within(ativoCard).queryByRole('button', { name: /lançar histórico/i }),
    ).not.toBeInTheDocument();
    const fecharLink = within(ativoCard).getByRole('link', {
      name: /fechar semestre/i,
    });
    expect(fecharLink).toHaveAttribute('href', '/semestres/fechar');

    // Acordeão Semestres Anteriores (2026.1 expandido por padrão) + ação discreta "+ lançar histórico"
    const arquivadosSection = screen.getByRole('region', { name: /Semestres Anteriores/i });
    expect(within(arquivadosSection).getByText(/2026\.1/)).toBeInTheDocument();
    expect(within(arquivadosSection).getByText('Cálculo II')).toBeInTheDocument();
    expect(within(arquivadosSection).getByText('Programação Orientada a Objetos')).toBeInTheDocument();
    expect(
      within(arquivadosSection).getByRole('button', { name: /lançar histórico/i }),
    ).toBeInTheDocument();

    // Card Integralização oculto no mobile (hidden lg:flex)
    const integralizacao = screen.getByRole('region', { name: /Integralização/i });
    expect(integralizacao.className).toContain('hidden');
    expect(integralizacao.className).toContain('lg:flex');
  });

  it('permite lançar histórico rápido criando novo Semestre arquivado e atualizando CR, variação e horas imediatamente', async () => {
    const user = userEvent.setup();
    await renderHistoricoDemo('ui-historico-rapido-1');

    await screen.findByText('Cálculo II');

    // Abre modal Lançar histórico a partir da ação discreta abaixo dos semestres arquivados
    const arquivadosSection = screen.getByRole('region', { name: /Semestres Anteriores/i });
    await user.click(within(arquivadosSection).getByRole('button', { name: /lançar histórico/i }));

    const dialog = await screen.findByRole('dialog', { name: /Lançar histórico rápido/i });
    await user.type(within(dialog).getByLabelText(/Nome da matéria/i), 'Física I');
    await user.type(within(dialog).getByLabelText(/Semestre/i), '2025.2');
    const cargaInput = within(dialog).getByLabelText(/Carga horária/i);
    await user.clear(cargaInput);
    await user.type(cargaInput, '60');
    await user.selectOptions(within(dialog).getByLabelText(/Situação da Matéria/i), 'Aprovado');
    await user.type(within(dialog).getByLabelText(/Nota final/i), '6.5');

    await user.click(within(dialog).getByRole('button', { name: /Salvar no histórico/i }));

    // Novo CR geral: (6.5 + 8.2 + 8.8) / 3 = 7.833... -> 7,83
    // Variação vs 2025.2 (6.50): 7.833 - 6.50 = +1,33 vs 2025.2
    // Horas concluídas: 120 + 60 = 180h
    const hero = screen.getByRole('region', { name: /CR Geral Acumulado/i });
    expect(await within(hero).findByText(/\+1,33 vs 2025\.2/i)).toBeInTheDocument();
    expect(within(hero).getByTestId('cr-geral-valor')).toHaveTextContent('7,83');
    expect(within(hero).getByText(/3 matérias · 6%/i)).toBeInTheDocument();

    const integralizacao = screen.getByRole('region', { name: /Integralização/i });
    expect(within(integralizacao).getAllByText('180h').length).toBeGreaterThanOrEqual(1);
    expect(within(integralizacao).getByText(/de 3\.200h/i)).toBeInTheDocument();
  });

  it('exibe matérias arquivadas em 1 linha limpa sem botões expostos e permite editar ou excluir ao clicar na linha', async () => {
    const user = userEvent.setup();
    await renderHistoricoDemo('ui-historico-edit-delete-1');

    await screen.findByText('Cálculo II');
    const arquivadosSection = screen.getByRole('region', { name: /Semestres Anteriores/i });

    // Sem botões edit/delete expostos nas linhas arquivadas
    expect(
      within(arquivadosSection).queryByRole('button', { name: /Excluir Cálculo II/i }),
    ).not.toBeInTheDocument();

    // Clicar na linha de Cálculo II abre modal de edição (nota 8.2 -> 10.0)
    await user.click(within(arquivadosSection).getByRole('button', { name: /Cálculo II/i }));

    const editDialog = await screen.findByRole('dialog', { name: /Editar registro do histórico/i });
    const notaInput = within(editDialog).getByLabelText(/Nota final/i);
    await user.clear(notaInput);
    await user.type(notaInput, '10');
    await user.click(within(editDialog).getByRole('button', { name: /Salvar alterações/i }));

    // CR agora: (10.0 + 8.8) / 2 = 9,40
    const hero = screen.getByRole('region', { name: /CR Geral Acumulado/i });
    await screen.findByText(/CR 9,40/i);
    expect(within(hero).getByTestId('cr-geral-valor')).toHaveTextContent('9,40');

    // Clicar na linha de Programação Orientada a Objetos abre modal com ação de excluir
    await user.click(
      within(arquivadosSection).getByRole('button', {
        name: /Programação Orientada a Objetos/i,
      }),
    );

    const deleteDialog = await screen.findByRole('dialog', {
      name: /Editar registro do histórico/i,
    });
    await user.click(within(deleteDialog).getByRole('button', { name: /Excluir/i }));

    // CR agora: 10,00 e 1 matéria (60h)
    expect(await within(hero).findByText(/1 matéria · 2%/i)).toBeInTheDocument();
    expect(within(hero).getByTestId('cr-geral-valor')).toHaveTextContent('10,00');
    expect(
      within(arquivadosSection).queryByText('Programação Orientada a Objetos'),
    ).not.toBeInTheDocument();
  });

  it('permite recolher e expandir acordeão de semestre arquivado e exibe painel de Integralização', async () => {
    const user = userEvent.setup();
    await renderHistoricoDemo('ui-historico-stitch-v11');

    await screen.findByText('Cálculo II');

    // Painel Integralização (layout Stitch v1.1.1) exibe horas concluídas, total e percentual
    const integralizacao = screen.getByRole('region', { name: /Integralização/i });
    expect(within(integralizacao).getAllByText('120h').length).toBeGreaterThanOrEqual(1);
    expect(within(integralizacao).getByText(/de 3\.200h/i)).toBeInTheDocument();
    expect(within(integralizacao).getByText('4%')).toBeInTheDocument();

    // Acordeão 2026.1 inicia expandido e pode ser recolhido e reaberto
    const arquivadosSection = screen.getByRole('region', { name: /Semestres Anteriores/i });
    const toggleBtn = within(arquivadosSection).getByRole('button', { name: /2026\.1/i });
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');

    await user.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'false');

    await user.click(toggleBtn);
    expect(toggleBtn).toHaveAttribute('aria-expanded', 'true');
    expect(await within(arquivadosSection).findByText('Cálculo II')).toBeInTheDocument();
  });

  it('exibe estado vazio do gráfico e de semestres anteriores quando não há histórico arquivado', async () => {
    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-historico-vazio' });
    await repository.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Ciência da Computação',
      cargaHorariaTotal: 3000,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-01',
      semestreFim: '2026-12-18',
    });

    render(
      <MotionProvider>
        <SemestraProvider repository={repository}>
          <HistoricoView />
        </SemestraProvider>
      </MotionProvider>,
    );

    await screen.findByText('2026.2');
    expect(
      screen.getByRole('img', { name: /Evolução do CR sem semestres concluídos/i }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Nenhum semestre arquivado ainda/i)).toBeInTheDocument();

    // Estado 0 semestres no gráfico deve oferecer CTAs diretos (lançar histórico rápido e fechar semestre)
    const graficoVazio = screen.getByTestId('grafico-evolucao-vazio');
    expect(
      within(graficoVazio).getByRole('button', { name: /lançar histórico rápido/i }),
    ).toBeInTheDocument();
    expect(
      within(graficoVazio).getByRole('link', { name: /fechar semestre/i }),
    ).toHaveAttribute('href', '/semestres/fechar');
  });

  it('usa apresentação dedicada de 1 semestre (cápsula vertical sem texto extra) com 1 semestre arquivado e muda para gráfico multi-semestre com 2+ semestres', async () => {
    const user = userEvent.setup();
    await renderHistoricoDemo('ui-historico-grafico-estados');

    await screen.findByText('Cálculo II');
    const hero = screen.getByRole('region', { name: /CR Geral Acumulado/i });

    // Vocabulário canônico do glossário: "evolução por semestre" e "1 semestre concluído"
    expect(within(hero).getByText('evolução por semestre')).toBeInTheDocument();
    expect(within(hero).queryByText(/evolução por período/i)).not.toBeInTheDocument();

    // Demo inicia com 1 semestre arquivado (2026.1) -> layout dedicado de 1 semestre
    const grafico1 = within(hero).getByTestId('grafico-evolucao-1-periodo');
    expect(grafico1).toBeInTheDocument();
    expect(grafico1).toHaveAttribute('aria-label', expect.stringMatching(/1 semestre concluído/i));
    expect(within(hero).queryByTestId('grafico-evolucao-multi')).not.toBeInTheDocument();
    expect(
      within(hero).queryByText(/Feche o próximo semestre ou lance outro/i),
    ).not.toBeInTheDocument();

    // Barra única tem largura fixa de cápsula vertical (não w-full achatada)
    const barraUnica = within(hero).getByTestId('grafico-barra-1-semestre');
    expect(barraUnica.className).not.toContain('w-full');
    expect(barraUnica.className).toContain('rounded-full');

    // Lança histórico em 2025.2 -> passa a ter 2 semestres arquivados -> gráfico multi-semestre
    const botoesRapido = screen.getAllByRole('button', { name: /lançar histórico/i });
    await user.click(botoesRapido[0]);

    const dialog = await screen.findByRole('dialog', { name: /Lançar histórico rápido/i });
    await user.type(within(dialog).getByLabelText(/Nome da matéria/i), 'Cálculo I');
    await user.type(within(dialog).getByLabelText(/Semestre/i), '2025.2');
    await user.type(within(dialog).getByLabelText(/Nota final/i), '7.5');
    await user.click(within(dialog).getByRole('button', { name: /Salvar no histórico/i }));

    expect(await within(hero).findByTestId('grafico-evolucao-multi')).toBeInTheDocument();
    expect(within(hero).queryByTestId('grafico-evolucao-1-periodo')).not.toBeInTheDocument();
  });

  it('permite editar nome, data de início e data de término do Semestre ativo a partir do card e persiste no IndexedDB', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-historico-edit-semestre-ativo',
    });
    await repository.carregarDadosDemonstracao();

    render(
      <MotionProvider>
        <SemestraProvider repository={repository}>
          <HistoricoView />
        </SemestraProvider>
      </MotionProvider>,
    );

    await screen.findByText('Cálculo II');
    const ativoCard = screen.getByRole('region', { name: /Semestre Ativo/i });
    expect(within(ativoCard).getByText('2026.2')).toBeInTheDocument();

    await user.click(within(ativoCard).getByRole('button', { name: /Editar semestre ativo/i }));

    const dialog = await screen.findByRole('dialog', { name: /Editar semestre ativo/i });
    const nomeInput = within(dialog).getByLabelText(/Nome do semestre/i);
    const inicioInput = within(dialog).getByLabelText(/Data de início/i);
    const fimInput = within(dialog).getByLabelText(/Data de término/i);

    await user.clear(nomeInput);
    await user.type(nomeInput, '2026.2 (Ajustado)');
    await user.clear(inicioInput);
    await user.type(inicioInput, '2026-08-17');
    await user.clear(fimInput);
    await user.type(fimInput, '2026-12-22');

    await user.click(within(dialog).getByRole('button', { name: /Salvar semestre/i }));

    expect(await within(ativoCard).findByText('2026.2 (Ajustado)')).toBeInTheDocument();
    expect(within(ativoCard).getAllByText(/22\/12/).length).toBeGreaterThanOrEqual(1);

    // Verifica persistência real em IndexedDB
    const persisted = await repository.carregarEstado();
    const ativoPersistido = persisted.semestres.find((s) => s.ativo);
    expect(ativoPersistido).toMatchObject({
      nome: '2026.2 (Ajustado)',
      dataInicio: '2026-08-17',
      dataFim: '2026-12-22',
    });
  });

  it('exibe quebra derivada de integralização (obrigatórias, optativas e complementares) com Matriz Curricular e fallback consolidado sem matriz', async () => {
    // 1) Com Matriz Curricular + atividades complementares
    const idbComMatriz = new IDBFactory();
    const repoComMatriz = createSemestraRepository({
      indexedDB: idbComMatriz,
      dbName: 'ui-historico-integralizacao-matriz',
    });
    await repoComMatriz.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-01',
      semestreFim: '2026-12-18',
    });
    await repoComMatriz.importarMatrizCurricular({
      cargaHorariaTotal: 3200,
      metaHorasComplementares: 200,
      periodos: [
        {
          numero: 1,
          materias: [
            { nome: 'Cálculo I', ch: 1200 },
            { nome: 'Algoritmos', ch: 1200 },
          ],
        },
      ],
      optativas: [{ nome: 'Tópicos em IA', ch: 60 }],
    });
    await repoComMatriz.criarAtividadeComplementar({
      titulo: 'Monitoria',
      categoria: 'Ensino',
      horas: 80,
    });
    const estadoComMatriz = await repoComMatriz.carregarEstado();
    const itemObg = estadoComMatriz.matrizCurricular!.itens.find((i) => i.nome === 'Cálculo I')!;
    const itemOpt = estadoComMatriz.matrizCurricular!.itens.find((i) => i.nome === 'Tópicos em IA')!;
    await repoComMatriz.marcarItemMatrizConcluido(itemObg.id, {
      modo: 'cursada',
      notaFinal: 8.5,
      semestreNome: '2025.2',
    });
    await repoComMatriz.marcarItemMatrizConcluido(itemOpt.id, {
      modo: 'cursada',
      notaFinal: 9.0,
      semestreNome: '2026.1',
    });

    const { unmount } = render(
      <MotionProvider>
        <SemestraProvider repository={repoComMatriz}>
          <HistoricoView />
        </SemestraProvider>
      </MotionProvider>,
    );

    const integComMatriz = await screen.findByRole('region', { name: /Integralização/i });
    expect(await within(integComMatriz).findByText('obrigatórias')).toBeInTheDocument();
    expect(within(integComMatriz).getByText('1.200h / 2.400h')).toBeInTheDocument();
    expect(within(integComMatriz).getByText('optativas')).toBeInTheDocument();
    expect(within(integComMatriz).getByText('60h / 600h')).toBeInTheDocument();
    expect(within(integComMatriz).getByText('complementares')).toBeInTheDocument();
    expect(within(integComMatriz).getByText('80h / 200h')).toBeInTheDocument();

    unmount();

    // 2) Sem Matriz Curricular -> fallback consolidado limpo (sem 0h / 0h)
    const idbSemMatriz = new IDBFactory();
    const repoSemMatriz = createSemestraRepository({
      indexedDB: idbSemMatriz,
      dbName: 'ui-historico-integralizacao-sem-matriz',
    });
    await repoSemMatriz.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Ciência da Computação',
      cargaHorariaTotal: 3000,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-01',
      semestreFim: '2026-12-18',
    });
    await repoSemMatriz.lancarHistoricoRapido({
      nome: 'Cálculo I',
      semestreNome: '2026.1',
      cargaHoraria: 60,
      situacao: 'Aprovado',
      notaFinal: 8.0,
    });

    render(
      <MotionProvider>
        <SemestraProvider repository={repoSemMatriz}>
          <HistoricoView />
        </SemestraProvider>
      </MotionProvider>,
    );

    const integSemMatriz = await screen.findByRole('region', { name: /Integralização/i });
    expect(await within(integSemMatriz).findByText('matérias')).toBeInTheDocument();
    expect(within(integSemMatriz).queryByText('obrigatórias')).not.toBeInTheDocument();
    expect(within(integSemMatriz).queryByText('optativas')).not.toBeInTheDocument();
    expect(within(integSemMatriz).queryByText('0h / 0h')).not.toBeInTheDocument();
  });
});
