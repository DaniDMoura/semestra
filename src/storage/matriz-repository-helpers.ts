import {
  AtividadeComplementar,
  AtividadeComplementarInput,
  AtividadeComplementarUpdateInput,
  CATEGORIAS_ATIVIDADE_COMPLEMENTAR,
  Curso,
  ItemMatriz,
  ItemMatrizInput,
  ItemMatrizUpdateInput,
  MarcarItemMatrizConcluidoInput,
  Materia,
  MatrizCurricular,
  PeriodoMatrizInput,
  PlanejamentoItemMatrizInput,
  REGRAS_APROVACAO_PADRAO,
  SemestraState,
  Semestre,
  SituacaoMateria,
} from '@/domain/types';
import { inferirDatasPorNomeSemestre } from '@/domain/historico';
import {
  adicionarPeriodoNaMatriz,
  atualizarPeriodoNaMatriz,
  excluirPeriodoNaMatriz,
  removerItemDaMatriz,
  validarPreRequisitosSemCiclo,
} from '@/domain/matriz';
import {
  analisarJsonMatrizCurricular,
  aplicarMatrizImportadaComRevinculacao,
  MatrizCurricularExportJson,
  serializarMatrizParaExportacao,
} from '@/domain/matriz-io';
import {
  requestToPromise,
  STORE_ATIVIDADES,
  STORE_MATERIAS,
  STORE_META,
  STORE_SEMESTRES,
  transactionComplete,
} from './indexeddb-adapter';

export interface MatrizRepositoryContext {
  withDb: <T>(fn: (db: IDBDatabase) => Promise<T>) => Promise<T>;
  carregarEstado: () => Promise<SemestraState>;
  gerarId: (prefixo: string) => string;
}

export function createMatrizAndAtividadesHelpers(ctx: MatrizRepositoryContext) {
  const { withDb, carregarEstado, gerarId } = ctx;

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

    const metadados = analise.cursoMetadados;
    const cursoAtualizado: Curso | null = !estadoAtual.curso
      ? {
          faculdade: '',
          nome: metadados?.nome ?? 'Meu Curso',
          cargaHorariaTotal: metadados?.cargaHorariaTotal ?? 3200,
          metaHorasComplementares: metadados?.metaHorasComplementares ?? 0,
          limiteFaltasPercentual: 25,
          regrasAprovacao: { ...REGRAS_APROVACAO_PADRAO },
        }
      : metadados
        ? {
            ...estadoAtual.curso,
            ...(metadados.nome !== undefined ? { nome: metadados.nome } : {}),
            ...(metadados.cargaHorariaTotal !== undefined
              ? { cargaHorariaTotal: metadados.cargaHorariaTotal }
              : {}),
            ...(metadados.metaHorasComplementares !== undefined
              ? { metaHorasComplementares: metadados.metaHorasComplementares }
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
      itens: matrizAtual.itens.map((i) => {
        if (i.id !== item.id) return i;
        const { semestrePlanejado: _removido, ...resto } = i;
        void _removido;
        return {
          ...resto,
          planejada: false,
        };
      }),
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
    prepararMatriculasPlanejadas,
    atualizarMetaHorasComplementares,
    criarAtividadeComplementar,
    atualizarAtividadeComplementar,
    excluirAtividadeComplementar,
    atualizarPlanejamentoItemMatriz,
    importarMatrizCurricular,
    exportarMatrizCurricular,
    criarPeriodoMatriz,
    atualizarPeriodoMatriz,
    excluirPeriodoMatriz,
    criarItemMatriz,
    atualizarItemMatriz,
    excluirItemMatriz,
    marcarItemMatrizConcluido,
  };
}
