import { describe, it, expect } from 'vitest';
import {
  classesBadgeSituacao,
  classesBadgeStatusItemMatriz,
  classesTextoSituacao,
  formatarFaixaHorario,
  formatarHoras,
  formatarPrazoRelativo,
  formatarResumoEncontros,
  parseNumeroPtBr,
  rotuloBadgeStatusItemMatriz,
} from './formatters';
import { Encontro } from './types';

describe('formatarHoras', () => {
  it('formata inteiros menores que 1000 sem separador de milhar', () => {
    expect(formatarHoras(0)).toBe('0h');
    expect(formatarHoras(60)).toBe('60h');
    expect(formatarHoras(999)).toBe('999h');
  });

  it('formata inteiros a partir de 1000 com separador de milhar em pt-BR', () => {
    expect(formatarHoras(1000)).toBe('1.000h');
    expect(formatarHoras(1800)).toBe('1.800h');
    expect(formatarHoras(1920)).toBe('1.920h');
    expect(formatarHoras(3200)).toBe('3.200h');
  });

  it('formata valores decimais com vírgula e separador de milhar em pt-BR', () => {
    expect(formatarHoras(7.5)).toBe('7,5h');
    expect(formatarHoras(1234.5)).toBe('1.234,5h');
  });
});

describe('formatarResumoEncontros', () => {
  it('retorna null quando não há encontros', () => {
    expect(formatarResumoEncontros([])).toBeNull();
  });

  it('resume um único encontro com dia curto e horário', () => {
    const encontros: Encontro[] = [
      { id: '1', diaSemana: 3, horarioInicio: '14:00', duracaoHoras: 4 },
    ];
    expect(formatarResumoEncontros(encontros)).toBe('Qua · 14:00');
  });

  it('agrupa dias quando todos os encontros compartilham o mesmo horário', () => {
    const encontros: Encontro[] = [
      { id: '2', diaSemana: 3, horarioInicio: '08:00', duracaoHoras: 2 },
      { id: '1', diaSemana: 1, horarioInicio: '08:00', duracaoHoras: 2 },
    ];
    expect(formatarResumoEncontros(encontros)).toBe('Seg e Qua · 08:00');
  });

  it('formata 3 dias no mesmo horário com vírgula e "e"', () => {
    const encontros: Encontro[] = [
      { id: '1', diaSemana: 1, horarioInicio: '19:00', duracaoHoras: 2 },
      { id: '2', diaSemana: 3, horarioInicio: '19:00', duracaoHoras: 2 },
      { id: '3', diaSemana: 5, horarioInicio: '19:00', duracaoHoras: 2 },
    ];
    expect(formatarResumoEncontros(encontros)).toBe('Seg, Qua e Sex · 19:00');
  });

  it('lista dia e horário individualmente quando horários diferem', () => {
    const encontros: Encontro[] = [
      { id: '1', diaSemana: 2, horarioInicio: '08:00', duracaoHoras: 2 },
      { id: '2', diaSemana: 4, horarioInicio: '10:00', duracaoHoras: 2 },
    ];
    expect(formatarResumoEncontros(encontros)).toBe('Ter 08:00 · Qui 10:00');
  });
});

describe('formatarPrazoRelativo', () => {
  const ref = new Date(2026, 11, 2, 10, 0); // 2026-12-02

  it('retorna "em N dias" para datas futuras', () => {
    expect(formatarPrazoRelativo('2026-12-08', ref)).toBe('em 6 dias');
  });

  it('retorna "amanhã" e "hoje" para +1 e 0 dias', () => {
    expect(formatarPrazoRelativo('2026-12-03', ref)).toBe('amanhã');
    expect(formatarPrazoRelativo('2026-12-02', ref)).toBe('hoje');
  });

  it('retorna null para datas passadas ou ausentes', () => {
    expect(formatarPrazoRelativo('2026-12-01', ref)).toBeNull();
    expect(formatarPrazoRelativo(undefined, ref)).toBeNull();
  });
});

describe('classesTextoSituacao', () => {
  it('usa text-danger em Dark Mode e text-danger-light em White Mode para Em VS e reprovações', () => {
    expect(classesTextoSituacao('Em VS')).toContain('text-danger');
    expect(classesTextoSituacao('Reprovado por falta')).toContain('text-danger');
    expect(classesTextoSituacao('Reprovado por nota')).toContain('text-danger');
    expect(classesTextoSituacao('Em VS')).not.toContain('bg-');
  });
});

describe('classesBadgeSituacao', () => {
  it('usa alto contraste Forest Green no White Mode e Dark Mode para Aprovado', () => {
    const aprovado = classesBadgeSituacao('Aprovado');
    expect(aprovado).toContain('bg-blue-tint');
    expect(aprovado).toContain('text-navy');
    expect(aprovado).toContain('dark:bg-blue-deep');
    expect(aprovado).toContain('dark:text-blue-light');
  });
});

describe('formatarFaixaHorario', () => {
  it('calcula horário de término somando a duração em horas', () => {
    expect(formatarFaixaHorario('08:00', 2)).toBe('08:00 – 10:00');
    expect(formatarFaixaHorario('14:30', 4)).toBe('14:30 – 18:30');
  });

  it('faz wrap após meia-noite e aplica fallback de 2h quando duração é 0', () => {
    expect(formatarFaixaHorario('23:00', 2)).toBe('23:00 – 01:00');
    expect(formatarFaixaHorario('09:00', 0)).toBe('09:00 – 11:00');
  });

  it('retorna o texto original quando o horário é malformado', () => {
    expect(formatarFaixaHorario('invalido', 2)).toBe('invalido');
  });
});

describe('parseNumeroPtBr', () => {
  it('interpreta horas inteiras com separador de milhar pt-BR e sufixo h', () => {
    expect(parseNumeroPtBr('3.200h', /h$/i)).toBe(3200);
    expect(parseNumeroPtBr('1.920h', /h$/i)).toBe(1920);
    expect(parseNumeroPtBr('3200h', /h$/i)).toBe(3200);
    expect(parseNumeroPtBr('200h', /h$/i)).toBe(200);
    expect(parseNumeroPtBr('0h', /h$/i)).toBe(0);
    expect(parseNumeroPtBr('1.234.567h', /h$/i)).toBe(1234567);
  });

  it('interpreta decimais com vírgula pt-BR, ponto e percentuais sem sufixo obrigatório', () => {
    expect(parseNumeroPtBr('6,0')).toBe(6);
    expect(parseNumeroPtBr('7,5')).toBe(7.5);
    expect(parseNumeroPtBr('7.5')).toBe(7.5);
    expect(parseNumeroPtBr('1.234,5h', /h$/i)).toBe(1234.5);
    expect(parseNumeroPtBr('25%', /%$/)).toBe(25);
  });

  it('retorna NaN para entradas vazias ou inválidas', () => {
    expect(parseNumeroPtBr('')).toBeNaN();
    expect(parseNumeroPtBr('   ')).toBeNaN();
    expect(parseNumeroPtBr('h', /h$/i)).toBeNaN();
    expect(parseNumeroPtBr('abc')).toBeNaN();
  });
});

describe('rotuloBadgeStatusItemMatriz e classesBadgeStatusItemMatriz', () => {
  it('retorna rótulos em lowercase consistentes para todos os status e rascunho de planejamento', () => {
    expect(rotuloBadgeStatusItemMatriz('concluida')).toBe('concluída');
    expect(rotuloBadgeStatusItemMatriz('em_curso')).toBe('em curso');
    expect(rotuloBadgeStatusItemMatriz('disponivel')).toBe('disponível');
    expect(rotuloBadgeStatusItemMatriz('bloqueada')).toBe('bloqueada');
    expect(rotuloBadgeStatusItemMatriz('planejada')).toBe('planejada');
    expect(rotuloBadgeStatusItemMatriz('planejada', '2027.1')).toBe('no rascunho 2027.1');
  });

  it('retorna classes semânticas de badge para cada status da Matriz', () => {
    expect(classesBadgeStatusItemMatriz('concluida')).toContain('text-navy');
    expect(classesBadgeStatusItemMatriz('em_curso')).toContain('bg-navy');
    expect(classesBadgeStatusItemMatriz('planejada')).toContain('bg-blue-tint');
    expect(classesBadgeStatusItemMatriz('disponivel')).toContain('bg-blue-tint');
    expect(classesBadgeStatusItemMatriz('bloqueada')).toContain('text-offwhite-muted');
  });
});
