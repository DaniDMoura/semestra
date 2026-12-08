import { describe, it, expect, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { analisarJsonMatrizCurricular } from '@/domain/matriz-io';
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
