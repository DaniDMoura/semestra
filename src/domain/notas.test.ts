import { describe, it, expect } from 'vitest';
import { Materia, REGRAS_APROVACAO_PADRAO } from './types';
import {
  calcularCR,
  calcularMediaFinalMateria,
  calcularMediaParcialMateria,
  calcularNotaAvaliacao,
  determinarSituacaoPorNotas,
  simularNotaNecessaria,
  simularNotaVS,
} from './notas';

function criarMateria(overrides: Partial<Materia> = {}): Materia {
  return {
    id: 'mat_1',
    semestreId: 'sem_ativo',
    nome: 'Estruturas de Dados II',
    icone: 'account_tree',
    cargaHoraria: 60,
    limiteFaltasPercentual: 25,
    modoMedia: 'simples',
    situacao: 'Em curso',
    encontros: [],
    avaliacoes: [],
    trabalhos: [],
    faltas: [],
    tarefas: [],
    ...overrides,
  };
}

describe('Motor de Notas, Trabalhos, VR, VS, Simuladores e CR Projetado', () => {
  it('calcula média simples e ponderada com trabalhos vinculados (limitados a notaMax) e independentes', () => {
    const simplesComVinculado = criarMateria({
      modoMedia: 'simples',
      avaliacoes: [
        { id: 'p1', titulo: 'P1', notaMax: 10, nota: 6.5 },
        { id: 'p2', titulo: 'P2', notaMax: 10, nota: 8.0 },
      ],
      trabalhos: [
        { id: 't1', titulo: 'Trabalho P1', avaliacaoVinculadaId: 'p1', notaMax: 2, nota: 1.5 }, // P1 vira 8.0
        { id: 't2', titulo: 'Trabalho Extra P2', avaliacaoVinculadaId: 'p2', notaMax: 3, nota: 3.0 }, // P2 limitado a 10.0
        { id: 't3', titulo: 'Seminário', avaliacaoVinculadaId: null, notaMax: 10, nota: 9.0 }, // independente = 9.0
      ],
    });

    // (8.0 + 10.0 + 9.0) / 3 = 9.0
    expect(calcularMediaParcialMateria(simplesComVinculado)).toBeCloseTo(9.0, 2);

    const ponderada = criarMateria({
      modoMedia: 'ponderada',
      avaliacoes: [
        { id: 'p1', titulo: 'P1', peso: 40, notaMax: 10, nota: 5.0 },
        { id: 'p2', titulo: 'P2', peso: 40, notaMax: 10, nota: 7.0 },
      ],
      trabalhos: [
        { id: 't1', titulo: 'Bônus P1', avaliacaoVinculadaId: 'p1', notaMax: 2, nota: 1.0 }, // P1 = 6.0 (peso 40)
        { id: 't2', titulo: 'Projeto Final', peso: 20, notaMax: 10, nota: 9.0 }, // peso 20
      ],
    });

    // (6.0*40 + 7.0*40 + 9.0*20) / 100 = (240 + 280 + 180) / 100 = 7.0
    expect(calcularMediaParcialMateria(ponderada)).toBeCloseTo(7.0, 2);
  });

  it('não contabiliza Avaliação sem nota na média parcial ou final mesmo quando há Trabalho vinculado com nota', () => {
    const apenasTrabalhoVinculado = criarMateria({
      modoMedia: 'simples',
      avaliacoes: [{ id: 'p1', titulo: 'P1', notaMax: 10, nota: null }],
      trabalhos: [
        { id: 't1', titulo: 'Trabalho P1', avaliacaoVinculadaId: 'p1', notaMax: 2, nota: 2.0 },
      ],
    });

    expect(calcularNotaAvaliacao(apenasTrabalhoVinculado.avaliacoes[0], apenasTrabalhoVinculado)).toBeNull();
    expect(calcularMediaParcialMateria(apenasTrabalhoVinculado)).toBeNull();
    expect(calcularMediaFinalMateria(apenasTrabalhoVinculado)).toBeNull();

    const p1ComNotaP2PendenteComTrabalho = criarMateria({
      modoMedia: 'simples',
      avaliacoes: [
        { id: 'p1', titulo: 'P1', notaMax: 10, nota: 8.0 },
        { id: 'p2', titulo: 'P2', notaMax: 10, nota: null },
      ],
      trabalhos: [
        { id: 't2', titulo: 'Lista P2', avaliacaoVinculadaId: 'p2', notaMax: 2, nota: 1.5 },
      ],
    });

    // P2 está pendente, então a média parcial considera apenas P1 (8.0), não (8.0 + 1.5)/2 = 4.75
    expect(calcularMediaParcialMateria(p1ComNotaP2PendenteComTrabalho)).toBeCloseTo(8.0, 2);
    expect(calcularMediaFinalMateria(p1ComNotaP2PendenteComTrabalho)).toBeCloseTo(8.0, 2);

    // Assim que P2 recebe nota, os pontos do trabalho vinculado são somados
    const p2ComNota: Materia = {
      ...p1ComNotaP2PendenteComTrabalho,
      avaliacoes: [
        { id: 'p1', titulo: 'P1', notaMax: 10, nota: 8.0 },
        { id: 'p2', titulo: 'P2', notaMax: 10, nota: 6.5 },
      ],
    };
    // P1 = 8.0, P2 = 6.5 + 1.5 = 8.0 -> média = 8.0
    expect(calcularNotaAvaliacao(p2ComNota.avaliacoes[1], p2ComNota)).toBeCloseTo(8.0, 2);
    expect(calcularMediaParcialMateria(p2ComNota)).toBeCloseTo(8.0, 2);
  });

  it('substitui diretamente a nota da Avaliação faltada pela VR e preserva trabalhos vinculados', () => {
    const materiaComVR = criarMateria({
      modoMedia: 'simples',
      avaliacoes: [
        { id: 'p1', titulo: 'P1', notaMax: 10, nota: null, faltou: true },
        { id: 'p2', titulo: 'P2', notaMax: 10, nota: 6.0 },
      ],
      trabalhos: [
        { id: 't1', titulo: 'Trabalho P1', avaliacaoVinculadaId: 'p1', notaMax: 2, nota: 1.0 },
      ],
      vr: {
        avaliacaoSubstituidaId: 'p1',
        nota: 7.0,
      },
    });

    // P1 via VR = 7.0 + 1.0 = 8.0; P2 = 6.0 -> média = 7.0
    expect(calcularMediaFinalMateria(materiaComVR)).toBeCloseTo(7.0, 2);
    expect(determinarSituacaoPorNotas(materiaComVR)).toBe('Aprovado');
  });

  it('calcula Simulador de Nota para próxima Avaliação pendente em média simples e ponderada', () => {
    // Ponderada: P1 peso 40 nota 5.4, P2 peso 60 pendente -> (6.0*100 - 5.4*40) / 60 = 6.4
    const ed2 = criarMateria({
      modoMedia: 'ponderada',
      avaliacoes: [
        { id: 'p1', titulo: 'P1', peso: 40, notaMax: 10, nota: 5.4 },
        { id: 'p2', titulo: 'P2', peso: 60, notaMax: 10, nota: null },
      ],
    });

    const simEd2 = simularNotaNecessaria(ed2, REGRAS_APROVACAO_PADRAO);
    expect(simEd2.disponivel).toBe(true);
    expect(simEd2.avaliacaoAlvoTitulo).toBe('P2');
    expect(simEd2.notaNecessaria).toBeCloseTo(6.4, 2);
    expect(simEd2.jaGarantido).toBe(false);
    expect(simEd2.impossivel).toBe(false);

    // Simples com trabalho vinculado já lançado na P2: P1 = 4.0, P2 pendente mas já tem Trabalho P2 = 1.5
    // Total necessário na P2 = (6.0 * 2 - 4.0) = 8.0; descontando 1.5 do trabalho -> 6.5 na prova
    const comTrabalhoPendente = criarMateria({
      modoMedia: 'simples',
      avaliacoes: [
        { id: 'p1', titulo: 'P1', notaMax: 10, nota: 4.0 },
        { id: 'p2', titulo: 'P2', notaMax: 10, nota: null },
      ],
      trabalhos: [
        { id: 't2', titulo: 'Lista P2', avaliacaoVinculadaId: 'p2', notaMax: 2, nota: 1.5 },
      ],
    });

    const simComTrab = simularNotaNecessaria(comTrabalhoPendente, REGRAS_APROVACAO_PADRAO);
    expect(simComTrab.disponivel).toBe(true);
    expect(simComTrab.notaNecessaria).toBeCloseTo(6.5, 2);

    // Caso impossível: P1 = 1.0, P2 pendente -> precisa 11.0 (> 10)
    const impossivel = criarMateria({
      modoMedia: 'simples',
      avaliacoes: [
        { id: 'p1', titulo: 'P1', notaMax: 10, nota: 1.0 },
        { id: 'p2', titulo: 'P2', notaMax: 10, nota: null },
      ],
    });
    const simImpossivel = simularNotaNecessaria(impossivel, REGRAS_APROVACAO_PADRAO);
    expect(simImpossivel.impossivel).toBe(true);
    expect(simImpossivel.notaNecessaria).toBeCloseTo(11.0, 2);
  });

  it('aplica regra de VS fechando nota final em 6,0 quando VS >= 6,0 e mantendo reprovação quando < 6,0', () => {
    const simAprov = simularNotaVS(7.5, REGRAS_APROVACAO_PADRAO);
    expect(simAprov).toEqual({
      aprovado: true,
      notaFinal: 6.0,
      situacao: 'Aprovado via VS',
    });

    const simReprov = simularNotaVS(5.9, REGRAS_APROVACAO_PADRAO);
    expect(simReprov).toEqual({
      aprovado: false,
      notaFinal: 5.9,
      situacao: 'Reprovado por nota',
    });

    const materiaEmVS = criarMateria({
      avaliacoes: [
        { id: 'p1', titulo: 'P1', notaMax: 10, nota: 4.5 },
        { id: 'p2', titulo: 'P2', notaMax: 10, nota: 5.5 },
      ],
    });
    expect(determinarSituacaoPorNotas(materiaEmVS)).toBe('Em VS');

    const aprovadaViaVS: Materia = { ...materiaEmVS, vs: { nota: 8.2 } };
    expect(calcularMediaFinalMateria(aprovadaViaVS)).toBe(6.0);
    expect(determinarSituacaoPorNotas(aprovadaViaVS)).toBe('Aprovado via VS');

    const reprovadaNaVS: Materia = { ...materiaEmVS, vs: { nota: 4.8 } };
    expect(calcularMediaFinalMateria(reprovadaNaVS)).toBeCloseTo(5.0, 2);
    expect(determinarSituacaoPorNotas(reprovadaNaVS)).toBe('Reprovado por nota');

    // Não sobrescreve Reprovado por falta
    const reprovadaFalta = criarMateria({
      situacao: 'Reprovado por falta',
      avaliacoes: [{ id: 'p1', titulo: 'P1', notaMax: 10, nota: 9.0 }],
    });
    expect(determinarSituacaoPorNotas(reprovadaFalta)).toBe('Reprovado por falta');
  });

  it('calcula CR Atual e CR Projetado ignorando matérias ativas sem notas, Trancado e Dispensado', () => {
    const materias: Materia[] = [
      // Concluídas (semestre anterior)
      criarMateria({ id: 'h1', semestreId: 'sem_1', situacao: 'Aprovado', notaFinal: 8.0 }),
      criarMateria({ id: 'h2', semestreId: 'sem_1', situacao: 'Aprovado via VS', notaFinal: 6.0 }),
      criarMateria({ id: 'h3', semestreId: 'sem_1', situacao: 'Reprovado por nota', notaFinal: 4.0 }),
      criarMateria({ id: 'h4', semestreId: 'sem_1', situacao: 'Trancado', notaFinal: null }),
      criarMateria({ id: 'h5', semestreId: 'sem_1', situacao: 'Dispensado', notaFinal: null }),
      // Ativas (semestre atual)
      criarMateria({
        id: 'a1',
        semestreId: 'sem_ativo',
        situacao: 'Em curso',
        avaliacoes: [{ id: 'p1', titulo: 'P1', notaMax: 10, nota: 9.0 }],
      }),
      criarMateria({
        id: 'a2',
        semestreId: 'sem_ativo',
        situacao: 'Em curso',
        avaliacoes: [{ id: 'p1', titulo: 'P1', notaMax: 10, nota: null }], // sem nota -> ignorada
      }),
    ];

    const resumo = calcularCR(materias, 'sem_ativo', REGRAS_APROVACAO_PADRAO);
    // CR Atual = (8.0 + 6.0 + 4.0) / 3 = 6.0
    // CR Projetado = (8.0 + 6.0 + 4.0 + 9.0) / 4 = 6.75
    // Variação = +0.75
    expect(resumo.crAtual).toBeCloseTo(6.0, 2);
    expect(resumo.crProjetado).toBeCloseTo(6.75, 2);
    expect(resumo.variacao).toBeCloseTo(0.75, 2);
    expect(resumo.totalConcluidasComNota).toBe(3);
    expect(resumo.totalAtivasComNota).toBe(1);
  });
});
