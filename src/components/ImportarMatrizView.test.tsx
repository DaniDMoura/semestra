import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { PROMPT_IMPORTAR_MATRIZ_IA } from '@/domain/matriz-io';
import { ImportarMatrizView } from './ImportarMatrizView';

const mockPush = vi.fn();

vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: mockPush,
    back: vi.fn(),
    replace: vi.fn(),
  }),
  usePathname: () => '/curso/importar',
}));

describe('ImportarMatrizView — fluxo de Importar com IA (BYO Chatbot)', () => {
  beforeEach(() => {
    mockPush.mockReset();
  });

  it('exibe fluxo em 2 passos, esquema JSON expansível e copia o prompt com feedback', async () => {
    const user = userEvent.setup();
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });

    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-importar-prompt' });
    await repository.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });

    render(
      <SemestraProvider repository={repository}>
        <ImportarMatrizView />
      </SemestraProvider>,
    );

    expect(await screen.findByRole('heading', { name: /Importar com IA/i })).toBeInTheDocument();
    expect(screen.getByText(/Gere o JSON da grade/i)).toBeInTheDocument();
    expect(screen.getByText(/Cole o JSON gerado/i)).toBeInTheDocument();

    // Esquema JSON expansível
    const resumoEsquema = screen.getByText(/Ver esquema JSON esperado/i);
    await user.click(resumoEsquema);
    expect(screen.getByText(/"periodos"/i)).toBeInTheDocument();

    // Copiar prompt
    const btnCopiar = screen.getByRole('button', { name: /Copiar prompt/i });
    await user.click(btnCopiar);

    await waitFor(() => {
      expect(writeText).toHaveBeenCalledWith(PROMPT_IMPORTAR_MATRIZ_IA);
    });
    expect(await screen.findByText(/Prompt copiado/i)).toBeInTheDocument();
  });

  it('valida JSON colado (erros e prévia válida com vínculo histórico) e confirma importação preservando histórico', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-importar-paste' });
    const demo = await repository.carregarDadosDemonstracao();
    const semestresAntes = demo.semestres.length;

    render(
      <SemestraProvider repository={repository}>
        <ImportarMatrizView />
      </SemestraProvider>,
    );

    const textarea = await screen.findByLabelText(/Cole o JSON gerado/i);
    const btnConfirmar = screen.getByRole('button', { name: /Confirmar importação/i });
    expect(btnConfirmar).toBeDisabled();

    // Entrada inválida
    await user.click(textarea);
    await user.paste('{ "curso": "ES"');
    expect(await screen.findByText(/JSON malformado/i)).toBeInTheDocument();
    expect(btnConfirmar).toBeDisabled();

    // Limpa e cola JSON válido com correspondência ao histórico do demo ("Estruturas de Dados II" e "Banco de Dados")
    await user.clear(textarea);
    const jsonValido = JSON.stringify({
      curso: 'Engenharia de Software',
      periodos: [
        {
          numero: 1,
          materias: [{ nome: 'Algoritmos', ch: 60, prereq: [] }],
        },
        {
          numero: 2,
          materias: [
            { nome: 'Estruturas de Dados II', ch: 60, prereq: ['Algoritmos'] },
            { nome: 'Banco de Dados', ch: 60, prereq: ['Algoritmos'] },
          ],
        },
      ],
    });
    await user.paste(jsonValido);

    expect(await screen.findByText(/Pronto para importar/i)).toBeInTheDocument();
    expect(screen.getByText(/2 matérias já cursadas serão vinculadas/i)).toBeInTheDocument();
    expect(btnConfirmar).toBeEnabled();

    await user.click(btnConfirmar);

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/curso');
    });

    const estadoFinal = await repository.carregarEstado();
    expect(estadoFinal.matrizCurricular?.origem).toBe('importada');
    expect(estadoFinal.semestres).toHaveLength(semestresAntes);
    expect(estadoFinal.materias).toHaveLength(demo.materias.length);
  });

  it('aceita upload de arquivo .json via Enviar .json e valida antes de importar', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-importar-upload' });
    await repository.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Ciência da Computação',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });

    render(
      <SemestraProvider repository={repository}>
        <ImportarMatrizView />
      </SemestraProvider>,
    );

    const fileInput = (await screen.findByLabelText(/Enviar arquivo JSON da matriz/i)) as HTMLInputElement;
    const conteudo = JSON.stringify({
      curso: 'Ciência da Computação',
      periodos: [
        { numero: 1, materias: [{ nome: 'Lógica', ch: 60, prereq: [] }] },
      ],
      optativas: [{ nome: 'Robótica', ch: 60, prereq: ['Lógica'] }],
    });
    const arquivo = new File([conteudo], 'matriz-cc.json', { type: 'application/json' });

    await user.upload(fileInput, arquivo);

    expect(await screen.findByText(/Pronto para importar/i)).toBeInTheDocument();
    const btnConfirmar = screen.getByRole('button', { name: /Confirmar importação/i });
    expect(btnConfirmar).toBeEnabled();

    await user.click(btnConfirmar);

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/curso');
    });

    const estadoFinal = await repository.carregarEstado();
    expect(estadoFinal.matrizCurricular?.itens).toHaveLength(2);
    expect(estadoFinal.matrizCurricular?.itens.some((i) => i.nome === 'Robótica' && i.optativa)).toBe(true);
  });

  it('exibe metadados do Curso (curso, cargaHorariaTotal e metaHorasComplementares) na pré-visualização e cria/atualiza Curso ao confirmar', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-importar-metadados-curso',
    });

    render(
      <SemestraProvider repository={repository}>
        <ImportarMatrizView />
      </SemestraProvider>,
    );

    const textarea = await screen.findByLabelText(/Cole o JSON gerado/i);
    const jsonComMetadados = JSON.stringify({
      curso: 'Engenharia de Computação',
      cargaHorariaTotal: 3600,
      metaHorasComplementares: 240,
      periodos: [
        { numero: 1, materias: [{ nome: 'Circuitos Digitais', ch: 60, prereq: [] }] },
      ],
    });

    await user.click(textarea);
    await user.paste(jsonComMetadados);

    expect(await screen.findByText(/Pronto para importar/i)).toBeInTheDocument();
    expect(screen.getByText('Engenharia de Computação')).toBeInTheDocument();
    expect(screen.getByText(/3\.600h/i)).toBeInTheDocument();
    expect(screen.getByText(/240h/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Confirmar importação/i }));

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith('/curso');
    });

    const estadoFinal = await repository.carregarEstado();
    expect(estadoFinal.curso).toMatchObject({
      nome: 'Engenharia de Computação',
      cargaHorariaTotal: 3600,
      metaHorasComplementares: 240,
    });
  });

  it('usa controles rounded-full e mantém barra inferior fixa com CTA único confirmar importação (sem botão cancelar redundante)', async () => {
    const idb = new IDBFactory();
    const repository = createSemestraRepository({
      indexedDB: idb,
      dbName: 'ui-importar-stitch-pills',
    });
    await repository.salvarOnboarding({
      faculdade: 'UFF',
      nomeCurso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      semestreNome: '2026.2',
      semestreInicio: '2026-08-10',
      semestreFim: '2026-12-18',
    });

    render(
      <SemestraProvider repository={repository}>
        <ImportarMatrizView />
      </SemestraProvider>,
    );

    const btnCopiar = await screen.findByRole('button', { name: /Copiar prompt/i });
    const btnEnviar = screen.getByRole('button', { name: /Enviar \.json/i });
    const btnConfirmar = screen.getByRole('button', { name: /Confirmar importação/i });
    const resumoEsquema = screen.getByText(/Ver esquema JSON esperado/i).closest('summary');

    expect(btnCopiar.className).toContain('rounded-full');
    expect(btnEnviar.className).toContain('rounded-full');
    expect(btnConfirmar.className).toContain('rounded-full');
    expect(resumoEsquema?.className).toContain('rounded-full');

    // Sem botão/link "cancelar" redundante com o X do header
    expect(screen.queryByRole('link', { name: /^cancelar$/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^cancelar$/i })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Voltar para grade curricular/i })).toBeInTheDocument();
  });
});
