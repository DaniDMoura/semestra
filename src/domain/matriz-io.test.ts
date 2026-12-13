import { describe, it, expect } from 'vitest';
import {
  analisarJsonMatrizCurricular,
  aplicarMatrizImportadaComRevinculacao,
  ESQUEMA_JSON_MATRIZ_EXEMPLO,
  PROMPT_IMPORTAR_MATRIZ_IA,
  serializarMatrizParaExportacao,
} from './matriz-io';
import { Curso, Materia, REGRAS_APROVACAO_PADRAO } from './types';

function criarMateriaMock(overrides: Partial<Materia> = {}): Materia {
  return {
    id: 'mat_1',
    semestreId: 'sem_1',
    nome: 'Cálculo I',
    icone: 'functions',
    cargaHoraria: 60,
    limiteFaltasPercentual: 25,
    modoMedia: 'simples',
    situacao: 'Aprovado',
    notaFinal: 8.5,
    encontros: [],
    avaliacoes: [{ id: 'av_1', titulo: 'P1', notaMax: 10, nota: 8.5 }],
    trabalhos: [],
    faltas: [{ id: 'fal_1', data: '2026-04-10', horas: 2 }],
    tarefas: [],
    ...overrides,
  };
}

describe('matriz-io — validação, parsing, revinculação e exportação limpa', () => {
  it('expõe prompt copiável e esquema JSON exemplo válido', () => {
    expect(PROMPT_IMPORTAR_MATRIZ_IA).toContain('periodos');
    expect(PROMPT_IMPORTAR_MATRIZ_IA).toContain('prereq');
    expect(PROMPT_IMPORTAR_MATRIZ_IA).toContain('optativas');

    const exemploAnalisado = analisarJsonMatrizCurricular(ESQUEMA_JSON_MATRIZ_EXEMPLO);
    expect(exemploAnalisado.valido).toBe(true);
    expect(exemploAnalisado.erros).toEqual([]);
  });

  it('valida JSON mínimo ({ curso, periodos }), resolve pré-requisitos e calcula prévia', () => {
    const jsonMinimo = JSON.stringify({
      curso: 'Engenharia de Software',
      periodos: [
        {
          numero: 1,
          materias: [
            { nome: 'Programação I', ch: 60, prereq: [] },
            { nome: 'Cálculo I', ch: 60, prereq: [] },
          ],
        },
        {
          numero: 2,
          materias: [
            { nome: 'Estruturas de Dados', ch: 60, prereq: ['programacao i'] },
            { nome: 'Cálculo II', ch: 60, prereq: ['Calculo I'] },
          ],
        },
      ],
    });

    const resultado = analisarJsonMatrizCurricular(jsonMinimo, [], '2026-09-01T12:00:00.000Z');
    expect(resultado.valido).toBe(true);
    expect(resultado.erros).toEqual([]);
    expect(resultado.matriz?.origem).toBe('importada');
    expect(resultado.matriz?.periodos).toEqual([{ numero: 1 }, { numero: 2 }]);
    expect(resultado.matriz?.itens).toHaveLength(4);
    expect(resultado.preview).toMatchObject({
      cursoNome: 'Engenharia de Software',
      totalMaterias: 4,
      totalPeriodos: 2,
      totalOptativas: 0,
      totalPreRequisitos: 2,
      materiasVinculadasHistorico: 0,
      materiasHistoricoComoOptativas: 0,
    });

    const prog1 = resultado.matriz!.itens.find((i) => i.nome === 'Programação I')!;
    const ed = resultado.matriz!.itens.find((i) => i.nome === 'Estruturas de Dados')!;
    expect(ed.preRequisitos).toEqual([prog1.id]);
    expect(resultado.cursoMetadados).toEqual({ nome: 'Engenharia de Software' });
  });

  it('preserva retrocompatibilidade com JSON mínimo contendo apenas periodos (sem metadados do curso)', () => {
    const jsonSomentePeriodos = JSON.stringify({
      periodos: [
        {
          numero: 1,
          materias: [{ nome: 'Algoritmos', ch: 60 }],
        },
      ],
    });

    const resultado = analisarJsonMatrizCurricular(jsonSomentePeriodos);
    expect(resultado.valido).toBe(true);
    expect(resultado.cursoMetadados).toBeUndefined();
    expect(resultado.preview?.cursoNome).toBeUndefined();
    expect(resultado.preview?.cargaHorariaTotal).toBeUndefined();
    expect(resultado.preview?.metaHorasComplementares).toBeUndefined();
    expect(resultado.preview?.totalMaterias).toBe(1);
  });

  it('suporta campos opcionais (optativas, cargaHorariaTotal, metaHorasComplementares) e bloco markdown ```json', () => {
    const markdownJson = [
      '```json',
      JSON.stringify({
        curso: 'Ciência da Computação',
        cargaHorariaTotal: 3200,
        metaHorasComplementares: 200,
        periodos: [
          {
            numero: 1,
            materias: [{ nome: 'Algoritmos', ch: 60, prereq: [] }],
          },
        ],
        optativas: [
          { nome: 'Inteligência Artificial', ch: 60, prereq: ['Algoritmos'] },
        ],
      }),
      '```',
    ].join('\n');

    const resultado = analisarJsonMatrizCurricular(markdownJson);
    expect(resultado.valido).toBe(true);
    expect(resultado.cursoMetadados).toEqual({
      nome: 'Ciência da Computação',
      cargaHorariaTotal: 3200,
      metaHorasComplementares: 200,
    });
    expect(resultado.preview).toMatchObject({
      cursoNome: 'Ciência da Computação',
      cargaHorariaTotal: 3200,
      metaHorasComplementares: 200,
      totalMaterias: 2,
      totalPeriodos: 1,
      totalOptativas: 1,
      totalPreRequisitos: 1,
    });

    const ia = resultado.matriz!.itens.find((i) => i.nome === 'Inteligência Artificial')!;
    expect(ia.optativa).toBe(true);
    expect(ia.periodo).toBeNull();
    expect(ia.preRequisitos).toHaveLength(1);
  });

  it('sinaliza erros claros para JSON malformado e campos obrigatórios ausentes', () => {
    const malformado = analisarJsonMatrizCurricular('{ "curso": "ES", ');
    expect(malformado.valido).toBe(false);
    expect(malformado.erros[0]).toMatch(/malformado/i);

    const semPeriodos = analisarJsonMatrizCurricular(JSON.stringify({ curso: 'ES' }));
    expect(semPeriodos.valido).toBe(false);
    expect(semPeriodos.erros.some((e) => /periodos/i.test(e))).toBe(true);

    const chInvalida = analisarJsonMatrizCurricular(
      JSON.stringify({
        periodos: [{ numero: 1, materias: [{ nome: 'Cálculo I', ch: 0, prereq: [] }] }],
      }),
    );
    expect(chInvalida.valido).toBe(false);
    expect(chInvalida.erros.some((e) => /carga horária|ch/i.test(e))).toBe(true);
  });

  it('sinaliza pré-requisito desconhecido, autorreferência e ciclo multi-etapa', () => {
    const prereqDesconhecido = analisarJsonMatrizCurricular(
      JSON.stringify({
        periodos: [
          {
            numero: 1,
            materias: [{ nome: 'Estruturas de Dados', ch: 60, prereq: ['Programação Inexistente'] }],
          },
        ],
      }),
    );
    expect(prereqDesconhecido.valido).toBe(false);
    expect(prereqDesconhecido.erros.some((e) => /desconhecido/i.test(e))).toBe(true);

    const ciclo = analisarJsonMatrizCurricular(
      JSON.stringify({
        periodos: [
          {
            numero: 1,
            materias: [
              { nome: 'Matéria A', ch: 60, prereq: ['Matéria C'] },
              { nome: 'Matéria B', ch: 60, prereq: ['Matéria A'] },
              { nome: 'Matéria C', ch: 60, prereq: ['Matéria B'] },
            ],
          },
        ],
      }),
    );
    expect(ciclo.valido).toBe(false);
    expect(ciclo.erros.some((e) => /ciclo|circular/i.test(e))).toBe(true);
  });

  it('revincula matérias históricas por nome normalizado (incluindo recursadas) e preserva sem correspondência em Optativas', () => {
    const json = JSON.stringify({
      curso: 'Engenharia de Software',
      periodos: [
        {
          numero: 1,
          materias: [
            { nome: 'Cálculo I', ch: 60, prereq: [] },
            { nome: 'Programação I', ch: 60, prereq: [] },
          ],
        },
      ],
    });

    const materiasHistorico: Materia[] = [
      criarMateriaMock({ id: 'mat_rep', semestreId: 'sem_1', nome: '  calculo i  ', situacao: 'Reprovado por nota', notaFinal: 3.5 }),
      criarMateriaMock({ id: 'mat_apr', semestreId: 'sem_2', nome: 'CALCULO   I', situacao: 'Aprovado', notaFinal: 8.0 }),
      criarMateriaMock({ id: 'mat_extra', semestreId: 'sem_1', nome: 'Tópicos Especiais em UX', cargaHoraria: 45, situacao: 'Aprovado', notaFinal: 9.5 }),
    ];

    const analise = analisarJsonMatrizCurricular(json, materiasHistorico);
    expect(analise.valido).toBe(true);
    expect(analise.preview?.materiasVinculadasHistorico).toBe(2);
    expect(analise.preview?.materiasHistoricoComoOptativas).toBe(1);

    const aplicado = aplicarMatrizImportadaComRevinculacao(
      analise.matriz!,
      materiasHistorico,
      '2026-09-01T12:00:00.000Z',
    );

    expect(aplicado.materiasVinculadas).toBe(2);
    expect(aplicado.optativasPreservadas).toBe(1);

    const itemCalculo = aplicado.matrizCurricular.itens.find((i) => i.nome === 'Cálculo I')!;
    const itemUx = aplicado.matrizCurricular.itens.find((i) => i.nome === 'Tópicos Especiais em UX')!;
    expect(itemUx.optativa).toBe(true);
    expect(itemUx.periodo).toBeNull();

    const matRep = aplicado.materias.find((m) => m.id === 'mat_rep')!;
    const matApr = aplicado.materias.find((m) => m.id === 'mat_apr')!;
    const matExtra = aplicado.materias.find((m) => m.id === 'mat_extra')!;

    expect(matRep.itemMatrizId).toBe(itemCalculo.id);
    expect(matApr.itemMatrizId).toBe(itemCalculo.id);
    expect(matExtra.itemMatrizId).toBe(itemUx.id);
    // Preserva notas, faltas e semestres intactos
    expect(matRep.notaFinal).toBe(3.5);
    expect(matApr.faltas).toHaveLength(1);
    expect(matExtra.semestreId).toBe('sem_1');
  });

  it('exporta Matriz Curricular limpa sem dados pessoais e reimporta sem perdas (round-trip)', () => {
    const curso: Curso = {
      faculdade: 'UFF',
      nome: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      metaHorasComplementares: 200,
      limiteFaltasPercentual: 25,
      regrasAprovacao: { ...REGRAS_APROVACAO_PADRAO },
    };

    const inicial = analisarJsonMatrizCurricular(
      JSON.stringify({
        curso: 'Engenharia de Software',
        cargaHorariaTotal: 3200,
        metaHorasComplementares: 200,
        periodos: [
          {
            numero: 1,
            materias: [{ nome: 'Programação I', ch: 60, prereq: [] }],
          },
          {
            numero: 2,
            materias: [{ nome: 'Estruturas de Dados', ch: 60, prereq: ['Programação I'] }],
          },
        ],
        optativas: [{ nome: 'Computação Gráfica', ch: 60, prereq: ['Estruturas de Dados'] }],
      }),
    );

    expect(inicial.valido).toBe(true);
    // Marca uma matéria como planejada internamente para garantir que o export não vaze estado pessoal
    const matrizComPlanejamento = {
      ...inicial.matriz!,
      itens: inicial.matriz!.itens.map((item, idx) =>
        idx === 1 ? { ...item, planejada: true, semestrePlanejado: '2027.1' } : item,
      ),
    };

    const exportado = serializarMatrizParaExportacao(matrizComPlanejamento, curso);
    const jsonExportado = JSON.stringify(exportado);

    expect(exportado).toEqual({
      curso: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      metaHorasComplementares: 200,
      periodos: [
        { numero: 1, materias: [{ nome: 'Programação I', ch: 60, prereq: [] }] },
        {
          numero: 2,
          materias: [{ nome: 'Estruturas de Dados', ch: 60, prereq: ['Programação I'] }],
        },
      ],
      optativas: [
        { nome: 'Computação Gráfica', ch: 60, prereq: ['Estruturas de Dados'] },
      ],
    });

    // Zero dados pessoais no JSON exportado
    expect(jsonExportado).not.toContain('planejada');
    expect(jsonExportado).not.toContain('semestrePlanejado');
    expect(jsonExportado).not.toContain('notaFinal');
    expect(jsonExportado).not.toContain('faltas');
    expect(jsonExportado).not.toContain('semestres');
    expect(jsonExportado).not.toContain('UFF');

    // Reimportação limpa (round-trip)
    const reimportado = analisarJsonMatrizCurricular(jsonExportado);
    expect(reimportado.valido).toBe(true);
    expect(reimportado.preview).toMatchObject({
      cursoNome: 'Engenharia de Software',
      cargaHorariaTotal: 3200,
      metaHorasComplementares: 200,
      totalMaterias: 3,
      totalPeriodos: 2,
      totalOptativas: 1,
      totalPreRequisitos: 2,
    });
  });
});
