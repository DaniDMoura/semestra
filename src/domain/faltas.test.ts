import { describe, it, expect } from 'vitest';
import { Materia } from './types';
import {
  calcularResumoFaltas,
  encontroJaRegistradoNaData,
  formatarDataIsoLocal,
  obterEncontrosPendentesNoDia,
  ordenarFaltasRecentes,
  resolverSituacaoComFaltas,
} from './faltas';
import { obterAulasDeHoje } from './calculations';

function criarMateria(overrides: Partial<Materia> = {}): Materia {
  return {
    id: 'mat_1',
    semestreId: 'sem_1',
    nome: 'Estruturas de Dados II',
    icone: 'account_tree',
    cargaHoraria: 60,
    limiteFaltasPercentual: 25, // 15h limite
    modoMedia: 'simples',
    situacao: 'Em curso',
    encontros: [{ id: 'enc_1', diaSemana: 3, horarioInicio: '08:00', duracaoHoras: 2 }],
    avaliacoes: [],
    trabalhos: [],
    faltas: [],
    tarefas: [],
    ...overrides,
  };
}

describe('Motor de Faltas (domínio)', () => {
  it('calcula limite, total consumido, saldo restante e encontros restantes para blocos de 2h, 4h, 6h e 8h', () => {
    // 60h com 25% = 15h limite
    const mat2h = criarMateria({
      cargaHoraria: 60,
      limiteFaltasPercentual: 25,
      encontros: [{ id: 'e2', diaSemana: 1, horarioInicio: '08:00', duracaoHoras: 2 }],
      faltas: [{ id: 'f1', data: '2026-09-10', horas: 4 }],
    });
    expect(calcularResumoFaltas(mat2h)).toEqual({
      limiteHoras: 15,
      horasFaltadas: 4,
      horasRestantes: 11,
      encontrosRestantes: 5, // floor(11 / 2) = 5
      percentualConsumido: 27, // round(4 / 15 * 100)
      estourado: false,
    });

    const mat4h = criarMateria({
      cargaHoraria: 60,
      limiteFaltasPercentual: 25,
      encontros: [{ id: 'e4', diaSemana: 3, horarioInicio: '14:00', duracaoHoras: 4 }],
      faltas: [{ id: 'f1', data: '2026-09-10', horas: 4 }],
    });
    expect(calcularResumoFaltas(mat4h)).toEqual({
      limiteHoras: 15,
      horasFaltadas: 4,
      horasRestantes: 11,
      encontrosRestantes: 2, // floor(11 / 4) = 2
      percentualConsumido: 27,
      estourado: false,
    });

    const mat6h = criarMateria({
      cargaHoraria: 120,
      limiteFaltasPercentual: 25, // 30h limite
      encontros: [{ id: 'e6', diaSemana: 5, horarioInicio: '08:00', duracaoHoras: 6 }],
      faltas: [{ id: 'f1', data: '2026-09-11', horas: 6 }],
    });
    expect(calcularResumoFaltas(mat6h)).toEqual({
      limiteHoras: 30,
      horasFaltadas: 6,
      horasRestantes: 24,
      encontrosRestantes: 4, // floor(24 / 6) = 4
      percentualConsumido: 20,
      estourado: false,
    });

    const mat8h = criarMateria({
      cargaHoraria: 120,
      limiteFaltasPercentual: 25, // 30h limite
      encontros: [{ id: 'e8', diaSemana: 6, horarioInicio: '08:00', duracaoHoras: 8 }],
      faltas: [{ id: 'f1', data: '2026-09-12', horas: 8 }],
    });
    expect(calcularResumoFaltas(mat8h)).toEqual({
      limiteHoras: 30,
      horasFaltadas: 8,
      horasRestantes: 22,
      encontrosRestantes: 2, // floor(22 / 8) = 2
      percentualConsumido: 27,
      estourado: false,
    });
  });

  it('distingue estar exatamente no limite de ultrapassar o limite e aplica transição automática para Reprovado por falta', () => {
    // Exatamente no limite (15h de 15h) -> ainda não estourado
    const noLimite = criarMateria({
      cargaHoraria: 60,
      limiteFaltasPercentual: 25,
      situacao: 'Em curso',
      faltas: [
        { id: 'f1', data: '2026-09-10', horas: 10 },
        { id: 'f2', data: '2026-09-17', horas: 5 },
      ],
    });
    expect(calcularResumoFaltas(noLimite).estourado).toBe(false);
    expect(calcularResumoFaltas(noLimite).horasRestantes).toBe(0);
    expect(calcularResumoFaltas(noLimite).encontrosRestantes).toBe(0);
    expect(resolverSituacaoComFaltas(noLimite)).toBe('Em curso');

    // Ultrapassou o limite (16h de 15h) -> Reprovado por falta
    const estourada = criarMateria({
      cargaHoraria: 60,
      limiteFaltasPercentual: 25,
      situacao: 'Em curso',
      faltas: [
        { id: 'f1', data: '2026-09-10', horas: 10 },
        { id: 'f2', data: '2026-09-17', horas: 6 },
      ],
    });
    expect(calcularResumoFaltas(estourada).estourado).toBe(true);
    expect(resolverSituacaoComFaltas(estourada)).toBe('Reprovado por falta');

    // Desfazer falta trazendo de volta para dentro do limite reverte Reprovado por falta -> Em curso
    const aposDesfazer = criarMateria({
      cargaHoraria: 60,
      limiteFaltasPercentual: 25,
      situacao: 'Reprovado por falta',
      faltas: [{ id: 'f1', data: '2026-09-10', horas: 10 }],
    });
    expect(resolverSituacaoComFaltas(aposDesfazer)).toBe('Em curso');

    // Matéria trancada ou dispensada não muda de situação
    const trancada = criarMateria({
      situacao: 'Trancado',
      faltas: [{ id: 'f1', data: '2026-09-10', horas: 20 }],
    });
    expect(resolverSituacaoComFaltas(trancada)).toBe('Trancado');
  });

  it('identifica encontros já registrados na data, pendentes no dia e ordena histórico do mais recente para o mais antigo', () => {
    const dataIso = formatarDataIsoLocal(new Date(2026, 11, 2, 10, 0));
    expect(dataIso).toBe('2026-12-02');

    const mat1 = criarMateria({
      id: 'm1',
      encontros: [{ id: 'enc_1', diaSemana: 3, horarioInicio: '08:00', duracaoHoras: 2 }],
      faltas: [
        { id: 'f_old', data: '2026-09-14', horas: 2, encontroId: 'enc_1' },
        { id: 'f_today', data: '2026-12-02', horas: 2, encontroId: 'enc_1' },
        { id: 'f_mid', data: '2026-10-20', horas: 4 },
      ],
    });
    const mat2 = criarMateria({
      id: 'm2',
      nome: 'Redes',
      encontros: [{ id: 'enc_2', diaSemana: 3, horarioInicio: '14:00', duracaoHoras: 4 }],
      faltas: [],
    });

    expect(encontroJaRegistradoNaData(mat1, 'enc_1', dataIso)?.id).toBe('f_today');
    expect(encontroJaRegistradoNaData(mat2, 'enc_2', dataIso)).toBeUndefined();

    const aulasHoje = obterAulasDeHoje([mat1, mat2], 'sem_1', new Date(2026, 11, 2, 10, 0));
    const pendentes = obterEncontrosPendentesNoDia(aulasHoje, dataIso);
    expect(pendentes).toHaveLength(1);
    expect(pendentes[0].encontro.id).toBe('enc_2');

    const ordenadas = ordenarFaltasRecentes(mat1.faltas);
    expect(ordenadas.map((f) => f.id)).toEqual(['f_today', 'f_mid', 'f_old']);
  });
});
