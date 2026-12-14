import { describe, it, expect } from 'vitest';
import {
  classesBadgeSituacao,
  classesTextoSituacao,
  formatarHoras,
  formatarPrazoRelativo,
  formatarResumoEncontros,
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
