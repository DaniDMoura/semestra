import {
  AtividadeComplementar,
  AtividadeComplementarInput,
  AtividadeComplementarUpdateInput,
  AtualizarRegistroHistoricoInput,
  Avaliacao,
  AvaliacaoInput,
  CATEGORIAS_ATIVIDADE_COMPLEMENTAR,
  Curso,
  CursoUpdateInput,
  Encontro,
  EncontroInput,
  Falta,
  FaltaInput,
  FaltaUpdateInput,
  FecharSemestreInput,
  HistoricoRapidoInput,
  ItemMatriz,
  ItemMatrizInput,
  ItemMatrizUpdateInput,
  MarcarItemMatrizConcluidoInput,
  Materia,
  MateriaInput,
  MateriaUpdateInput,
  MatrizCurricular,
  NovoSemestreInput,
  OnboardingInput,
  PeriodoMatrizInput,
  PlanejamentoItemMatrizInput,
  PREFERENCIAS_PADRAO,
  Preferencias,
  REGRAS_APROVACAO_PADRAO,
  RegrasAprovacao,
  RegistroFaltaEmLoteItem,
  RegistroVR,
  RegistroVS,
  ResultadoFaltaEmLote,
  SemestraBackup,
  SemestraState,
  Semestre,
  SemestreUpdateInput,
  SituacaoMateria,
  Tarefa,
  TarefaInput,
  Trabalho,
  TrabalhoInput,
} from '@/domain/types';
import { determinarSituacaoPorNotas } from '@/domain/notas';
import { resolverSituacaoComFaltas } from '@/domain/faltas';
import { inferirDatasPorNomeSemestre, situacaoAceitaNotaFinal } from '@/domain/historico';
import {
  adicionarPeriodoNaMatriz,
  atualizarPeriodoNaMatriz,
  excluirPeriodoNaMatriz,
  removerItemDaMatriz,
  validarPreRequisitosSemCiclo,
} from '@/domain/matriz';
import { validarBackupJson } from '@/domain/backup';
import {
  analisarJsonMatrizCurricular,
  aplicarMatrizImportadaComRevinculacao,
  MatrizCurricularExportJson,
  serializarMatrizParaExportacao,
} from '@/domain/matriz-io';
import {
  IndexedDbOptions,
  openSemestraDatabase,
  requestToPromise,
  STORE_ATIVIDADES,
  STORE_MATERIAS,
  STORE_META,
  STORE_SEMESTRES,
  transactionComplete,
} from './indexeddb-adapter';

import { criarEstadoDemonstracao } from './demo-seed';

interface MetaRecord<T = unknown> {
  key: string;
  value: T;
}

function gerarId(prefixo: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefixo}_${crypto.randomUUID()}`;
  }
  return `${prefixo}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export interface SemestraRepository {
  carregarEstado(): Promise<SemestraState>;
  salvarOnboarding(input: OnboardingInput): Promise<SemestraState>;
  pularOnboarding(): Promise<SemestraState>;
  carregarDadosDemonstracao(): Promise<SemestraState>;
  criarSemestre(input: NovoSemestreInput): Promise<Semestre>;
  atualizarSemestre(semestreId: string, input: SemestreUpdateInput): Promise<Semestre>;
  definirSemestreAtivo(semestreId: string): Promise<Semestre[]>;
  atualizarCurso(input: CursoUpdateInput): Promise<Curso>;
  atualizarMetaHorasComplementares(metaHorasComplementares: number): Promise<Curso>;
  criarAtividadeComplementar(input: AtividadeComplementarInput): Promise<AtividadeComplementar>;
  atualizarAtividadeComplementar(
    atividadeId: string,
    input: AtividadeComplementarUpdateInput,
  ): Promise<AtividadeComplementar>;
  excluirAtividadeComplementar(atividadeId: string): Promise<void>;
  criarMateria(input: MateriaInput): Promise<Materia>;
  atualizarMateria(materiaId: string, input: MateriaUpdateInput): Promise<Materia>;
  excluirMateria(materiaId: string): Promise<void>;
  salvarAvaliacao(
    materiaId: string,
    input: AvaliacaoInput,
    avaliacaoId?: string,
  ): Promise<Materia>;
  excluirAvaliacao(materiaId: string, avaliacaoId: string): Promise<Materia>;
  salvarTrabalho(materiaId: string, input: TrabalhoInput, trabalhoId?: string): Promise<Materia>;
  excluirTrabalho(materiaId: string, trabalhoId: string): Promise<Materia>;
  definirVR(materiaId: string, vr: RegistroVR | null): Promise<Materia>;
  definirVS(materiaId: string, vs: RegistroVS | null): Promise<Materia>;
  registrarFalta(materiaId: string, input: FaltaInput): Promise<{ materia: Materia; falta: Falta }>;
  atualizarFalta(materiaId: string, faltaId: string, input: FaltaUpdateInput): Promise<Materia>;
  removerFalta(materiaId: string, faltaId: string): Promise<Materia>;
  registrarFaltasEmLote(itens: RegistroFaltaEmLoteItem[]): Promise<ResultadoFaltaEmLote[]>;
  removerFaltasEmLote(itens: { materiaId: string; faltaId: string }[]): Promise<void>;
  adicionarTarefa(materiaId: string, input: TarefaInput): Promise<Tarefa>;
  alternarTarefa(materiaId: string, tarefaId: string): Promise<Tarefa>;
  excluirTarefa(materiaId: string, tarefaId: string): Promise<void>;
  lancarHistoricoRapido(input: HistoricoRapidoInput): Promise<{
    semestre: Semestre;
    materia: Materia;
    semestreCriado: boolean;
  }>;
  atualizarRegistroHistorico(
    materiaId: string,
    input: AtualizarRegistroHistoricoInput,
  ): Promise<Materia>;
  fecharSemestre(input: FecharSemestreInput): Promise<{
    semestreArquivado: Semestre;
    novoSemestre: Semestre;
    materiasAtualizadas: Materia[];
  }>;
  atualizarPlanejamentoItemMatriz(
    itemMatrizId: string,
    input: PlanejamentoItemMatrizInput,
  ): Promise<ItemMatriz>;
  criarPeriodoMatriz(input?: PeriodoMatrizInput): Promise<MatrizCurricular>;
  atualizarPeriodoMatriz(numeroAtual: number, input: PeriodoMatrizInput): Promise<MatrizCurricular>;
  excluirPeriodoMatriz(numero: number): Promise<MatrizCurricular>;
  criarItemMatriz(input: ItemMatrizInput): Promise<{ matriz: MatrizCurricular; item: ItemMatriz }>;
  atualizarItemMatriz(
    itemId: string,
    input: ItemMatrizUpdateInput,
  ): Promise<{ matriz: MatrizCurricular; item: ItemMatriz }>;
  excluirItemMatriz(itemId: string): Promise<MatrizCurricular>;
  marcarItemMatrizConcluido(
    itemId: string,
    input: MarcarItemMatrizConcluidoInput,
  ): Promise<{ semestre: Semestre; materia: Materia; matriz: MatrizCurricular }>;
  salvarPreferencias(parcial: Partial<Preferencias>): Promise<Preferencias>;
  exportarSnapshot(): Promise<SemestraBackup>;
  importarSnapshot(payload: unknown): Promise<SemestraState>;
  importarMatrizCurricular(entrada: string | unknown): Promise<{
    state: SemestraState;
    materiasVinculadas: number;
    optativasPreservadas: number;
  }>;
  exportarMatrizCurricular(): Promise<MatrizCurricularExportJson>;
  limparTodosOsDados(): Promise<SemestraState>;
}

export function createSemestraRepository(options?: IndexedDbOptions): SemestraRepository {
  function recalcularSituacaoMateria(
    materia: Materia,
    regras: RegrasAprovacao,
  ): SituacaoMateria {
    if (materia.situacao === 'Trancado' || materia.situacao === 'Dispensado') {
      return materia.situacao;
    }
    const baseSemFalta: Materia =
      materia.situacao === 'Reprovado por falta'
        ? { ...materia, situacao: 'Em curso' }
        : materia;
    const situacaoPorNotas = determinarSituacaoPorNotas(baseSemFalta, regras);
    return resolverSituacaoComFaltas(
      { ...materia, situacao: situacaoPorNotas },
      situacaoPorNotas,
    );
  }

  async function withDb<T>(fn: (db: IDBDatabase) => Promise<T>): Promise<T> {
    const db = await openSemestraDatabase(options);
    try {
      return await fn(db);
    } finally {
      db.close();
    }
  }

  async function carregarEstado(): Promise<SemestraState> {
    return withDb(async (db) => {
      const tx = db.transaction(
        [STORE_META, STORE_SEMESTRES, STORE_MATERIAS, STORE_ATIVIDADES],
        'readonly',
      );
      const metaStore = tx.objectStore(STORE_META);
      const semestresStore = tx.objectStore(STORE_SEMESTRES);
      const materiasStore = tx.objectStore(STORE_MATERIAS);
      const atividadesStore = tx.objectStore(STORE_ATIVIDADES);

      const [cursoRecord, prefRecord, matrizRecord, semestres, materias, atividades] =
        await Promise.all([
          requestToPromise<MetaRecord<Curso> | undefined>(metaStore.get('curso')),
          requestToPromise<MetaRecord<Preferencias> | undefined>(metaStore.get('preferencias')),
          requestToPromise<MetaRecord<MatrizCurricular> | undefined>(
            metaStore.get('matrizCurricular'),
          ),
          requestToPromise<Semestre[]>(semestresStore.getAll()),
          requestToPromise<Materia[]>(materiasStore.getAll()),
          requestToPromise<AtividadeComplementar[]>(atividadesStore.getAll()),
        ]);

      const cursoNormalizado: Curso | null = cursoRecord?.value
        ? {
            ...cursoRecord.value,
            metaHorasComplementares:
              typeof cursoRecord.value.metaHorasComplementares === 'number' &&
              Number.isFinite(cursoRecord.value.metaHorasComplementares) &&
              cursoRecord.value.metaHorasComplementares >= 0
                ? cursoRecord.value.metaHorasComplementares
                : 0,
          }
        : null;

      return {
        curso: cursoNormalizado,
        preferencias: prefRecord?.value ?? { ...PREFERENCIAS_PADRAO },
        semestres: semestres ?? [],
        materias: materias ?? [],
        matrizCurricular: matrizRecord?.value ?? null,
        atividadesComplementares: atividades ?? [],
      };
    });
  }

  async function salvarOnboarding(input: OnboardingInput): Promise<SemestraState> {
    const curso: Curso = {
      faculdade: input.faculdade.trim(),
      nome: input.nomeCurso.trim(),
      cargaHorariaTotal: input.cargaHorariaTotal,
      metaHorasComplementares: 0,
      limiteFaltasPercentual: 25,
      regrasAprovacao: { ...REGRAS_APROVACAO_PADRAO },
    };

    const semestre: Semestre = {
      id: gerarId('sem'),
      nome: input.semestreNome.trim(),
      dataInicio: input.semestreInicio,
      dataFim: input.semestreFim,
      ativo: true,
      arquivado: false,
      criadoEm: new Date().toISOString(),
    };

    const estadoAtual = await carregarEstado();
    const preferencias: Preferencias = {
      ...estadoAtual.preferencias,
      onboardingConcluido: true,
    };

    await withDb(async (db) => {
      const tx = db.transaction([STORE_META, STORE_SEMESTRES], 'readwrite');
      const metaStore = tx.objectStore(STORE_META);
      const semestresStore = tx.objectStore(STORE_SEMESTRES);

      metaStore.put({ key: 'curso', value: curso });
      metaStore.put({ key: 'preferencias', value: preferencias });
      semestresStore.put(semestre);

      await transactionComplete(tx);
    });

    return carregarEstado();
  }

  async function pularOnboarding(): Promise<SemestraState> {
    const hoje = new Date();
    const ano = hoje.getFullYear();
    const segundoSemestre = hoje.getMonth() >= 6;
    const semestreNome = `${ano}.${segundoSemestre ? '2' : '1'}`;
    const semestreInicio = segundoSemestre ? `${ano}-08-01` : `${ano}-03-01`;
    const semestreFim = segundoSemestre ? `${ano}-12-18` : `${ano}-07-15`;

    return salvarOnboarding({
      faculdade: 'Minha Faculdade',
      nomeCurso: 'Meu Curso',
      cargaHorariaTotal: 3200,
      semestreNome,
      semestreInicio,
      semestreFim,
    });
  }

  async function gravarEstadoCompleto(estado: SemestraState): Promise<SemestraState> {
    await withDb(async (db) => {
      const tx = db.transaction(
        [STORE_META, STORE_SEMESTRES, STORE_MATERIAS, STORE_ATIVIDADES],
        'readwrite',
      );
      const metaStore = tx.objectStore(STORE_META);
      const semestresStore = tx.objectStore(STORE_SEMESTRES);
      const materiasStore = tx.objectStore(STORE_MATERIAS);
      const atividadesStore = tx.objectStore(STORE_ATIVIDADES);

      metaStore.clear();
      semestresStore.clear();
      materiasStore.clear();
      atividadesStore.clear();

      if (estado.curso) {
        metaStore.put({ key: 'curso', value: estado.curso });
      }
      metaStore.put({ key: 'preferencias', value: estado.preferencias });
      if (estado.matrizCurricular) {
        metaStore.put({ key: 'matrizCurricular', value: estado.matrizCurricular });
      }

      for (const semestre of estado.semestres) {
        semestresStore.put(semestre);
      }
      for (const materia of estado.materias) {
        materiasStore.put(materia);
      }
      for (const atividade of estado.atividadesComplementares) {
        atividadesStore.put(atividade);
      }

      await transactionComplete(tx);
    });

    return carregarEstado();
  }

  async function carregarDadosDemonstracao(): Promise<SemestraState> {
    const demo = criarEstadoDemonstracao();
    return gravarEstadoCompleto(demo);
  }

  function prepararMatriculasPlanejadas(
    estadoAtual: SemestraState,
    semestreId: string,
    itensMatrizPlanejadosIds?: string[],
  ): {
    novasMaterias: Materia[];
    matrizAtualizada: MatrizCurricular | null;
  } {
    const ids = new Set(itensMatrizPlanejadosIds ?? []);
    if (ids.size === 0 || !estadoAtual.matrizCurricular) {
      return { novasMaterias: [], matrizAtualizada: null };
    }

    const limitePadrao = estadoAtual.curso?.limiteFaltasPercentual ?? 25;
    const novasMaterias: Materia[] = [];
    let houveAlteracaoMatriz = false;

    const itensAtualizados = estadoAtual.matrizCurricular.itens.map((item) => {
      if (!ids.has(item.id)) return item;
      novasMaterias.push({
        id: gerarId('mat'),
        semestreId,
        itemMatrizId: item.id,
        nome: item.nome,
        icone: 'menu_book',
        cargaHoraria: item.cargaHoraria,
        limiteFaltasPercentual: limitePadrao,
        modoMedia: 'simples',
        situacao: 'Em curso',
        encontros: [],
        avaliacoes: [],
        trabalhos: [],
        faltas: [],
        tarefas: [],
      });
      houveAlteracaoMatriz = true;
      const { semestrePlanejado: _removido, ...resto } = item;
      void _removido;
      return {
        ...resto,
        planejada: false,
      };
    });

    if (!houveAlteracaoMatriz) {
      return { novasMaterias: [], matrizAtualizada: null };
    }

    return {
      novasMaterias,
      matrizAtualizada: {
        ...estadoAtual.matrizCurricular,
        itens: itensAtualizados,
        atualizadaEm: new Date().toISOString(),
      },
    };
  }

  async function atualizarPlanejamentoItemMatriz(
    itemMatrizId: string,
    input: PlanejamentoItemMatrizInput,
  ): Promise<ItemMatriz> {
    const estadoAtual = await carregarEstado();
    if (!estadoAtual.matrizCurricular) {
      throw new Error('Matriz Curricular não encontrada.');
    }

    let itemAtualizado: ItemMatriz | null = null;
    const semestreLimpo = input.planejada ? input.semestrePlanejado?.trim() || undefined : undefined;

    const itensAtualizados = estadoAtual.matrizCurricular.itens.map((item) => {
      if (item.id !== itemMatrizId) return item;
      const { semestrePlanejado: _anterior, ...resto } = item;
      void _anterior;
      itemAtualizado = {
        ...resto,
        planejada: input.planejada,
        ...(semestreLimpo ? { semestrePlanejado: semestreLimpo } : {}),
      };
      return itemAtualizado;
    });

    if (!itemAtualizado) {
      throw new Error(`Item da Matriz não encontrado: ${itemMatrizId}`);
    }

    const matrizAtualizada: MatrizCurricular = {
      ...estadoAtual.matrizCurricular,
      itens: itensAtualizados,
      atualizadaEm: new Date().toISOString(),
    };

    await withDb(async (db) => {
      const tx = db.transaction([STORE_META], 'readwrite');
      tx.objectStore(STORE_META).put({ key: 'matrizCurricular', value: matrizAtualizada });
      await transactionComplete(tx);
    });

    return itemAtualizado;
  }

  async function criarSemestre(input: NovoSemestreInput): Promise<Semestre> {
    const ativar = input.ativar ?? true;
    const novo: Semestre = {
      id: gerarId('sem'),
      nome: input.nome.trim(),
      dataInicio: input.dataInicio,
      dataFim: input.dataFim,
      ativo: ativar,
      arquivado: false,
      criadoEm: new Date().toISOString(),
    };

    const estadoAtual = await carregarEstado();
    const { novasMaterias, matrizAtualizada } = prepararMatriculasPlanejadas(
      estadoAtual,
      novo.id,
      input.itensMatrizPlanejadosIds,
    );

    await withDb(async (db) => {
      const stores =
        novasMaterias.length > 0
          ? [STORE_SEMESTRES, STORE_MATERIAS, STORE_META]
          : [STORE_SEMESTRES];
      const tx = db.transaction(stores, 'readwrite');
      const store = tx.objectStore(STORE_SEMESTRES);

      if (ativar) {
        for (const existente of estadoAtual.semestres) {
          if (existente.ativo) {
            store.put({ ...existente, ativo: false });
          }
        }
      }
      store.put(novo);

      if (novasMaterias.length > 0) {
        const materiasStore = tx.objectStore(STORE_MATERIAS);
        for (const materia of novasMaterias) {
          materiasStore.put(materia);
        }
      }
      if (matrizAtualizada) {
        tx.objectStore(STORE_META).put({ key: 'matrizCurricular', value: matrizAtualizada });
      }
      await transactionComplete(tx);
    });

    return novo;
  }

  async function atualizarSemestre(
    semestreId: string,
    input: SemestreUpdateInput,
  ): Promise<Semestre> {
    const nome = input.nome.trim();
    if (!nome) {
      throw new Error('Nome do semestre é obrigatório.');
    }
    if (!input.dataInicio || !input.dataFim) {
      throw new Error('Datas de início e término do semestre são obrigatórias.');
    }

    const estadoAtual = await carregarEstado();
    const existente = estadoAtual.semestres.find((s) => s.id === semestreId);
    if (!existente) {
      throw new Error(`Semestre não encontrado: ${semestreId}`);
    }

    const atualizado: Semestre = {
      ...existente,
      nome,
      dataInicio: input.dataInicio,
      dataFim: input.dataFim,
    };

    await withDb(async (db) => {
      const tx = db.transaction([STORE_SEMESTRES], 'readwrite');
      tx.objectStore(STORE_SEMESTRES).put(atualizado);
      await transactionComplete(tx);
    });

    return atualizado;
  }

  async function atualizarCurso(input: CursoUpdateInput): Promise<Curso> {
    const faculdade = input.faculdade.trim();
    const nome = input.nome.trim();
    if (!faculdade || !nome) {
      throw new Error('Nome da faculdade e nome do curso são obrigatórios.');
    }
    if (!Number.isFinite(input.cargaHorariaTotal) || input.cargaHorariaTotal <= 0) {
      throw new Error('Carga horária total deve ser maior que zero.');
    }
    if (
      !Number.isFinite(input.limiteFaltasPercentual) ||
      input.limiteFaltasPercentual < 0 ||
      input.limiteFaltasPercentual > 100
    ) {
      throw new Error('Limite padrão de faltas deve estar entre 0% e 100%.');
    }

    const { mediaDireta, faixaVsMin, notaMinimaVs } = input.regrasAprovacao;
    if (
      !Number.isFinite(mediaDireta) ||
      !Number.isFinite(faixaVsMin) ||
      !Number.isFinite(notaMinimaVs) ||
      faixaVsMin < 0 ||
      mediaDireta > 10 ||
      faixaVsMin > mediaDireta ||
      notaMinimaVs < 0 ||
      notaMinimaVs > 10
    ) {
      throw new Error('Regras de aprovação inválidas. Verifique os valores entre 0 e 10.');
    }

    const inicioCurso = input.inicioCurso?.trim() || undefined;
    const previsaoTermino = input.previsaoTermino?.trim() || undefined;

    const estadoAtual = await carregarEstado();

    const metaHorasComplementares =
      input.metaHorasComplementares !== undefined
        ? input.metaHorasComplementares
        : (estadoAtual.curso?.metaHorasComplementares ?? 0);

    if (!Number.isFinite(metaHorasComplementares) || metaHorasComplementares < 0) {
      throw new Error('Meta de horas complementares deve ser maior ou igual a zero.');
    }

    const cursoAtualizado: Curso = {
      faculdade,
      nome,
      cargaHorariaTotal: input.cargaHorariaTotal,
      metaHorasComplementares,
      ...(inicioCurso ? { inicioCurso } : {}),
      ...(previsaoTermino ? { previsaoTermino } : {}),
      limiteFaltasPercentual: input.limiteFaltasPercentual,
      regrasAprovacao: {
        mediaDireta,
        faixaVsMin,
        notaMinimaVs,
      },
    };
    const semestresArquivadosIds = new Set(
      estadoAtual.semestres.filter((s) => s.arquivado).map((s) => s.id),
    );

    const materiasRecalculadas: Materia[] = [];
    for (const materia of estadoAtual.materias) {
      if (semestresArquivadosIds.has(materia.semestreId)) continue;
      const novaSituacao = recalcularSituacaoMateria(materia, cursoAtualizado.regrasAprovacao);
      if (novaSituacao !== materia.situacao) {
        materiasRecalculadas.push({
          ...materia,
          situacao: novaSituacao,
        });
      }
    }

    await withDb(async (db) => {
      const stores =
        materiasRecalculadas.length > 0 ? [STORE_META, STORE_MATERIAS] : [STORE_META];
      const tx = db.transaction(stores, 'readwrite');
      tx.objectStore(STORE_META).put({ key: 'curso', value: cursoAtualizado });
      if (materiasRecalculadas.length > 0) {
        const materiasStore = tx.objectStore(STORE_MATERIAS);
        for (const materia of materiasRecalculadas) {
          materiasStore.put(materia);
        }
      }
      await transactionComplete(tx);
    });

    return cursoAtualizado;
  }

  async function atualizarMetaHorasComplementares(
    metaHorasComplementares: number,
  ): Promise<Curso> {
    if (!Number.isFinite(metaHorasComplementares) || metaHorasComplementares < 0) {
      throw new Error('Meta de horas complementares deve ser maior ou igual a zero.');
    }

    const estadoAtual = await carregarEstado();
    const cursoBase: Curso = estadoAtual.curso ?? {
      faculdade: '',
      nome: 'Meu Curso',
      cargaHorariaTotal: 3200,
      metaHorasComplementares: 0,
      limiteFaltasPercentual: 25,
      regrasAprovacao: { ...REGRAS_APROVACAO_PADRAO },
    };

    const cursoAtualizado: Curso = {
      ...cursoBase,
      metaHorasComplementares,
    };

    await withDb(async (db) => {
      const tx = db.transaction([STORE_META], 'readwrite');
      tx.objectStore(STORE_META).put({ key: 'curso', value: cursoAtualizado });
      await transactionComplete(tx);
    });

    return cursoAtualizado;
  }

  async function criarAtividadeComplementar(
    input: AtividadeComplementarInput,
  ): Promise<AtividadeComplementar> {
    const titulo = input.titulo.trim();
    if (!titulo) {
      throw new Error('Informe o título da atividade complementar.');
    }
    if (!CATEGORIAS_ATIVIDADE_COMPLEMENTAR.includes(input.categoria)) {
      throw new Error('Categoria de atividade complementar inválida.');
    }
    if (!Number.isFinite(input.horas) || input.horas <= 0) {
      throw new Error('Informe uma quantidade de horas maior que zero.');
    }

    const data = input.data?.trim() || undefined;
    const linkCertificado = input.linkCertificado?.trim() || undefined;
    const observacao = input.observacao?.trim() || undefined;

    const nova: AtividadeComplementar = {
      id: gerarId('ac'),
      titulo,
      categoria: input.categoria,
      horas: input.horas,
      ...(data ? { data } : {}),
      ...(linkCertificado ? { linkCertificado } : {}),
      ...(observacao ? { observacao } : {}),
      criadoEm: new Date().toISOString(),
    };

    await withDb(async (db) => {
      const tx = db.transaction([STORE_ATIVIDADES], 'readwrite');
      tx.objectStore(STORE_ATIVIDADES).put(nova);
      await transactionComplete(tx);
    });

    return nova;
  }

  async function atualizarAtividadeComplementar(
    atividadeId: string,
    input: AtividadeComplementarUpdateInput,
  ): Promise<AtividadeComplementar> {
    const existente = await withDb(async (db) => {
      const tx = db.transaction([STORE_ATIVIDADES], 'readonly');
      return requestToPromise<AtividadeComplementar | undefined>(
        tx.objectStore(STORE_ATIVIDADES).get(atividadeId),
      );
    });

    if (!existente) {
      throw new Error(`Atividade complementar não encontrada: ${atividadeId}`);
    }

    const titulo = input.titulo !== undefined ? input.titulo.trim() : existente.titulo;
    if (!titulo) {
      throw new Error('Informe o título da atividade complementar.');
    }

    const categoria = input.categoria !== undefined ? input.categoria : existente.categoria;
    if (!CATEGORIAS_ATIVIDADE_COMPLEMENTAR.includes(categoria)) {
      throw new Error('Categoria de atividade complementar inválida.');
    }

    const horas = input.horas !== undefined ? input.horas : existente.horas;
    if (!Number.isFinite(horas) || horas <= 0) {
      throw new Error('Informe uma quantidade de horas maior que zero.');
    }

    const data = input.data !== undefined ? input.data.trim() || undefined : existente.data;
    const linkCertificado =
      input.linkCertificado !== undefined
        ? input.linkCertificado.trim() || undefined
        : existente.linkCertificado;
    const observacao =
      input.observacao !== undefined
        ? input.observacao.trim() || undefined
        : existente.observacao;

    const atualizada: AtividadeComplementar = {
      id: existente.id,
      titulo,
      categoria,
      horas,
      ...(data ? { data } : {}),
      ...(linkCertificado ? { linkCertificado } : {}),
      ...(observacao ? { observacao } : {}),
      criadoEm: existente.criadoEm,
    };

    await withDb(async (db) => {
      const tx = db.transaction([STORE_ATIVIDADES], 'readwrite');
      tx.objectStore(STORE_ATIVIDADES).put(atualizada);
      await transactionComplete(tx);
    });

    return atualizada;
  }

  async function excluirAtividadeComplementar(atividadeId: string): Promise<void> {
    await withDb(async (db) => {
      const tx = db.transaction([STORE_ATIVIDADES], 'readwrite');
      tx.objectStore(STORE_ATIVIDADES).delete(atividadeId);
      await transactionComplete(tx);
    });
  }

  async function definirSemestreAtivo(semestreId: string): Promise<Semestre[]> {
    const estadoAtual = await carregarEstado();
    const existe = estadoAtual.semestres.some((s) => s.id === semestreId);
    if (!existe) {
      throw new Error(`Semestre não encontrado: ${semestreId}`);
    }

    const atualizados = estadoAtual.semestres.map((s) => ({
      ...s,
      ativo: s.id === semestreId,
    }));

    await withDb(async (db) => {
      const tx = db.transaction([STORE_SEMESTRES], 'readwrite');
      const store = tx.objectStore(STORE_SEMESTRES);
      for (const s of atualizados) {
        store.put(s);
      }
      await transactionComplete(tx);
    });

    return atualizados;
  }

  async function salvarPreferencias(parcial: Partial<Preferencias>): Promise<Preferencias> {
    const estadoAtual = await carregarEstado();
    const novasPreferencias: Preferencias = {
      ...estadoAtual.preferencias,
      ...parcial,
    };

    await withDb(async (db) => {
      const tx = db.transaction([STORE_META], 'readwrite');
      tx.objectStore(STORE_META).put({ key: 'preferencias', value: novasPreferencias });
      await transactionComplete(tx);
    });

    return novasPreferencias;
  }

  async function exportarSnapshot(): Promise<SemestraBackup> {
    const data = await carregarEstado();
    return {
      schemaVersion: 2,
      exportedAt: new Date().toISOString(),
      data,
    };
  }

  async function importarSnapshot(payload: unknown): Promise<SemestraState> {
    const backup = validarBackupJson(payload);
    return gravarEstadoCompleto(backup.data);
  }

  async function importarMatrizCurricular(entrada: string | unknown): Promise<{
    state: SemestraState;
    materiasVinculadas: number;
    optativasPreservadas: number;
  }> {
    const estadoAtual = await carregarEstado();
    const agoraIso = new Date().toISOString();
    const analise = analisarJsonMatrizCurricular(entrada, estadoAtual.materias, agoraIso);

    if (!analise.valido || !analise.matriz) {
      throw new Error(analise.erros[0] ?? 'JSON da Matriz Curricular inválido.');
    }

    const aplicado = aplicarMatrizImportadaComRevinculacao(
      analise.matriz,
      estadoAtual.materias,
      agoraIso,
    );

    const cursoAtualizado: Curso | null =
      estadoAtual.curso && analise.cursoMetadados
        ? {
            ...estadoAtual.curso,
            ...(analise.cursoMetadados.cargaHorariaTotal !== undefined
              ? { cargaHorariaTotal: analise.cursoMetadados.cargaHorariaTotal }
              : {}),
            ...(analise.cursoMetadados.metaHorasComplementares !== undefined
              ? { metaHorasComplementares: analise.cursoMetadados.metaHorasComplementares }
              : {}),
          }
        : null;

    await withDb(async (db) => {
      const stores =
        aplicado.materias.length > 0 ? [STORE_META, STORE_MATERIAS] : [STORE_META];
      const tx = db.transaction(stores, 'readwrite');
      const metaStore = tx.objectStore(STORE_META);
      metaStore.put({ key: 'matrizCurricular', value: aplicado.matrizCurricular });
      if (cursoAtualizado) {
        metaStore.put({ key: 'curso', value: cursoAtualizado });
      }
      if (aplicado.materias.length > 0) {
        const materiasStore = tx.objectStore(STORE_MATERIAS);
        for (const materia of aplicado.materias) {
          materiasStore.put(materia);
        }
      }
      await transactionComplete(tx);
    });

    const state = await carregarEstado();
    return {
      state,
      materiasVinculadas: aplicado.materiasVinculadas,
      optativasPreservadas: aplicado.optativasPreservadas,
    };
  }

  async function exportarMatrizCurricular(): Promise<MatrizCurricularExportJson> {
    const estado = await carregarEstado();
    if (
      !estado.matrizCurricular ||
      (estado.matrizCurricular.periodos.length === 0 && estado.matrizCurricular.itens.length === 0)
    ) {
      throw new Error('Nenhuma Matriz Curricular cadastrada para exportar.');
    }
    return serializarMatrizParaExportacao(estado.matrizCurricular, estado.curso);
  }

  async function limparTodosOsDados(): Promise<SemestraState> {
    await withDb(async (db) => {
      const tx = db.transaction(
        [STORE_META, STORE_SEMESTRES, STORE_MATERIAS, STORE_ATIVIDADES],
        'readwrite',
      );
      tx.objectStore(STORE_META).clear();
      tx.objectStore(STORE_SEMESTRES).clear();
      tx.objectStore(STORE_MATERIAS).clear();
      tx.objectStore(STORE_ATIVIDADES).clear();
      await transactionComplete(tx);
    });

    return carregarEstado();
  }

  function normalizarEncontros(encontros: EncontroInput[], salaPadrao?: string): Encontro[] {
    return encontros.map((enc) => {
      const localNormalizado = enc.local?.trim() || salaPadrao?.trim() || undefined;
      return {
        id: enc.id || gerarId('enc'),
        diaSemana: enc.diaSemana,
        horarioInicio: enc.horarioInicio,
        duracaoHoras: enc.duracaoHoras,
        ...(localNormalizado ? { local: localNormalizado } : {}),
      };
    });
  }

  async function criarMateria(input: MateriaInput): Promise<Materia> {
    const salaPadrao = input.sala?.trim() || undefined;
    const professor = input.professor?.trim() || undefined;
    const linkRapido = input.linkRapido?.trim() || undefined;

    const nova: Materia = {
      id: gerarId('mat'),
      semestreId: input.semestreId,
      ...(input.itemMatrizId !== undefined ? { itemMatrizId: input.itemMatrizId } : {}),
      nome: input.nome.trim(),
      icone: input.icone,
      cargaHoraria: input.cargaHoraria,
      limiteFaltasPercentual: input.limiteFaltasPercentual,
      modoMedia: input.modoMedia,
      ...(professor ? { professor } : {}),
      ...(salaPadrao ? { sala: salaPadrao } : {}),
      ...(linkRapido ? { linkRapido } : {}),
      situacao: 'Em curso',
      encontros: normalizarEncontros(input.encontros, salaPadrao),
      avaliacoes: [],
      trabalhos: [],
      faltas: [],
      tarefas: [],
    };

    await withDb(async (db) => {
      const tx = db.transaction([STORE_MATERIAS], 'readwrite');
      tx.objectStore(STORE_MATERIAS).put(nova);
      await transactionComplete(tx);
    });

    return nova;
  }

  async function atualizarMateria(materiaId: string, input: MateriaUpdateInput): Promise<Materia> {
    const estadoAtual = await carregarEstado();
    const existente = estadoAtual.materias.find((m) => m.id === materiaId);
    if (!existente) {
      throw new Error(`Matéria não encontrada: ${materiaId}`);
    }

    const salaFinal =
      input.sala !== undefined ? input.sala.trim() || undefined : existente.sala;
    const professorFinal =
      input.professor !== undefined ? input.professor.trim() || undefined : existente.professor;
    const linkRapidoFinal =
      input.linkRapido !== undefined ? input.linkRapido.trim() || undefined : existente.linkRapido;

    const atualizadaBase: Materia = {
      ...existente,
      ...(input.itemMatrizId !== undefined ? { itemMatrizId: input.itemMatrizId } : {}),
      nome: input.nome !== undefined ? input.nome.trim() : existente.nome,
      icone: input.icone ?? existente.icone,
      cargaHoraria: input.cargaHoraria ?? existente.cargaHoraria,
      limiteFaltasPercentual: input.limiteFaltasPercentual ?? existente.limiteFaltasPercentual,
      modoMedia: input.modoMedia ?? existente.modoMedia,
      professor: professorFinal,
      sala: salaFinal,
      linkRapido: linkRapidoFinal,
      encontros:
        input.encontros !== undefined
          ? normalizarEncontros(input.encontros, salaFinal)
          : existente.encontros,
    };

    const regras = estadoAtual.curso?.regrasAprovacao ?? REGRAS_APROVACAO_PADRAO;
    const atualizada: Materia = {
      ...atualizadaBase,
      situacao: recalcularSituacaoMateria(atualizadaBase, regras),
    };

    await withDb(async (db) => {
      const tx = db.transaction([STORE_MATERIAS], 'readwrite');
      tx.objectStore(STORE_MATERIAS).put(atualizada);
      await transactionComplete(tx);
    });

    return atualizada;
  }

  async function excluirMateria(materiaId: string): Promise<void> {
    await withDb(async (db) => {
      const tx = db.transaction([STORE_MATERIAS], 'readwrite');
      tx.objectStore(STORE_MATERIAS).delete(materiaId);
      await transactionComplete(tx);
    });
  }

  async function salvarMateriaAtualizada(materia: Materia): Promise<Materia> {
    await withDb(async (db) => {
      const tx = db.transaction([STORE_MATERIAS], 'readwrite');
      tx.objectStore(STORE_MATERIAS).put(materia);
      await transactionComplete(tx);
    });
    return materia;
  }

  async function obterMateriaOuFalhar(materiaId: string): Promise<Materia> {
    const estadoAtual = await carregarEstado();
    const existente = estadoAtual.materias.find((m) => m.id === materiaId);
    if (!existente) {
      throw new Error(`Matéria não encontrada: ${materiaId}`);
    }
    return existente;
  }

  async function adicionarTarefa(materiaId: string, input: TarefaInput): Promise<Tarefa> {
    const materia = await obterMateriaOuFalhar(materiaId);
    const titulo = input.titulo.trim();
    if (!titulo) {
      throw new Error('Título da tarefa é obrigatório.');
    }
    const data = input.data?.trim() || undefined;
    const novaTarefa: Tarefa = {
      id: gerarId('tar'),
      titulo,
      ...(data ? { data } : {}),
      concluida: false,
    };

    await salvarMateriaAtualizada({
      ...materia,
      tarefas: [...materia.tarefas, novaTarefa],
    });

    return novaTarefa;
  }

  async function alternarTarefa(materiaId: string, tarefaId: string): Promise<Tarefa> {
    const materia = await obterMateriaOuFalhar(materiaId);
    let tarefaAtualizada: Tarefa | null = null;
    const tarefas = materia.tarefas.map((t) => {
      if (t.id !== tarefaId) return t;
      tarefaAtualizada = { ...t, concluida: !t.concluida };
      return tarefaAtualizada;
    });

    if (!tarefaAtualizada) {
      throw new Error(`Tarefa não encontrada: ${tarefaId}`);
    }

    await salvarMateriaAtualizada({
      ...materia,
      tarefas,
    });

    return tarefaAtualizada;
  }

  async function excluirTarefa(materiaId: string, tarefaId: string): Promise<void> {
    const materia = await obterMateriaOuFalhar(materiaId);
    await salvarMateriaAtualizada({
      ...materia,
      tarefas: materia.tarefas.filter((t) => t.id !== tarefaId),
    });
  }

  async function atualizarMateriaComNotas(
    materiaId: string,
    mutator: (materia: Materia) => Materia,
  ): Promise<Materia> {
    const estadoAtual = await carregarEstado();
    const existente = estadoAtual.materias.find((m) => m.id === materiaId);
    if (!existente) {
      throw new Error(`Matéria não encontrada: ${materiaId}`);
    }

    const regras = estadoAtual.curso?.regrasAprovacao ?? REGRAS_APROVACAO_PADRAO;
    const modificada = mutator(existente);
    const atualizada: Materia = {
      ...modificada,
      situacao: recalcularSituacaoMateria(modificada, regras),
    };

    return salvarMateriaAtualizada(atualizada);
  }

  async function salvarAvaliacao(
    materiaId: string,
    input: AvaliacaoInput,
    avaliacaoId?: string,
  ): Promise<Materia> {
    return atualizarMateriaComNotas(materiaId, (materia) => {
      const dataLimpa = input.data?.trim() || undefined;
      const notaMax = input.notaMax ?? 10;

      if (avaliacaoId) {
        const existe = materia.avaliacoes.some((a) => a.id === avaliacaoId);
        if (!existe) {
          throw new Error(`Avaliação não encontrada: ${avaliacaoId}`);
        }
        return {
          ...materia,
          avaliacoes: materia.avaliacoes.map((a) =>
            a.id === avaliacaoId
              ? {
                  ...a,
                  titulo: input.titulo.trim(),
                  data: dataLimpa,
                  peso: input.peso,
                  notaMax,
                  nota: input.nota ?? null,
                }
              : a,
          ),
        };
      }

      const nova: Avaliacao = {
        id: gerarId('av'),
        titulo: input.titulo.trim(),
        ...(dataLimpa ? { data: dataLimpa } : {}),
        ...(input.peso !== undefined ? { peso: input.peso } : {}),
        notaMax,
        nota: input.nota ?? null,
      };

      return {
        ...materia,
        avaliacoes: [...materia.avaliacoes, nova],
      };
    });
  }

  async function excluirAvaliacao(materiaId: string, avaliacaoId: string): Promise<Materia> {
    return atualizarMateriaComNotas(materiaId, (materia) => {
      const avaliacoes = materia.avaliacoes.filter((a) => a.id !== avaliacaoId);
      const trabalhos = materia.trabalhos.map((t) =>
        t.avaliacaoVinculadaId === avaliacaoId ? { ...t, avaliacaoVinculadaId: null } : t,
      );
      const vr = materia.vr?.avaliacaoSubstituidaId === avaliacaoId ? null : materia.vr;

      return {
        ...materia,
        avaliacoes,
        trabalhos,
        vr,
      };
    });
  }

  async function salvarTrabalho(
    materiaId: string,
    input: TrabalhoInput,
    trabalhoId?: string,
  ): Promise<Materia> {
    return atualizarMateriaComNotas(materiaId, (materia) => {
      const dataLimpa = input.data?.trim() || undefined;
      const notaMax = input.notaMax ?? 10;
      const avaliacaoVinculadaId = input.avaliacaoVinculadaId?.trim() || null;

      if (trabalhoId) {
        const existe = materia.trabalhos.some((t) => t.id === trabalhoId);
        if (!existe) {
          throw new Error(`Trabalho não encontrado: ${trabalhoId}`);
        }
        return {
          ...materia,
          trabalhos: materia.trabalhos.map((t) =>
            t.id === trabalhoId
              ? {
                  ...t,
                  titulo: input.titulo.trim(),
                  data: dataLimpa,
                  avaliacaoVinculadaId,
                  peso: avaliacaoVinculadaId ? undefined : input.peso,
                  notaMax,
                  nota: input.nota ?? null,
                }
              : t,
          ),
        };
      }

      const novo: Trabalho = {
        id: gerarId('trab'),
        titulo: input.titulo.trim(),
        ...(dataLimpa ? { data: dataLimpa } : {}),
        avaliacaoVinculadaId,
        ...(!avaliacaoVinculadaId && input.peso !== undefined ? { peso: input.peso } : {}),
        notaMax,
        nota: input.nota ?? null,
      };

      return {
        ...materia,
        trabalhos: [...materia.trabalhos, novo],
      };
    });
  }

  async function excluirTrabalho(materiaId: string, trabalhoId: string): Promise<Materia> {
    return atualizarMateriaComNotas(materiaId, (materia) => ({
      ...materia,
      trabalhos: materia.trabalhos.filter((t) => t.id !== trabalhoId),
    }));
  }

  async function definirVR(materiaId: string, vr: RegistroVR | null): Promise<Materia> {
    return atualizarMateriaComNotas(materiaId, (materia) => {
      if (!vr) {
        return {
          ...materia,
          vr: null,
          avaliacoes: materia.avaliacoes.map((a) => ({ ...a, faltou: false })),
        };
      }

      const alvoExiste = materia.avaliacoes.some((a) => a.id === vr.avaliacaoSubstituidaId);
      if (!alvoExiste) {
        throw new Error(`Avaliação para VR não encontrada: ${vr.avaliacaoSubstituidaId}`);
      }

      return {
        ...materia,
        vr: {
          avaliacaoSubstituidaId: vr.avaliacaoSubstituidaId,
          nota: vr.nota ?? null,
          ...(vr.data ? { data: vr.data } : {}),
        },
        avaliacoes: materia.avaliacoes.map((a) => ({
          ...a,
          faltou: a.id === vr.avaliacaoSubstituidaId,
        })),
      };
    });
  }

  async function definirVS(materiaId: string, vs: RegistroVS | null): Promise<Materia> {
    return atualizarMateriaComNotas(materiaId, (materia) => ({
      ...materia,
      vs: vs
        ? {
            nota: vs.nota ?? null,
            ...(vs.data ? { data: vs.data } : {}),
          }
        : null,
    }));
  }
  function criarRegistroFalta(input: FaltaInput): Falta {
    if (!Number.isFinite(input.horas) || input.horas <= 0) {
      throw new Error('A quantidade de horas da falta deve ser maior que zero.');
    }
    const observacao = input.observacao?.trim() || undefined;
    return {
      id: gerarId('falta'),
      data: input.data,
      horas: input.horas,
      ...(input.encontroId ? { encontroId: input.encontroId } : {}),
      ...(observacao ? { observacao } : {}),
    };
  }

  async function registrarFalta(
    materiaId: string,
    input: FaltaInput,
  ): Promise<{ materia: Materia; falta: Falta }> {
    const estadoAtual = await carregarEstado();
    const existente = estadoAtual.materias.find((m) => m.id === materiaId);
    if (!existente) {
      throw new Error(`Matéria não encontrada: ${materiaId}`);
    }
    const regras = estadoAtual.curso?.regrasAprovacao ?? REGRAS_APROVACAO_PADRAO;

    const falta = criarRegistroFalta(input);
    const atualizadaBase: Materia = {
      ...existente,
      faltas: [...existente.faltas, falta],
    };
    const materia: Materia = {
      ...atualizadaBase,
      situacao: recalcularSituacaoMateria(atualizadaBase, regras),
    };

    await salvarMateriaAtualizada(materia);

    return { materia, falta };
  }

  async function atualizarFalta(
    materiaId: string,
    faltaId: string,
    input: FaltaUpdateInput,
  ): Promise<Materia> {
    const estadoAtual = await carregarEstado();
    const existente = estadoAtual.materias.find((m) => m.id === materiaId);
    if (!existente) {
      throw new Error(`Matéria não encontrada: ${materiaId}`);
    }
    const regras = estadoAtual.curso?.regrasAprovacao ?? REGRAS_APROVACAO_PADRAO;

    const existeFalta = existente.faltas.some((f) => f.id === faltaId);
    if (!existeFalta) {
      throw new Error(`Falta não encontrada: ${faltaId}`);
    }

    if (input.horas !== undefined && (!Number.isFinite(input.horas) || input.horas <= 0)) {
      throw new Error('A quantidade de horas da falta deve ser maior que zero.');
    }

    const faltasAtualizadas = existente.faltas.map((falta) => {
      if (falta.id !== faltaId) return falta;
      const observacaoFinal =
        input.observacao !== undefined ? input.observacao.trim() || undefined : falta.observacao;
      const encontroIdFinal =
        input.encontroId === null
          ? undefined
          : input.encontroId !== undefined
            ? input.encontroId
            : falta.encontroId;

      return {
        id: falta.id,
        data: input.data ?? falta.data,
        horas: input.horas ?? falta.horas,
        ...(encontroIdFinal ? { encontroId: encontroIdFinal } : {}),
        ...(observacaoFinal ? { observacao: observacaoFinal } : {}),
      };
    });

    const atualizadaBase: Materia = {
      ...existente,
      faltas: faltasAtualizadas,
    };
    const materia: Materia = {
      ...atualizadaBase,
      situacao: recalcularSituacaoMateria(atualizadaBase, regras),
    };

    await salvarMateriaAtualizada(materia);

    return materia;
  }

  async function removerFalta(materiaId: string, faltaId: string): Promise<Materia> {
    const estadoAtual = await carregarEstado();
    const existente = estadoAtual.materias.find((m) => m.id === materiaId);
    if (!existente) {
      throw new Error(`Matéria não encontrada: ${materiaId}`);
    }
    const regras = estadoAtual.curso?.regrasAprovacao ?? REGRAS_APROVACAO_PADRAO;

    const atualizadaBase: Materia = {
      ...existente,
      faltas: existente.faltas.filter((f) => f.id !== faltaId),
    };
    const materia: Materia = {
      ...atualizadaBase,
      situacao: recalcularSituacaoMateria(atualizadaBase, regras),
    };

    await salvarMateriaAtualizada(materia);

    return materia;
  }

  async function registrarFaltasEmLote(
    itens: RegistroFaltaEmLoteItem[],
  ): Promise<ResultadoFaltaEmLote[]> {
    if (itens.length === 0) return [];

    const estadoAtual = await carregarEstado();
    const regras = estadoAtual.curso?.regrasAprovacao ?? REGRAS_APROVACAO_PADRAO;
    const materiasPorId = new Map<string, Materia>(
      estadoAtual.materias.map((m) => [m.id, m]),
    );
    const modificadas = new Set<string>();
    const resultados: ResultadoFaltaEmLote[] = [];

    for (const item of itens) {
      const materia = materiasPorId.get(item.materiaId);
      if (!materia) {
        throw new Error(`Matéria não encontrada: ${item.materiaId}`);
      }
      const falta = criarRegistroFalta(item.falta);
      const base: Materia = {
        ...materia,
        faltas: [...materia.faltas, falta],
      };
      materiasPorId.set(item.materiaId, {
        ...base,
        situacao: recalcularSituacaoMateria(base, regras),
      });
      modificadas.add(item.materiaId);
      resultados.push({ materiaId: item.materiaId, falta });
    }

    await withDb(async (db) => {
      const tx = db.transaction([STORE_MATERIAS], 'readwrite');
      const store = tx.objectStore(STORE_MATERIAS);
      for (const materiaId of modificadas) {
        const atualizada = materiasPorId.get(materiaId);
        if (atualizada) {
          store.put(atualizada);
        }
      }
      await transactionComplete(tx);
    });

    return resultados;
  }

  async function removerFaltasEmLote(
    itens: { materiaId: string; faltaId: string }[],
  ): Promise<void> {
    if (itens.length === 0) return;

    const estadoAtual = await carregarEstado();
    const regras = estadoAtual.curso?.regrasAprovacao ?? REGRAS_APROVACAO_PADRAO;
    const materiasPorId = new Map<string, Materia>(
      estadoAtual.materias.map((m) => [m.id, m]),
    );
    const modificadas = new Set<string>();

    for (const item of itens) {
      const materia = materiasPorId.get(item.materiaId);
      if (!materia) continue;
      const base: Materia = {
        ...materia,
        faltas: materia.faltas.filter((f) => f.id !== item.faltaId),
      };
      materiasPorId.set(item.materiaId, {
        ...base,
        situacao: recalcularSituacaoMateria(base, regras),
      });
      modificadas.add(item.materiaId);
    }

    await withDb(async (db) => {
      const tx = db.transaction([STORE_MATERIAS], 'readwrite');
      const store = tx.objectStore(STORE_MATERIAS);
      for (const materiaId of modificadas) {
        const atualizada = materiasPorId.get(materiaId);
        if (atualizada) {
          store.put(atualizada);
        }
      }
      await transactionComplete(tx);
    });
  }
  async function lancarHistoricoRapido(input: HistoricoRapidoInput): Promise<{
    semestre: Semestre;
    materia: Materia;
    semestreCriado: boolean;
  }> {
    const nomeMateria = input.nome.trim();
    const nomeSemestre = input.semestreNome.trim();
    if (!nomeMateria) {
      throw new Error('Nome da matéria é obrigatório.');
    }
    if (!nomeSemestre) {
      throw new Error('Nome do semestre é obrigatório.');
    }
    if (!Number.isFinite(input.cargaHoraria) || input.cargaHoraria <= 0) {
      throw new Error('Carga horária deve ser maior que zero.');
    }

    const estadoAtual = await carregarEstado();
    const limitePadrao = estadoAtual.curso?.limiteFaltasPercentual ?? 25;

    let semestre = estadoAtual.semestres.find(
      (s) => s.nome.trim().toLowerCase() === nomeSemestre.toLowerCase(),
    );
    let semestreCriado = false;

    if (!semestre) {
      const datas = inferirDatasPorNomeSemestre(nomeSemestre);
      semestre = {
        id: gerarId('sem'),
        nome: nomeSemestre,
        dataInicio: datas.dataInicio,
        dataFim: datas.dataFim,
        ativo: false,
        arquivado: true,
        criadoEm: new Date().toISOString(),
      };
      semestreCriado = true;
    }

    const notaNormalizada =
      situacaoAceitaNotaFinal(input.situacao) &&
      input.notaFinal !== null &&
      input.notaFinal !== undefined &&
      Number.isFinite(input.notaFinal)
        ? Math.min(10, Math.max(0, input.notaFinal))
        : null;

    const materia: Materia = {
      id: gerarId('mat'),
      semestreId: semestre.id,
      nome: nomeMateria,
      icone: input.icone ?? 'menu_book',
      cargaHoraria: input.cargaHoraria,
      limiteFaltasPercentual: limitePadrao,
      modoMedia: 'simples',
      situacao: input.situacao,
      notaFinal: notaNormalizada,
      encontros: [],
      avaliacoes: [],
      trabalhos: [],
      faltas: [],
      tarefas: [],
    };

    await withDb(async (db) => {
      const tx = db.transaction([STORE_SEMESTRES, STORE_MATERIAS], 'readwrite');
      if (semestreCriado) {
        tx.objectStore(STORE_SEMESTRES).put(semestre);
      }
      tx.objectStore(STORE_MATERIAS).put(materia);
      await transactionComplete(tx);
    });

    return { semestre, materia, semestreCriado };
  }

  async function atualizarRegistroHistorico(
    materiaId: string,
    input: AtualizarRegistroHistoricoInput,
  ): Promise<Materia> {
    const existente = await obterMateriaOuFalhar(materiaId);

    const situacaoFinal = input.situacao ?? existente.situacao;
    const notaBruta =
      input.notaFinal !== undefined ? input.notaFinal : (existente.notaFinal ?? null);
    const notaFinal =
      situacaoAceitaNotaFinal(situacaoFinal) &&
      notaBruta !== null &&
      Number.isFinite(notaBruta)
        ? Math.min(10, Math.max(0, notaBruta))
        : null;

    const atualizada: Materia = {
      ...existente,
      nome: input.nome !== undefined ? input.nome.trim() || existente.nome : existente.nome,
      cargaHoraria:
        input.cargaHoraria !== undefined && input.cargaHoraria > 0
          ? input.cargaHoraria
          : existente.cargaHoraria,
      situacao: situacaoFinal,
      notaFinal,
    };

    return salvarMateriaAtualizada(atualizada);
  }

  async function fecharSemestre(input: FecharSemestreInput): Promise<{
    semestreArquivado: Semestre;
    novoSemestre: Semestre;
    materiasAtualizadas: Materia[];
  }> {
    const nomeProximo = input.proximoSemestre.nome.trim();
    if (!nomeProximo) {
      throw new Error('Nome do próximo semestre é obrigatório.');
    }

    const estadoAtual = await carregarEstado();
    const semestreAtual = estadoAtual.semestres.find((s) => s.id === input.semestreId);
    if (!semestreAtual) {
      throw new Error(`Semestre não encontrado: ${input.semestreId}`);
    }

    const semestreArquivado: Semestre = {
      ...semestreAtual,
      ativo: false,
      arquivado: true,
    };

    const novoSemestre: Semestre = {
      id: gerarId('sem'),
      nome: nomeProximo,
      dataInicio: input.proximoSemestre.dataInicio,
      dataFim: input.proximoSemestre.dataFim,
      ativo: true,
      arquivado: false,
      criadoEm: new Date().toISOString(),
    };

    const confirmacoesPorId = new Map(input.materias.map((m) => [m.materiaId, m]));
    const materiasAtualizadas: Materia[] = [];

    for (const materia of estadoAtual.materias) {
      if (materia.semestreId !== input.semestreId) continue;
      const conf = confirmacoesPorId.get(materia.id);
      if (!conf) continue;

      const notaFinal =
        situacaoAceitaNotaFinal(conf.situacao) &&
        conf.notaFinal !== null &&
        Number.isFinite(conf.notaFinal)
          ? Math.min(10, Math.max(0, conf.notaFinal))
          : null;

      materiasAtualizadas.push({
        ...materia,
        situacao: conf.situacao,
        notaFinal,
      });
    }

    const { novasMaterias, matrizAtualizada } = prepararMatriculasPlanejadas(
      estadoAtual,
      novoSemestre.id,
      input.itensMatrizPlanejadosIds,
    );

    await withDb(async (db) => {
      const stores = matrizAtualizada
        ? [STORE_SEMESTRES, STORE_MATERIAS, STORE_META]
        : [STORE_SEMESTRES, STORE_MATERIAS];
      const tx = db.transaction(stores, 'readwrite');
      const semestresStore = tx.objectStore(STORE_SEMESTRES);
      const materiasStore = tx.objectStore(STORE_MATERIAS);

      for (const s of estadoAtual.semestres) {
        if (s.id === semestreArquivado.id) {
          semestresStore.put(semestreArquivado);
        } else if (s.ativo) {
          semestresStore.put({ ...s, ativo: false });
        }
      }
      semestresStore.put(novoSemestre);

      for (const materia of materiasAtualizadas) {
        materiasStore.put(materia);
      }

      for (const novaMateria of novasMaterias) {
        materiasStore.put(novaMateria);
      }

      if (matrizAtualizada) {
        tx.objectStore(STORE_META).put({ key: 'matrizCurricular', value: matrizAtualizada });
      }

      await transactionComplete(tx);
    });

    return {
      semestreArquivado,
      novoSemestre,
      materiasAtualizadas,
    };
  }

  async function salvarMatrizCurricular(matriz: MatrizCurricular): Promise<MatrizCurricular> {
    await withDb(async (db) => {
      const tx = db.transaction([STORE_META], 'readwrite');
      tx.objectStore(STORE_META).put({ key: 'matrizCurricular', value: matriz });
      await transactionComplete(tx);
    });
    return matriz;
  }

  async function criarPeriodoMatriz(input?: PeriodoMatrizInput): Promise<MatrizCurricular> {
    const estadoAtual = await carregarEstado();
    const atualizada = adicionarPeriodoNaMatriz(estadoAtual.matrizCurricular, input);
    return salvarMatrizCurricular(atualizada);
  }

  async function atualizarPeriodoMatriz(
    numeroAtual: number,
    input: PeriodoMatrizInput,
  ): Promise<MatrizCurricular> {
    const estadoAtual = await carregarEstado();
    if (!estadoAtual.matrizCurricular) {
      throw new Error('Matriz curricular não encontrada.');
    }
    const atualizada = atualizarPeriodoNaMatriz(estadoAtual.matrizCurricular, numeroAtual, input);
    return salvarMatrizCurricular(atualizada);
  }

  async function excluirPeriodoMatriz(numero: number): Promise<MatrizCurricular> {
    const estadoAtual = await carregarEstado();
    if (!estadoAtual.matrizCurricular) {
      throw new Error('Matriz curricular não encontrada.');
    }
    const { matriz, itensRemovidosIds } = excluirPeriodoNaMatriz(
      estadoAtual.matrizCurricular,
      numero,
    );
    const removidosSet = new Set(itensRemovidosIds);
    const materiasDesvinculadas = estadoAtual.materias
      .filter((m) => m.itemMatrizId && removidosSet.has(m.itemMatrizId))
      .map((m) => ({ ...m, itemMatrizId: null }));

    await withDb(async (db) => {
      const tx = db.transaction([STORE_META, STORE_MATERIAS], 'readwrite');
      tx.objectStore(STORE_META).put({ key: 'matrizCurricular', value: matriz });
      const materiasStore = tx.objectStore(STORE_MATERIAS);
      for (const materia of materiasDesvinculadas) {
        materiasStore.put(materia);
      }
      await transactionComplete(tx);
    });

    return matriz;
  }

  async function criarItemMatriz(
    input: ItemMatrizInput,
  ): Promise<{ matriz: MatrizCurricular; item: ItemMatriz }> {
    const nome = input.nome.trim();
    if (!nome) {
      throw new Error('Nome da matéria é obrigatório.');
    }
    if (!Number.isFinite(input.cargaHoraria) || input.cargaHoraria <= 0) {
      throw new Error('Carga horária deve ser maior que zero.');
    }

    const estadoAtual = await carregarEstado();
    const agora = new Date().toISOString();
    let base: MatrizCurricular = estadoAtual.matrizCurricular ?? {
      origem: 'manual',
      periodos: [],
      itens: [],
      atualizadaEm: agora,
    };

    const optativa = Boolean(input.optativa);
    let periodoFinal: number | null = null;
    if (!optativa) {
      if (input.periodo === null || !Number.isInteger(input.periodo) || input.periodo <= 0) {
        throw new Error('Selecione um período válido ou marque a matéria como optativa.');
      }
      periodoFinal = input.periodo;
      if (!base.periodos.some((p) => p.numero === periodoFinal)) {
        base = adicionarPeriodoNaMatriz(base, { numero: periodoFinal }, agora);
      }
    }

    const idsExistentes = new Set(base.itens.map((i) => i.id));
    const preRequisitos = Array.from(
      new Set((input.preRequisitos ?? []).filter((id) => idsExistentes.has(id))),
    );

    const item: ItemMatriz = {
      id: gerarId('item'),
      nome,
      cargaHoraria: input.cargaHoraria,
      periodo: periodoFinal,
      optativa,
      preRequisitos,
      planejada: false,
    };

    const matriz: MatrizCurricular = {
      ...base,
      itens: [...base.itens, item],
      atualizadaEm: agora,
    };

    await salvarMatrizCurricular(matriz);
    return { matriz, item };
  }

  async function atualizarItemMatriz(
    itemId: string,
    input: ItemMatrizUpdateInput,
  ): Promise<{ matriz: MatrizCurricular; item: ItemMatriz }> {
    const estadoAtual = await carregarEstado();
    const matrizAtual = estadoAtual.matrizCurricular;
    if (!matrizAtual) {
      throw new Error('Matriz curricular não encontrada.');
    }

    const existente = matrizAtual.itens.find((i) => i.id === itemId);
    if (!existente) {
      throw new Error(`Item da matriz não encontrado: ${itemId}`);
    }

    const nome = input.nome !== undefined ? input.nome.trim() : existente.nome;
    if (!nome) {
      throw new Error('Nome da matéria é obrigatório.');
    }

    const cargaHoraria =
      input.cargaHoraria !== undefined ? input.cargaHoraria : existente.cargaHoraria;
    if (!Number.isFinite(cargaHoraria) || cargaHoraria <= 0) {
      throw new Error('Carga horária deve ser maior que zero.');
    }

    const optativa = input.optativa !== undefined ? Boolean(input.optativa) : existente.optativa;
    const periodoFinal: number | null = optativa
      ? null
      : input.periodo !== undefined
        ? input.periodo
        : existente.periodo;

    const agora = new Date().toISOString();
    let periodosAtualizados = matrizAtual.periodos;
    if (!optativa) {
      if (periodoFinal === null || !Number.isInteger(periodoFinal) || periodoFinal <= 0) {
        throw new Error('Selecione um período válido ou marque a matéria como optativa.');
      }
      if (!periodosAtualizados.some((p) => p.numero === periodoFinal)) {
        periodosAtualizados = adicionarPeriodoNaMatriz(
          matrizAtual,
          { numero: periodoFinal },
          agora,
        ).periodos;
      }
    }

    let preRequisitos = existente.preRequisitos;
    if (input.preRequisitos !== undefined) {
      const idsExistentes = new Set(matrizAtual.itens.map((i) => i.id));
      const candidatos = Array.from(
        new Set(input.preRequisitos.filter((id) => idsExistentes.has(id))),
      );
      const validacao = validarPreRequisitosSemCiclo(matrizAtual.itens, itemId, candidatos);
      if (!validacao.valido) {
        throw new Error(validacao.mensagem ?? 'Dependência circular detectada nos pré-requisitos.');
      }
      preRequisitos = candidatos;
    }

    const itemAtualizado: ItemMatriz = {
      ...existente,
      nome,
      cargaHoraria,
      optativa,
      periodo: periodoFinal,
      preRequisitos,
    };

    const matriz: MatrizCurricular = {
      ...matrizAtual,
      periodos: periodosAtualizados,
      itens: matrizAtual.itens.map((i) => (i.id === itemId ? itemAtualizado : i)),
      atualizadaEm: agora,
    };

    await salvarMatrizCurricular(matriz);
    return { matriz, item: itemAtualizado };
  }

  async function excluirItemMatriz(itemId: string): Promise<MatrizCurricular> {
    const estadoAtual = await carregarEstado();
    if (!estadoAtual.matrizCurricular) {
      throw new Error('Matriz curricular não encontrada.');
    }

    const matriz = removerItemDaMatriz(estadoAtual.matrizCurricular, itemId);
    const materiasDesvinculadas = estadoAtual.materias
      .filter((m) => m.itemMatrizId === itemId)
      .map((m) => ({ ...m, itemMatrizId: null }));

    await withDb(async (db) => {
      const tx = db.transaction([STORE_META, STORE_MATERIAS], 'readwrite');
      tx.objectStore(STORE_META).put({ key: 'matrizCurricular', value: matriz });
      const materiasStore = tx.objectStore(STORE_MATERIAS);
      for (const materia of materiasDesvinculadas) {
        materiasStore.put(materia);
      }
      await transactionComplete(tx);
    });

    return matriz;
  }

  async function marcarItemMatrizConcluido(
    itemId: string,
    input: MarcarItemMatrizConcluidoInput,
  ): Promise<{ semestre: Semestre; materia: Materia; matriz: MatrizCurricular }> {
    const estadoAtual = await carregarEstado();
    const matrizAtual = estadoAtual.matrizCurricular;
    if (!matrizAtual) {
      throw new Error('Matriz curricular não encontrada.');
    }
    const item = matrizAtual.itens.find((i) => i.id === itemId);
    if (!item) {
      throw new Error(`Item da matriz não encontrado: ${itemId}`);
    }

    const nomeSemestreAlvo = input.semestreNome?.trim() || 'Histórico anterior';
    let semestre = estadoAtual.semestres.find(
      (s) => s.nome.trim().toLowerCase() === nomeSemestreAlvo.toLowerCase(),
    );
    let semestreCriado = false;

    if (!semestre) {
      const datas = inferirDatasPorNomeSemestre(nomeSemestreAlvo);
      semestre = {
        id: gerarId('sem'),
        nome: nomeSemestreAlvo,
        dataInicio: datas.dataInicio,
        dataFim: datas.dataFim,
        ativo: false,
        arquivado: true,
        criadoEm: new Date().toISOString(),
      };
      semestreCriado = true;
    }

    const situacao: SituacaoMateria = input.modo === 'dispensado' ? 'Dispensado' : 'Aprovado';
    const notaFinal =
      input.modo === 'cursada' &&
      input.notaFinal !== null &&
      input.notaFinal !== undefined &&
      Number.isFinite(input.notaFinal)
        ? Math.min(10, Math.max(0, input.notaFinal))
        : null;

    const limitePadrao = estadoAtual.curso?.limiteFaltasPercentual ?? 25;
    const materia: Materia = {
      id: gerarId('mat'),
      semestreId: semestre.id,
      itemMatrizId: item.id,
      nome: item.nome,
      icone: 'menu_book',
      cargaHoraria: item.cargaHoraria,
      limiteFaltasPercentual: limitePadrao,
      modoMedia: 'simples',
      situacao,
      notaFinal,
      encontros: [],
      avaliacoes: [],
      trabalhos: [],
      faltas: [],
      tarefas: [],
    };

    const agora = new Date().toISOString();
    const matrizAtualizada: MatrizCurricular = {
      ...matrizAtual,
      itens: matrizAtual.itens.map((i) =>
        i.id === item.id
          ? {
              ...i,
              planejada: false,
              semestrePlanejado: undefined,
            }
          : i,
      ),
      atualizadaEm: agora,
    };

    await withDb(async (db) => {
      const tx = db.transaction([STORE_META, STORE_SEMESTRES, STORE_MATERIAS], 'readwrite');
      tx.objectStore(STORE_META).put({ key: 'matrizCurricular', value: matrizAtualizada });
      if (semestreCriado) {
        tx.objectStore(STORE_SEMESTRES).put(semestre);
      }
      tx.objectStore(STORE_MATERIAS).put(materia);
      await transactionComplete(tx);
    });

    return { semestre, materia, matriz: matrizAtualizada };
  }

  return {
    carregarEstado,
    salvarOnboarding,
    pularOnboarding,
    carregarDadosDemonstracao,
    criarSemestre,
    atualizarSemestre,
    definirSemestreAtivo,
    atualizarCurso,
    atualizarMetaHorasComplementares,
    criarAtividadeComplementar,
    atualizarAtividadeComplementar,
    excluirAtividadeComplementar,
    criarMateria,
    atualizarMateria,
    excluirMateria,
    salvarAvaliacao,
    excluirAvaliacao,
    salvarTrabalho,
    excluirTrabalho,
    definirVR,
    definirVS,
    registrarFalta,
    atualizarFalta,
    removerFalta,
    registrarFaltasEmLote,
    removerFaltasEmLote,
    adicionarTarefa,
    alternarTarefa,
    excluirTarefa,
    lancarHistoricoRapido,
    atualizarRegistroHistorico,
    fecharSemestre,
    atualizarPlanejamentoItemMatriz,
    criarPeriodoMatriz,
    atualizarPeriodoMatriz,
    excluirPeriodoMatriz,
    criarItemMatriz,
    atualizarItemMatriz,
    excluirItemMatriz,
    marcarItemMatrizConcluido,
    salvarPreferencias,
    exportarSnapshot,
    importarSnapshot,
    importarMatrizCurricular,
    exportarMatrizCurricular,
    limparTodosOsDados,
  };
}
