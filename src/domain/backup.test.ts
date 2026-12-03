import { describe, it, expect } from 'vitest';
import {
  validarBackupJson,
  resumirBackup,
  calcularResumoArmazenamento,
} from './backup';
import { SemestraBackup, SemestraState } from './types';

function criarBackupValido(): SemestraBackup {
  return {
    schemaVersion: 1,
    exportedAt: '2026-12-02T15:00:00.000Z',
    data: {
      curso: {
        faculdade: 'Universidade Federal Fluminense',
        nome: 'Engenharia de Software',
        cargaHorariaTotal: 3200,
        inicioCurso: '2023-03-01',
        previsaoTermino: '2027-12-18',
        limiteFaltasPercentual: 25,
        regrasAprovacao: {
          mediaDireta: 6,
          faixaVsMin: 4,
          notaMinimaVs: 6,
        },
      },
      preferencias: {
        tema: 'dark',
        onboardingConcluido: true,
      },
      semestres: [
        {
          id: 'sem_1',
          nome: '2026.1',
          dataInicio: '2026-03-09',
          dataFim: '2026-07-17',
          ativo: false,
          arquivado: true,
          criadoEm: '2026-03-01T00:00:00.000Z',
        },
        {
          id: 'sem_2',
          nome: '2026.2',
          dataInicio: '2026-08-10',
          dataFim: '2026-12-18',
          ativo: true,
          arquivado: false,
          criadoEm: '2026-08-01T00:00:00.000Z',
        },
      ],
      materias: [
        {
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
          avaliacoes: [],
          trabalhos: [],
          faltas: [],
          tarefas: [],
        },
        {
          id: 'mat_2',
          semestreId: 'sem_2',
          nome: 'Estruturas de Dados II',
          icone: 'account_tree',
          cargaHoraria: 60,
          limiteFaltasPercentual: 25,
          modoMedia: 'ponderada',
          situacao: 'Em curso',
          encontros: [],
          avaliacoes: [{ id: 'av_1', titulo: 'P1', notaMax: 10, nota: 7.5 }],
          trabalhos: [],
          faltas: [{ id: 'f_1', data: '2026-09-10', horas: 2 }],
          tarefas: [{ id: 't_1', titulo: 'Lista 1', concluida: false }],
        },
      ],
    },
  };
}

describe('Backup JSON — Validação, Resumo e Armazenamento Local', () => {
  it('valida um backup JSON v1 bem-formado e gera resumo comparativo correto', () => {
    const backup = criarBackupValido();
    const validado = validarBackupJson(backup);

    expect(validado.schemaVersion).toBe(1);
    expect(validado.data.curso?.nome).toBe('Engenharia de Software');

    const resumo = resumirBackup(validado);
    expect(resumo).toEqual({
      faculdade: 'Universidade Federal Fluminense',
      nomeCurso: 'Engenharia de Software',
      totalSemestres: 2,
      totalMaterias: 2,
      horasConcluidas: 60,
      exportedAt: '2026-12-02T15:00:00.000Z',
    });
  });

  it('rejeita payloads nulos, primitivos, versões incompatíveis ou estrutura malformada com mensagens claras', () => {
    expect(() => validarBackupJson(null)).toThrow(/JSON inválido/i);
    expect(() => validarBackupJson('texto')).toThrow(/JSON inválido/i);
    expect(() => validarBackupJson({ schemaVersion: 2, data: {} })).toThrow(/Versão.*não suportada/i);
    expect(() => validarBackupJson({ schemaVersion: 1, data: { semestres: [] } })).toThrow(
      /incompleto/i,
    );

    const semIdSemestre = criarBackupValido();
    // @ts-expect-error testando payload malformado
    semIdSemestre.data.semestres = [{ nome: '2026.2' }];
    expect(() => validarBackupJson(semIdSemestre)).toThrow(/Semestre inválido/i);

    const semNomeMateria = criarBackupValido();
    // @ts-expect-error testando payload malformado
    semNomeMateria.data.materias = [{ id: 'm1', semestreId: 'sem_1', cargaHoraria: -10 }];
    expect(() => validarBackupJson(semNomeMateria)).toThrow(/Matéria inválida/i);

    const cursoInvalido = criarBackupValido();
    // @ts-expect-error testando payload malformado
    cursoInvalido.data.curso = { faculdade: '', nome: '', cargaHorariaTotal: 0 };
    expect(() => validarBackupJson(cursoInvalido)).toThrow(/Curso inválido/i);
  });

  it('rejeita modoMedia, limiteFaltasPercentual, icone e arrays aninhados malformados e respeita onboardingConcluido', () => {
    const modoMediaInvalido = criarBackupValido();
    // @ts-expect-error testando payload malformado
    modoMediaInvalido.data.materias[0].modoMedia = 'harmonica';
    expect(() => validarBackupJson(modoMediaInvalido)).toThrow(/modo de média/i);

    const limiteInvalido = criarBackupValido();
    limiteInvalido.data.materias[0].limiteFaltasPercentual = 150;
    expect(() => validarBackupJson(limiteInvalido)).toThrow(/limite de faltas/i);

    const iconeInvalido = criarBackupValido();
    // @ts-expect-error testando payload malformado
    iconeInvalido.data.materias[0].icone = 123;
    expect(() => validarBackupJson(iconeInvalido)).toThrow(/ícone/i);

    const encontrosMalformados = criarBackupValido();
    // @ts-expect-error testando payload malformado
    encontrosMalformados.data.materias[0].encontros = [{ id: 'e1', diaSemana: 9, horarioInicio: '', duracaoHoras: -2 }];
    expect(() => validarBackupJson(encontrosMalformados)).toThrow(/encontro inválido/i);

    const avaliacoesMalformadas = criarBackupValido();
    avaliacoesMalformadas.data.materias[0].avaliacoes = [{ id: 'a1', titulo: 'P1', notaMax: 0 }];
    expect(() => validarBackupJson(avaliacoesMalformadas)).toThrow(/avaliação inválida/i);

    const faltasMalformadas = criarBackupValido();
    faltasMalformadas.data.materias[0].faltas = [{ id: 'f1', data: '2026-10-01', horas: 0 }];
    expect(() => validarBackupJson(faltasMalformadas)).toThrow(/falta inválida/i);

    const vrMalformada = criarBackupValido();
    // @ts-expect-error testando payload malformado
    vrMalformada.data.materias[0].vr = { avaliacaoSubstituidaId: '', nota: 'abc' };
    expect(() => validarBackupJson(vrMalformada)).toThrow(/VR inválido/i);

    const semCursoNaoForcaOnboarding = criarBackupValido();
    semCursoNaoForcaOnboarding.data.curso = null;
    semCursoNaoForcaOnboarding.data.preferencias = { tema: 'light', onboardingConcluido: false };
    const validadoSemCurso = validarBackupJson(semCursoNaoForcaOnboarding);
    expect(validadoSemCurso.data.preferencias.onboardingConcluido).toBe(false);

    const semCursoSemCampoOnboarding = criarBackupValido();
    semCursoSemCampoOnboarding.data.curso = null;
    // @ts-expect-error testando campo omitido
    semCursoSemCampoOnboarding.data.preferencias = { tema: 'light' };
    const validadoOmitido = validarBackupJson(semCursoSemCampoOnboarding);
    expect(validadoOmitido.data.preferencias.onboardingConcluido).toBe(false);
  });

  it('calcula resumo do armazenamento local com contagens e tamanho estimado', () => {
    const state: SemestraState = criarBackupValido().data;
    const resumo = calcularResumoArmazenamento(state);

    expect(resumo.totalSemestres).toBe(2);
    expect(resumo.totalMaterias).toBe(2);
    expect(resumo.horasConcluidas).toBe(60);
    expect(resumo.totalAvaliacoes).toBe(1);
    expect(resumo.totalFaltas).toBe(1);
    expect(resumo.totalTarefas).toBe(1);
    expect(resumo.tamanhoEstimadoBytes).toBeGreaterThan(100);
  });
});
