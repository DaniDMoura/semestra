import { describe, it, expect } from 'vitest';
import { gerarAlertasOndeFocar } from './alertas';
import { Materia, REGRAS_APROVACAO_PADRAO } from './types';

function criarMateriaBase(overrides: Partial<Materia> = {}): Materia {
  return {
    id: 'mat_1',
    semestreId: 'sem_ativo',
    nome: 'Cálculo III',
    icone: 'functions',
    cargaHoraria: 60,
    limiteFaltasPercentual: 25, // limite = 15h
    modoMedia: 'simples',
    situacao: 'Em curso',
    encontros: [
      { id: 'enc_1', diaSemana: 1, horarioInicio: '08:00', duracaoHoras: 2 },
      { id: 'enc_2', diaSemana: 3, horarioInicio: '08:00', duracaoHoras: 2 },
    ],
    avaliacoes: [],
    trabalhos: [],
    faltas: [],
    tarefas: [],
    ...overrides,
  };
}

describe('gerarAlertasOndeFocar', () => {
  const hoje = new Date(2026, 11, 2, 10, 0); // 2026-12-02

  it('gera alerta crítico de erro quando a Matéria estourou o limite de faltas (Reprovado por falta)', () => {
    const materia = criarMateriaBase({
      id: 'mat_estourada',
      nome: 'Sistemas Operacionais',
      situacao: 'Reprovado por falta',
      faltas: [
        { id: 'f1', data: '2026-10-01', horas: 8 },
        { id: 'f2', data: '2026-11-10', horas: 8 }, // 16h > 15h
      ],
    });

    const alertas = gerarAlertasOndeFocar([materia], 'sem_ativo', REGRAS_APROVACAO_PADRAO, hoje);

    expect(alertas).toHaveLength(1);
    expect(alertas[0]).toMatchObject({
      materiaId: 'mat_estourada',
      materiaNome: 'Sistemas Operacionais',
      tipo: 'faltas_estouradas',
      severidade: 'error',
      abaDestino: 'faltas',
    });
    expect(alertas[0].descricao).toMatch(/Reprovado por falta/i);
    expect(alertas[0].descricao).toMatch(/16h/);
  });

  it('gera alerta de aviso quando saldo restante de faltas é <= 1 Encontro mesmo abaixo de 75%', () => {
    // 60h, limite 25% = 15h; encontro de 4h; 8h faltadas (53%) -> restam 7h -> 1 encontro restante
    const materia = criarMateriaBase({
      id: 'mat_1_encontro',
      nome: 'Redes de Computadores',
      encontros: [{ id: 'enc_r1', diaSemana: 3, horarioInicio: '14:00', duracaoHoras: 4 }],
      faltas: [
        { id: 'f1', data: '2026-10-07', horas: 4 },
        { id: 'f2', data: '2026-10-14', horas: 4 },
      ],
    });

    const alertas = gerarAlertasOndeFocar([materia], 'sem_ativo', REGRAS_APROVACAO_PADRAO, hoje);

    expect(alertas).toHaveLength(1);
    expect(alertas[0]).toMatchObject({
      materiaId: 'mat_1_encontro',
      tipo: 'faltas_criticas',
      severidade: 'warning',
      abaDestino: 'faltas',
    });
    expect(alertas[0].descricao).toMatch(/1 encontro/i);
  });

  it('gera alerta de aviso quando >= 75% do limite de faltas foi consumido mesmo restando mais de 1 Encontro', () => {
    // 80h, limite 25% = 20h; encontro de 2h; 15h faltadas (75%) -> restam 5h -> 2 encontros restantes
    const materia = criarMateriaBase({
      id: 'mat_75_pct',
      nome: 'Compiladores',
      cargaHoraria: 80,
      faltas: [{ id: 'f1', data: '2026-11-01', horas: 15 }],
    });

    const alertas = gerarAlertasOndeFocar([materia], 'sem_ativo', REGRAS_APROVACAO_PADRAO, hoje);

    expect(alertas).toHaveLength(1);
    expect(alertas[0]).toMatchObject({
      materiaId: 'mat_75_pct',
      tipo: 'faltas_criticas',
      severidade: 'warning',
      abaDestino: 'faltas',
    });
    expect(alertas[0].descricao).toMatch(/75%/);
  });

  it('não gera alerta de faltas quando saldo está seguro (> 1 Encontro e < 75%)', () => {
    const materia = criarMateriaBase({
      faltas: [{ id: 'f1', data: '2026-10-01', horas: 2 }], // 2h / 15h = 13%, 6 encontros restantes
    });

    const alertas = gerarAlertasOndeFocar([materia], 'sem_ativo', REGRAS_APROVACAO_PADRAO, hoje);
    expect(alertas).toHaveLength(0);
  });

  it('gera alerta de aviso quando a média parcial está na zona de VS (< 6,0 e >= 4,0)', () => {
    const materia = criarMateriaBase({
      id: 'mat_vs',
      nome: 'Estruturas de Dados II',
      avaliacoes: [
        { id: 'p1', titulo: 'P1', notaMax: 10, nota: 5.4 },
        { id: 'p2', titulo: 'P2', data: '2026-12-20', notaMax: 10, nota: null },
      ],
    });

    const alertas = gerarAlertasOndeFocar([materia], 'sem_ativo', REGRAS_APROVACAO_PADRAO, hoje);

    expect(alertas).toHaveLength(1);
    expect(alertas[0]).toMatchObject({
      materiaId: 'mat_vs',
      tipo: 'media_vs',
      severidade: 'warning',
      abaDestino: 'notas',
    });
    expect(alertas[0].descricao).toMatch(/5,4/);
    expect(alertas[0].descricao).toMatch(/VS/i);
  });

  it('gera alerta de erro quando a média parcial está na zona de reprovação (< 4,0)', () => {
    const materia = criarMateriaBase({
      id: 'mat_reprov',
      nome: 'Álgebra Linear',
      avaliacoes: [{ id: 'p1', titulo: 'P1', notaMax: 10, nota: 3.2 }],
    });

    const alertas = gerarAlertasOndeFocar([materia], 'sem_ativo', REGRAS_APROVACAO_PADRAO, hoje);

    expect(alertas).toHaveLength(1);
    expect(alertas[0]).toMatchObject({
      materiaId: 'mat_reprov',
      tipo: 'media_reprovacao',
      severidade: 'error',
      abaDestino: 'notas',
    });
    expect(alertas[0].descricao).toMatch(/3,2/);
    expect(alertas[0].descricao).toMatch(/reprovação/i);
  });

  it('não gera alerta de média para Matéria já Aprovado via VS ou com média >= média direta', () => {
    const aprovadaVs = criarMateriaBase({
      id: 'mat_aprov_vs',
      nome: 'Física I',
      situacao: 'Aprovado via VS',
      avaliacoes: [{ id: 'p1', titulo: 'P1', notaMax: 10, nota: 5.0 }],
      vs: { nota: 6.5 },
    });
    const mediaAlta = criarMateriaBase({
      id: 'mat_boa',
      nome: 'Banco de Dados',
      avaliacoes: [{ id: 'p1', titulo: 'P1', notaMax: 10, nota: 8.5 }],
    });

    const alertas = gerarAlertasOndeFocar(
      [aprovadaVs, mediaAlta],
      'sem_ativo',
      REGRAS_APROVACAO_PADRAO,
      hoje,
    );
    expect(alertas).toHaveLength(0);
  });

  it('gera alerta de aviso para Avaliação ou Trabalho pendente agendado nos próximos 7 dias (inclusive hoje e dia +7)', () => {
    // hoje = 2026-12-02 -> janela 2026-12-02 até 2026-12-09
    const materia = criarMateriaBase({
      id: 'mat_prazos',
      nome: 'Engenharia de Software',
      avaliacoes: [
        { id: 'av_passada', titulo: 'P1', data: '2026-12-01', notaMax: 10, nota: null },
        { id: 'av_hoje', titulo: 'P2', data: '2026-12-02', notaMax: 10, nota: null },
        { id: 'av_longe', titulo: 'P3', data: '2026-12-10', notaMax: 10, nota: null },
      ],
      trabalhos: [
        { id: 'tr_dia7', titulo: 'Entrega Final', data: '2026-12-09', notaMax: 10, nota: null },
        { id: 'tr_com_nota', titulo: 'Seminário', data: '2026-12-04', notaMax: 10, nota: 9.0 },
      ],
    });

    const alertas = gerarAlertasOndeFocar([materia], 'sem_ativo', REGRAS_APROVACAO_PADRAO, hoje);

    expect(alertas).toHaveLength(2);
    expect(alertas[0]).toMatchObject({
      materiaId: 'mat_prazos',
      tipo: 'avaliacao_proxima',
      severidade: 'warning',
      abaDestino: 'notas',
    });
    expect(alertas[0].descricao).toMatch(/P2/);
    expect(alertas[0].descricao).toMatch(/hoje/i);

    expect(alertas[1]).toMatchObject({
      materiaId: 'mat_prazos',
      tipo: 'avaliacao_proxima',
      severidade: 'warning',
      abaDestino: 'notas',
    });
    expect(alertas[1].descricao).toMatch(/Entrega Final/);
    expect(alertas[1].descricao).toMatch(/09\/12/);
  });

  it('gera múltiplos alertas combinados na mesma Matéria ordenados por criticidade com sub-aba correta', () => {
    const materiaCritica = criarMateriaBase({
      id: 'mat_multi',
      nome: 'Cálculo Numérico',
      faltas: [{ id: 'f1', data: '2026-11-15', horas: 12 }], // 80%, 1 encontro restante
      avaliacoes: [
        { id: 'p1', titulo: 'P1', notaMax: 10, nota: 3.5 }, // reprovação (< 4,0)
        { id: 'p2', titulo: 'P2', data: '2026-12-05', notaMax: 10, nota: null }, // em 3 dias
      ],
    });

    const alertas = gerarAlertasOndeFocar(
      [materiaCritica],
      'sem_ativo',
      REGRAS_APROVACAO_PADRAO,
      hoje,
    );

    expect(alertas).toHaveLength(3);
    expect(alertas.map((a) => a.tipo)).toEqual([
      'media_reprovacao',
      'faltas_criticas',
      'avaliacao_proxima',
    ]);
    expect(alertas.map((a) => a.abaDestino)).toEqual(['notas', 'faltas', 'notas']);
    expect(alertas.map((a) => a.severidade)).toEqual(['error', 'warning', 'warning']);
  });

  it('ordena alertas entre múltiplas Matérias do mais crítico ao menos crítico', () => {
    const matPrazo5d = criarMateriaBase({
      id: 'm_prazo_5d',
      nome: 'Inteligência Artificial',
      avaliacoes: [{ id: 'p2', titulo: 'P2', data: '2026-12-07', notaMax: 10, nota: null }],
    });
    const matPrazo1d = criarMateriaBase({
      id: 'm_prazo_1d',
      nome: 'Computação Gráfica',
      avaliacoes: [{ id: 'p2', titulo: 'P2', data: '2026-12-03', notaMax: 10, nota: null }],
    });
    const matVs = criarMateriaBase({
      id: 'm_vs',
      nome: 'Estruturas de Dados II',
      avaliacoes: [{ id: 'p1', titulo: 'P1', notaMax: 10, nota: 5.2 }],
    });
    const matFaltaCrit = criarMateriaBase({
      id: 'm_falta_crit',
      nome: 'Banco de Dados',
      faltas: [{ id: 'f1', data: '2026-11-20', horas: 13 }], // 87%, 1 encontro
    });
    const matMediaReprov = criarMateriaBase({
      id: 'm_reprov',
      nome: 'Álgebra Linear',
      avaliacoes: [{ id: 'p1', titulo: 'P1', notaMax: 10, nota: 2.8 }],
    });
    const matEstourada = criarMateriaBase({
      id: 'm_estourada',
      nome: 'Sistemas Operacionais',
      situacao: 'Reprovado por falta',
      faltas: [{ id: 'f1', data: '2026-11-20', horas: 16 }], // 107%
    });

    const alertas = gerarAlertasOndeFocar(
      [matPrazo5d, matVs, matFaltaCrit, matMediaReprov, matEstourada, matPrazo1d],
      'sem_ativo',
      REGRAS_APROVACAO_PADRAO,
      hoje,
    );

    expect(alertas.map((a) => `${a.materiaId}:${a.tipo}`)).toEqual([
      'm_estourada:faltas_estouradas',
      'm_reprov:media_reprovacao',
      'm_falta_crit:faltas_criticas',
      'm_vs:media_vs',
      'm_prazo_1d:avaliacao_proxima',
      'm_prazo_5d:avaliacao_proxima',
    ]);
  });

  it('ignora Matérias de outros Semestres, Trancado e Dispensado, e respeita regras customizadas de aprovação', () => {
    const outroSemestre = criarMateriaBase({
      id: 'm_outro',
      semestreId: 'sem_arquivado',
      faltas: [{ id: 'f1', data: '2026-05-10', horas: 20 }],
    });
    const trancada = criarMateriaBase({
      id: 'm_trancada',
      situacao: 'Trancado',
      avaliacoes: [{ id: 'p1', titulo: 'P1', notaMax: 10, nota: 2.0 }],
    });
    const dispensada = criarMateriaBase({
      id: 'm_disp',
      situacao: 'Dispensado',
      avaliacoes: [{ id: 'p1', titulo: 'P1', data: '2026-12-03', notaMax: 10, nota: null }],
    });
    const customVs = criarMateriaBase({
      id: 'm_custom',
      nome: 'Física II',
      avaliacoes: [{ id: 'p1', titulo: 'P1', notaMax: 10, nota: 6.5 }],
    });

    const regrasCustom = { mediaDireta: 7.0, faixaVsMin: 5.0, notaMinimaVs: 6.0 };

    const alertas = gerarAlertasOndeFocar(
      [outroSemestre, trancada, dispensada, customVs],
      'sem_ativo',
      regrasCustom,
      hoje,
    );

    expect(alertas).toHaveLength(1);
    expect(alertas[0]).toMatchObject({
      materiaId: 'm_custom',
      tipo: 'media_vs',
      severidade: 'warning',
    });
  });
});
