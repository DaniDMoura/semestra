import { describe, it, expect } from 'vitest';
import {
  validarBackupJson,
  resumirBackup,
  calcularResumoArmazenamento,
} from './backup';
import { SemestraBackup, SemestraState } from './types';

function criarBackupV1Legado() {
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

function criarBackupV2Valido(): SemestraBackup {
  return {
    schemaVersion: 2,
    exportedAt: '2026-12-08T12:00:00.000Z',
    data: {
      curso: {
        faculdade: 'Universidade Federal Fluminense',
        nome: 'Engenharia de Software',
        cargaHorariaTotal: 3200,
        metaHorasComplementares: 200,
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
          itemMatrizId: 'item_calc1',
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
          itemMatrizId: 'item_ed2',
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
      matrizCurricular: {
        origem: 'importada',
        atualizadaEm: '2026-12-08T10:00:00.000Z',
        periodos: [{ numero: 1 }, { numero: 2 }],
        itens: [
          {
            id: 'item_calc1',
            nome: 'Cálculo I',
            cargaHoraria: 60,
            periodo: 1,
            optativa: false,
            preRequisitos: [],
            planejada: false,
          },
          {
            id: 'item_ed2',
            nome: 'Estruturas de Dados II',
            cargaHoraria: 60,
            periodo: 2,
            optativa: false,
            preRequisitos: ['item_calc1'],
            planejada: false,
          },
          {
            id: 'item_opt1',
            nome: 'Computação Gráfica',
            cargaHoraria: 60,
            periodo: null,
            optativa: true,
            preRequisitos: ['item_ed2'],
            planejada: true,
            semestrePlanejado: '2027.1',
          },
        ],
      },
      atividadesComplementares: [
        {
          id: 'ativ_1',
          titulo: 'Semana Acadêmica de Computação',
          categoria: 'Evento',
          horas: 20,
          data: '2026-10-15',
          linkCertificado: 'https://certificados.uff.br/123',
          observacao: 'Participação como ouvinte',
          criadoEm: '2026-10-20T12:00:00.000Z',
        },
      ],
    },
  };
}

describe('Backup JSON — Validação v2, Normalização v1→v2, Resumo e Armazenamento Local', () => {
  it('valida um backup JSON v2 completo preservando Matriz Curricular, Atividades Complementares e metaHorasComplementares', () => {
    const backup = criarBackupV2Valido();
    const validado = validarBackupJson(backup);

    expect(validado.schemaVersion).toBe(2);
    expect(validado.data.curso?.metaHorasComplementares).toBe(200);
    expect(validado.data.matrizCurricular?.origem).toBe('importada');
    expect(validado.data.matrizCurricular?.itens).toHaveLength(3);
    expect(validado.data.matrizCurricular?.itens[2].semestrePlanejado).toBe('2027.1');
    expect(validado.data.materias[0].itemMatrizId).toBe('item_calc1');
    expect(validado.data.atividadesComplementares).toHaveLength(1);
    expect(validado.data.atividadesComplementares[0].categoria).toBe('Evento');

    const resumo = resumirBackup(validado);
    expect(resumo).toEqual({
      faculdade: 'Universidade Federal Fluminense',
      nomeCurso: 'Engenharia de Software',
      totalSemestres: 2,
      totalMaterias: 2,
      horasConcluidas: 80,
      exportedAt: '2026-12-08T12:00:00.000Z',
    });
  });

  it('normaliza backup legado schemaVersion: 1 para v2 com metaHorasComplementares 0 e Matriz Curricular auto-gerada', () => {
    const legado = criarBackupV1Legado();
    const validado = validarBackupJson(legado);

    expect(validado.schemaVersion).toBe(2);
    expect(validado.data.curso?.nome).toBe('Engenharia de Software');
    expect(validado.data.curso?.metaHorasComplementares).toBe(0);
    expect(validado.data.atividadesComplementares).toEqual([]);
    expect(validado.data.matrizCurricular).not.toBeNull();
    expect(validado.data.matrizCurricular!.origem).toBe('auto');
    expect(validado.data.matrizCurricular!.periodos).toEqual([{ numero: 1 }, { numero: 2 }]);
    expect(validado.data.matrizCurricular!.itens).toHaveLength(2);
    expect(validado.data.materias[0].itemMatrizId).toBeTruthy();
    expect(validado.data.materias[1].itemMatrizId).toBeTruthy();

    // Backup v1 sem matérias deve manter matrizCurricular como null
    const legadoSemMaterias = criarBackupV1Legado();
    legadoSemMaterias.data.materias = [];
    const validadoVazio = validarBackupJson(legadoSemMaterias);
    expect(validadoVazio.schemaVersion).toBe(2);
    expect(validadoVazio.data.matrizCurricular).toBeNull();
  });

  it('rejeita payloads nulos, primitivos, versões incompatíveis ou estrutura malformada com mensagens claras', () => {
    expect(() => validarBackupJson(null)).toThrow(/JSON inválido/i);
    expect(() => validarBackupJson('texto')).toThrow(/JSON inválido/i);
    expect(() => validarBackupJson({ schemaVersion: 3, data: {} })).toThrow(/Versão.*não suportada/i);
    expect(() => validarBackupJson({ schemaVersion: 99, data: {} })).toThrow(/Versão.*não suportada/i);
    expect(() => validarBackupJson({ schemaVersion: 1, data: { semestres: [] } })).toThrow(
      /incompleto/i,
    );

    const semIdSemestre = criarBackupV2Valido();
    // @ts-expect-error testando payload malformado
    semIdSemestre.data.semestres = [{ nome: '2026.2' }];
    expect(() => validarBackupJson(semIdSemestre)).toThrow(/Semestre inválido/i);

    const semNomeMateria = criarBackupV2Valido();
    // @ts-expect-error testando payload malformado
    semNomeMateria.data.materias = [{ id: 'm1', semestreId: 'sem_1', cargaHoraria: -10 }];
    expect(() => validarBackupJson(semNomeMateria)).toThrow(/Matéria inválida/i);

    const cursoInvalido = criarBackupV2Valido();
    // @ts-expect-error testando payload malformado
    cursoInvalido.data.curso = { faculdade: '', nome: '', cargaHorariaTotal: 0 };
    expect(() => validarBackupJson(cursoInvalido)).toThrow(/Curso inválido/i);

    const metaNegativa = criarBackupV2Valido();
    metaNegativa.data.curso!.metaHorasComplementares = -20;
    expect(() => validarBackupJson(metaNegativa)).toThrow(/meta.*complementar/i);
  });

  it('rejeita Matriz Curricular e Atividades Complementares malformadas em backups v2', () => {
    const categoriaInvalida = criarBackupV2Valido();
    // @ts-expect-error testando categoria fora das 7 fixas
    categoriaInvalida.data.atividadesComplementares[0].categoria = 'Esporte';
    expect(() => validarBackupJson(categoriaInvalida)).toThrow(/Atividade Complementar inválida/i);

    const horasInvalidas = criarBackupV2Valido();
    horasInvalidas.data.atividadesComplementares[0].horas = 0;
    expect(() => validarBackupJson(horasInvalidas)).toThrow(/Atividade Complementar inválida/i);

    const matrizOrigemInvalida = criarBackupV2Valido();
    // @ts-expect-error testando origem inválida
    matrizOrigemInvalida.data.matrizCurricular!.origem = 'desconhecida';
    expect(() => validarBackupJson(matrizOrigemInvalida)).toThrow(/Matriz Curricular inválida/i);

    const itemInvalido = criarBackupV2Valido();
    itemInvalido.data.matrizCurricular!.itens[0].cargaHoraria = -10;
    expect(() => validarBackupJson(itemInvalido)).toThrow(/Item da Matriz inválido/i);
  });

  it('rejeita modoMedia, limiteFaltasPercentual, icone e arrays aninhados malformados e respeita onboardingConcluido', () => {
    const modoMediaInvalido = criarBackupV2Valido();
    // @ts-expect-error testando payload malformado
    modoMediaInvalido.data.materias[0].modoMedia = 'harmonica';
    expect(() => validarBackupJson(modoMediaInvalido)).toThrow(/modo de média/i);

    const limiteInvalido = criarBackupV2Valido();
    limiteInvalido.data.materias[0].limiteFaltasPercentual = 150;
    expect(() => validarBackupJson(limiteInvalido)).toThrow(/limite de faltas/i);

    const iconeInvalido = criarBackupV2Valido();
    // @ts-expect-error testando payload malformado
    iconeInvalido.data.materias[0].icone = 123;
    expect(() => validarBackupJson(iconeInvalido)).toThrow(/ícone/i);

    const encontrosMalformados = criarBackupV2Valido();
    // @ts-expect-error testando payload malformado
    encontrosMalformados.data.materias[0].encontros = [{ id: 'e1', diaSemana: 9, horarioInicio: '', duracaoHoras: -2 }];
    expect(() => validarBackupJson(encontrosMalformados)).toThrow(/encontro inválido/i);

    const avaliacoesMalformadas = criarBackupV2Valido();
    avaliacoesMalformadas.data.materias[0].avaliacoes = [{ id: 'a1', titulo: 'P1', notaMax: 0 }];
    expect(() => validarBackupJson(avaliacoesMalformadas)).toThrow(/avaliação inválida/i);

    const faltasMalformadas = criarBackupV2Valido();
    faltasMalformadas.data.materias[0].faltas = [{ id: 'f1', data: '2026-10-01', horas: 0 }];
    expect(() => validarBackupJson(faltasMalformadas)).toThrow(/falta inválida/i);

    const vrMalformada = criarBackupV2Valido();
    // @ts-expect-error testando payload malformado
    vrMalformada.data.materias[0].vr = { avaliacaoSubstituidaId: '', nota: 'abc' };
    expect(() => validarBackupJson(vrMalformada)).toThrow(/VR inválido/i);

    const semCursoNaoForcaOnboarding = criarBackupV2Valido();
    semCursoNaoForcaOnboarding.data.curso = null;
    semCursoNaoForcaOnboarding.data.preferencias = { tema: 'light', onboardingConcluido: false };
    const validadoSemCurso = validarBackupJson(semCursoNaoForcaOnboarding);
    expect(validadoSemCurso.data.preferencias.onboardingConcluido).toBe(false);

    const semCursoSemCampoOnboarding = criarBackupV2Valido();
    semCursoSemCampoOnboarding.data.curso = null;
    // @ts-expect-error testando campo omitido
    semCursoSemCampoOnboarding.data.preferencias = { tema: 'light' };
    const validadoOmitido = validarBackupJson(semCursoSemCampoOnboarding);
    expect(validadoOmitido.data.preferencias.onboardingConcluido).toBe(false);
  });

  it('normaliza tema legado "system" ou inválido para "dark" ou "light" sem erro', () => {
    const backupComSystem = criarBackupV2Valido();
    // @ts-expect-error testando tema legado 'system'
    backupComSystem.data.preferencias = { tema: 'system', onboardingConcluido: true };
    const validadoSystem = validarBackupJson(backupComSystem);
    expect(validadoSystem.data.preferencias.tema).toBe('dark');

    const backupComInvalido = criarBackupV2Valido();
    // @ts-expect-error testando tema desconhecido
    backupComInvalido.data.preferencias = { tema: 'sepia', onboardingConcluido: true };
    const validadoInvalido = validarBackupJson(backupComInvalido);
    expect(validadoInvalido.data.preferencias.tema).toBe('dark');
  });

  it('calcula resumo do armazenamento local com contagens e tamanho estimado', () => {
    const state: SemestraState = criarBackupV2Valido().data;
    const resumo = calcularResumoArmazenamento(state);

    expect(resumo.totalSemestres).toBe(2);
    expect(resumo.totalMaterias).toBe(2);
    expect(resumo.horasConcluidas).toBe(80);
    expect(resumo.totalAvaliacoes).toBe(1);
    expect(resumo.totalFaltas).toBe(1);
    expect(resumo.totalTarefas).toBe(1);
    expect(resumo.tamanhoEstimadoBytes).toBeGreaterThan(100);
  });
});
