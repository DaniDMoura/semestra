import { describe, it, expect } from 'vitest';
import { formatarHoras } from './formatters';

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
