import { describe, it, expect } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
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
    expect(within(integralizacao).getByText(/180h \/ 3200h/i)).toBeInTheDocument();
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
      expect(within(integralizacao).getByText(/220h \/ 3200h/i)).toBeInTheDocument();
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
      expect(within(integralizacao).getByText(/200h \/ 3200h/i)).toBeInTheDocument();
    });

    // 6. Exclui atividade e confirma persistência no IndexedDB
    await user.click(
      screen.getByRole('button', { name: /Excluir Semana da Computação UFF/i }),
    );
    await waitFor(() => {
      expect(screen.queryByText('Semana da Computação UFF')).not.toBeInTheDocument();
      expect(within(resumoComp).getByText('60h')).toBeInTheDocument();
      expect(within(integralizacao).getByText(/180h \/ 3200h/i)).toBeInTheDocument();
    });

    const estadoPersistido = await repository.carregarEstado();
    expect(estadoPersistido.curso?.metaHorasComplementares).toBe(100);
    expect(estadoPersistido.atividadesComplementares).toHaveLength(1);
    expect(estadoPersistido.atividadesComplementares[0].titulo).toBe(
      'Monitoria de Estruturas de Dados',
    );
  });
});
