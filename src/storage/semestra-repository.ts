import {
  Curso,
  Encontro,
  EncontroInput,
  Falta,
  FaltaInput,
  Materia,
  MateriaInput,
  MateriaUpdateInput,
  NovoSemestreInput,
  OnboardingInput,
  PREFERENCIAS_PADRAO,
  Preferencias,
  REGRAS_APROVACAO_PADRAO,
  SemestraBackup,
  SemestraState,
  Semestre,
  Tarefa,
  TarefaInput,
} from '@/domain/types';
import { calcularResumoFaltas } from '@/domain/calculations';
import {
  IndexedDbOptions,
  openSemestraDatabase,
  requestToPromise,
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
  definirSemestreAtivo(semestreId: string): Promise<Semestre[]>;
  criarMateria(input: MateriaInput): Promise<Materia>;
  atualizarMateria(materiaId: string, input: MateriaUpdateInput): Promise<Materia>;
  excluirMateria(materiaId: string): Promise<void>;
  adicionarTarefa(materiaId: string, input: TarefaInput): Promise<Tarefa>;
  alternarTarefa(materiaId: string, tarefaId: string): Promise<Tarefa>;
  excluirTarefa(materiaId: string, tarefaId: string): Promise<void>;
  registrarFalta(materiaId: string, input: FaltaInput): Promise<Falta>;
  removerFalta(materiaId: string, faltaId: string): Promise<void>;
  salvarPreferencias(parcial: Partial<Preferencias>): Promise<Preferencias>;
  exportarSnapshot(): Promise<SemestraBackup>;
  importarSnapshot(payload: unknown): Promise<SemestraState>;
}

export function createSemestraRepository(options?: IndexedDbOptions): SemestraRepository {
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
      const tx = db.transaction([STORE_META, STORE_SEMESTRES, STORE_MATERIAS], 'readonly');
      const metaStore = tx.objectStore(STORE_META);
      const semestresStore = tx.objectStore(STORE_SEMESTRES);
      const materiasStore = tx.objectStore(STORE_MATERIAS);

      const [cursoRecord, prefRecord, semestres, materias] = await Promise.all([
        requestToPromise<MetaRecord<Curso> | undefined>(metaStore.get('curso')),
        requestToPromise<MetaRecord<Preferencias> | undefined>(metaStore.get('preferencias')),
        requestToPromise<Semestre[]>(semestresStore.getAll()),
        requestToPromise<Materia[]>(materiasStore.getAll()),
      ]);

      return {
        curso: cursoRecord?.value ?? null,
        preferencias: prefRecord?.value ?? { ...PREFERENCIAS_PADRAO },
        semestres: semestres ?? [],
        materias: materias ?? [],
      };
    });
  }

  async function salvarOnboarding(input: OnboardingInput): Promise<SemestraState> {
    const curso: Curso = {
      faculdade: input.faculdade.trim(),
      nome: input.nomeCurso.trim(),
      cargaHorariaTotal: input.cargaHorariaTotal,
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
      const tx = db.transaction([STORE_META, STORE_SEMESTRES, STORE_MATERIAS], 'readwrite');
      const metaStore = tx.objectStore(STORE_META);
      const semestresStore = tx.objectStore(STORE_SEMESTRES);
      const materiasStore = tx.objectStore(STORE_MATERIAS);

      metaStore.clear();
      semestresStore.clear();
      materiasStore.clear();

      if (estado.curso) {
        metaStore.put({ key: 'curso', value: estado.curso });
      }
      metaStore.put({ key: 'preferencias', value: estado.preferencias });

      for (const semestre of estado.semestres) {
        semestresStore.put(semestre);
      }
      for (const materia of estado.materias) {
        materiasStore.put(materia);
      }

      await transactionComplete(tx);
    });

    return carregarEstado();
  }

  async function carregarDadosDemonstracao(): Promise<SemestraState> {
    const demo = criarEstadoDemonstracao();
    return gravarEstadoCompleto(demo);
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

    await withDb(async (db) => {
      const tx = db.transaction([STORE_SEMESTRES], 'readwrite');
      const store = tx.objectStore(STORE_SEMESTRES);

      if (ativar) {
        for (const existente of estadoAtual.semestres) {
          if (existente.ativo) {
            store.put({ ...existente, ativo: false });
          }
        }
      }
      store.put(novo);
      await transactionComplete(tx);
    });

    return novo;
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
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      data,
    };
  }

  function validarBackup(payload: unknown): SemestraBackup {
    if (!payload || typeof payload !== 'object') {
      throw new Error('Arquivo JSON inválido.');
    }
    const candidate = payload as Partial<SemestraBackup>;
    if (candidate.schemaVersion !== 1 || !candidate.data || typeof candidate.data !== 'object') {
      throw new Error('Versão ou estrutura de backup não suportada.');
    }
    const { data } = candidate;
    if (!Array.isArray(data.semestres) || !Array.isArray(data.materias)) {
      throw new Error('Backup incompleto: semestres ou matérias ausentes.');
    }
    return candidate as SemestraBackup;
  }

  async function importarSnapshot(payload: unknown): Promise<SemestraState> {
    const backup = validarBackup(payload);
    const estadoNormalizado: SemestraState = {
      curso: backup.data.curso ?? null,
      preferencias: {
        ...PREFERENCIAS_PADRAO,
        ...(backup.data.preferencias ?? {}),
        onboardingConcluido: true,
      },
      semestres: backup.data.semestres,
      materias: backup.data.materias,
    };
    return gravarEstadoCompleto(estadoNormalizado);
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

    const atualizada: Materia = {
      ...existente,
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

  async function registrarFalta(materiaId: string, input: FaltaInput): Promise<Falta> {
    const materia = await obterMateriaOuFalhar(materiaId);
    const observacao = input.observacao?.trim() || undefined;
    const novaFalta: Falta = {
      id: gerarId('falta'),
      data: input.data,
      horas: input.horas,
      ...(input.encontroId ? { encontroId: input.encontroId } : {}),
      ...(observacao ? { observacao } : {}),
    };

    const atualizada: Materia = {
      ...materia,
      faltas: [...materia.faltas, novaFalta],
    };

    const resumo = calcularResumoFaltas(atualizada);
    if (resumo.estourado) {
      atualizada.situacao = 'Reprovado por falta';
    }

    await salvarMateriaAtualizada(atualizada);
    return novaFalta;
  }

  async function removerFalta(materiaId: string, faltaId: string): Promise<void> {
    const materia = await obterMateriaOuFalhar(materiaId);
    const atualizada: Materia = {
      ...materia,
      faltas: materia.faltas.filter((f) => f.id !== faltaId),
    };

    const resumo = calcularResumoFaltas(atualizada);
    if (atualizada.situacao === 'Reprovado por falta' && !resumo.estourado) {
      atualizada.situacao = 'Em curso';
    }

    await salvarMateriaAtualizada(atualizada);
  }

  return {
    carregarEstado,
    salvarOnboarding,
    pularOnboarding,
    carregarDadosDemonstracao,
    criarSemestre,
    definirSemestreAtivo,
    criarMateria,
    atualizarMateria,
    excluirMateria,
    adicionarTarefa,
    alternarTarefa,
    excluirTarefa,
    registrarFalta,
    removerFalta,
    salvarPreferencias,
    exportarSnapshot,
    importarSnapshot,
  };
}
