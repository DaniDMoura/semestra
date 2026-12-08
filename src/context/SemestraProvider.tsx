'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  AtividadeComplementar,
  AtividadeComplementarInput,
  AtividadeComplementarUpdateInput,
  AtualizarRegistroHistoricoInput,
  AvaliacaoInput,
  Curso,
  CursoUpdateInput,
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
  RegistroFaltaEmLoteItem,
  RegistroVR,
  RegistroVS,
  ResultadoFaltaEmLote,
  SemestraBackup,
  SemestraState,
  Semestre,
  SemestreUpdateInput,
  Tarefa,
  TarefaInput,
  TemaPreferencia,
  TrabalhoInput,
} from '@/domain/types';
import { MatrizCurricularExportJson } from '@/domain/matriz-io';
import { createSemestraRepository, SemestraRepository } from '@/storage/semestra-repository';

interface SemestraContextValue {
  state: SemestraState;
  loading: boolean;
  semestreAtivo: Semestre | null;
  concluirOnboarding: (input: OnboardingInput) => Promise<void>;
  pularOnboarding: () => Promise<void>;
  carregarDemonstracao: () => Promise<void>;
  importarBackupJson: (payload: unknown) => Promise<void>;
  exportarBackupJson: () => Promise<SemestraBackup>;
  importarMatrizCurricular: (entrada: string | unknown) => Promise<{
    materiasVinculadas: number;
    optativasPreservadas: number;
  }>;
  exportarMatrizCurricular: () => Promise<MatrizCurricularExportJson>;
  limparTodosOsDados: () => Promise<void>;
  atualizarCurso: (input: CursoUpdateInput) => Promise<Curso>;
  atualizarMetaHorasComplementares: (metaHorasComplementares: number) => Promise<Curso>;
  criarAtividadeComplementar: (
    input: AtividadeComplementarInput,
  ) => Promise<AtividadeComplementar>;
  atualizarAtividadeComplementar: (
    atividadeId: string,
    input: AtividadeComplementarUpdateInput,
  ) => Promise<AtividadeComplementar>;
  excluirAtividadeComplementar: (atividadeId: string) => Promise<void>;
  criarSemestre: (input: NovoSemestreInput) => Promise<Semestre>;
  atualizarSemestre: (semestreId: string, input: SemestreUpdateInput) => Promise<Semestre>;
  alternarSemestreAtivo: (semestreId: string) => Promise<void>;
  criarMateria: (input: MateriaInput) => Promise<Materia>;
  atualizarMateria: (materiaId: string, input: MateriaUpdateInput) => Promise<Materia>;
  excluirMateria: (materiaId: string) => Promise<void>;
  salvarAvaliacao: (
    materiaId: string,
    input: AvaliacaoInput,
    avaliacaoId?: string,
  ) => Promise<Materia>;
  excluirAvaliacao: (materiaId: string, avaliacaoId: string) => Promise<Materia>;
  salvarTrabalho: (
    materiaId: string,
    input: TrabalhoInput,
    trabalhoId?: string,
  ) => Promise<Materia>;
  excluirTrabalho: (materiaId: string, trabalhoId: string) => Promise<Materia>;
  definirVR: (materiaId: string, vr: RegistroVR | null) => Promise<Materia>;
  definirVS: (materiaId: string, vs: RegistroVS | null) => Promise<Materia>;
  registrarFalta: (
    materiaId: string,
    input: FaltaInput,
  ) => Promise<{ materia: Materia; falta: Falta }>;
  atualizarFalta: (
    materiaId: string,
    faltaId: string,
    input: FaltaUpdateInput,
  ) => Promise<Materia>;
  removerFalta: (materiaId: string, faltaId: string) => Promise<Materia>;
  registrarFaltasEmLote: (itens: RegistroFaltaEmLoteItem[]) => Promise<ResultadoFaltaEmLote[]>;
  removerFaltasEmLote: (itens: { materiaId: string; faltaId: string }[]) => Promise<void>;
  adicionarTarefa: (materiaId: string, input: TarefaInput) => Promise<Tarefa>;
  alternarTarefa: (materiaId: string, tarefaId: string) => Promise<Tarefa>;
  excluirTarefa: (materiaId: string, tarefaId: string) => Promise<void>;
  lancarHistoricoRapido: (input: HistoricoRapidoInput) => Promise<{
    semestre: Semestre;
    materia: Materia;
    semestreCriado: boolean;
  }>;
  atualizarRegistroHistorico: (
    materiaId: string,
    input: AtualizarRegistroHistoricoInput,
  ) => Promise<Materia>;
  fecharSemestre: (input: FecharSemestreInput) => Promise<{
    semestreArquivado: Semestre;
    novoSemestre: Semestre;
    materiasAtualizadas: Materia[];
  }>;
  atualizarPlanejamentoItemMatriz: (
    itemMatrizId: string,
    input: PlanejamentoItemMatrizInput,
  ) => Promise<ItemMatriz>;
  criarPeriodoMatriz: (input?: PeriodoMatrizInput) => Promise<MatrizCurricular>;
  atualizarPeriodoMatriz: (
    numeroAtual: number,
    input: PeriodoMatrizInput,
  ) => Promise<MatrizCurricular>;
  excluirPeriodoMatriz: (numero: number) => Promise<MatrizCurricular>;
  criarItemMatriz: (
    input: ItemMatrizInput,
  ) => Promise<{ matriz: MatrizCurricular; item: ItemMatriz }>;
  atualizarItemMatriz: (
    itemId: string,
    input: ItemMatrizUpdateInput,
  ) => Promise<{ matriz: MatrizCurricular; item: ItemMatriz }>;
  excluirItemMatriz: (itemId: string) => Promise<MatrizCurricular>;
  marcarItemMatrizConcluido: (
    itemId: string,
    input: MarcarItemMatrizConcluidoInput,
  ) => Promise<{ semestre: Semestre; materia: Materia; matriz: MatrizCurricular }>;
  alterarTema: (tema: TemaPreferencia) => Promise<void>;
  recarregar: () => Promise<void>;
}

const ESTADO_INICIAL: SemestraState = {
  curso: null,
  preferencias: { ...PREFERENCIAS_PADRAO },
  semestres: [],
  materias: [],
  matrizCurricular: null,
  atividadesComplementares: [],
};

const SemestraContext = createContext<SemestraContextValue | null>(null);

export const TEMA_STORAGE_KEY = 'semestra:tema';

function aplicarTemaNoDocumento(tema: TemaPreferencia) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  if (tema === 'dark') {
    root.classList.add('dark');
  } else if (tema === 'light') {
    root.classList.remove('dark');
  } else {
    const prefersDark =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-color-scheme: dark)').matches;
    root.classList.toggle('dark', prefersDark);
  }
}

function sincronizarTemaStorage(tema: TemaPreferencia) {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(TEMA_STORAGE_KEY, tema);
    }
  } catch {
    // Ignora falhas de acesso ao localStorage em modos restritos
  }
}

interface SemestraProviderProps {
  children: React.ReactNode;
  repository?: SemestraRepository;
}

export function SemestraProvider({ children, repository }: SemestraProviderProps) {
  const repo = useMemo(() => repository ?? createSemestraRepository(), [repository]);
  const [state, setState] = useState<SemestraState>(ESTADO_INICIAL);
  const [loading, setLoading] = useState(true);

  const recarregar = useCallback(async () => {
    const loaded = await repo.carregarEstado();
    setState(loaded);
  }, [repo]);

  useEffect(() => {
    let active = true;
    repo
      .carregarEstado()
      .then((loaded) => {
        if (active) {
          setState(loaded);
          setLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [repo]);

  useEffect(() => {
    const tema = state.preferencias.tema;
    aplicarTemaNoDocumento(tema);
    if (!loading) {
      sincronizarTemaStorage(tema);
    }

    if (
      tema !== 'system' ||
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handleChange = () => aplicarTemaNoDocumento('system');
    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => mediaQuery.removeEventListener('change', handleChange);
    }
    return undefined;
  }, [state.preferencias.tema, loading]);

  const concluirOnboarding = useCallback(
    async (input: OnboardingInput) => {
      const updated = await repo.salvarOnboarding(input);
      setState(updated);
    },
    [repo],
  );

  const pularOnboarding = useCallback(async () => {
    const updated = await repo.pularOnboarding();
    setState(updated);
  }, [repo]);

  const carregarDemonstracao = useCallback(async () => {
    const updated = await repo.carregarDadosDemonstracao();
    setState(updated);
  }, [repo]);

  const importarBackupJson = useCallback(
    async (payload: unknown) => {
      const updated = await repo.importarSnapshot(payload);
      setState(updated);
      sincronizarTemaStorage(updated.preferencias.tema);
      aplicarTemaNoDocumento(updated.preferencias.tema);
    },
    [repo],
  );

  const exportarBackupJson = useCallback(async () => {
    return repo.exportarSnapshot();
  }, [repo]);

  const importarMatrizCurricular = useCallback(
    async (entrada: string | unknown) => {
      const resultado = await repo.importarMatrizCurricular(entrada);
      setState(resultado.state);
      return {
        materiasVinculadas: resultado.materiasVinculadas,
        optativasPreservadas: resultado.optativasPreservadas,
      };
    },
    [repo],
  );

  const exportarMatrizCurricular = useCallback(async () => {
    return repo.exportarMatrizCurricular();
  }, [repo]);

  const limparTodosOsDados = useCallback(async () => {
    const limpo = await repo.limparTodosOsDados();
    setState(limpo);
    sincronizarTemaStorage(limpo.preferencias.tema);
    aplicarTemaNoDocumento(limpo.preferencias.tema);
  }, [repo]);

  const atualizarCurso = useCallback(
    async (input: CursoUpdateInput) => {
      const curso = await repo.atualizarCurso(input);
      await recarregar();
      return curso;
    },
    [repo, recarregar],
  );

  const atualizarMetaHorasComplementares = useCallback(
    async (metaHorasComplementares: number) => {
      const curso = await repo.atualizarMetaHorasComplementares(metaHorasComplementares);
      await recarregar();
      return curso;
    },
    [repo, recarregar],
  );

  const criarAtividadeComplementar = useCallback(
    async (input: AtividadeComplementarInput) => {
      const criada = await repo.criarAtividadeComplementar(input);
      await recarregar();
      return criada;
    },
    [repo, recarregar],
  );

  const atualizarAtividadeComplementar = useCallback(
    async (atividadeId: string, input: AtividadeComplementarUpdateInput) => {
      const atualizada = await repo.atualizarAtividadeComplementar(atividadeId, input);
      await recarregar();
      return atualizada;
    },
    [repo, recarregar],
  );

  const excluirAtividadeComplementar = useCallback(
    async (atividadeId: string) => {
      await repo.excluirAtividadeComplementar(atividadeId);
      await recarregar();
    },
    [repo, recarregar],
  );

  const criarSemestre = useCallback(
    async (input: NovoSemestreInput) => {
      const novo = await repo.criarSemestre(input);
      await recarregar();
      return novo;
    },
    [repo, recarregar],
  );

  const atualizarSemestre = useCallback(
    async (semestreId: string, input: SemestreUpdateInput) => {
      const atualizado = await repo.atualizarSemestre(semestreId, input);
      await recarregar();
      return atualizado;
    },
    [repo, recarregar],
  );

  const alternarSemestreAtivo = useCallback(
    async (semestreId: string) => {
      await repo.definirSemestreAtivo(semestreId);
      await recarregar();
    },
    [repo, recarregar],
  );

  const criarMateria = useCallback(
    async (input: MateriaInput) => {
      const nova = await repo.criarMateria(input);
      await recarregar();
      return nova;
    },
    [repo, recarregar],
  );

  const atualizarMateria = useCallback(
    async (materiaId: string, input: MateriaUpdateInput) => {
      const atualizada = await repo.atualizarMateria(materiaId, input);
      await recarregar();
      return atualizada;
    },
    [repo, recarregar],
  );

  const excluirMateria = useCallback(
    async (materiaId: string) => {
      await repo.excluirMateria(materiaId);
      await recarregar();
    },
    [repo, recarregar],
  );

  const salvarAvaliacao = useCallback(
    async (materiaId: string, input: AvaliacaoInput, avaliacaoId?: string) => {
      const atualizada = await repo.salvarAvaliacao(materiaId, input, avaliacaoId);
      await recarregar();
      return atualizada;
    },
    [repo, recarregar],
  );

  const excluirAvaliacao = useCallback(
    async (materiaId: string, avaliacaoId: string) => {
      const atualizada = await repo.excluirAvaliacao(materiaId, avaliacaoId);
      await recarregar();
      return atualizada;
    },
    [repo, recarregar],
  );

  const salvarTrabalho = useCallback(
    async (materiaId: string, input: TrabalhoInput, trabalhoId?: string) => {
      const atualizada = await repo.salvarTrabalho(materiaId, input, trabalhoId);
      await recarregar();
      return atualizada;
    },
    [repo, recarregar],
  );

  const excluirTrabalho = useCallback(
    async (materiaId: string, trabalhoId: string) => {
      const atualizada = await repo.excluirTrabalho(materiaId, trabalhoId);
      await recarregar();
      return atualizada;
    },
    [repo, recarregar],
  );

  const definirVR = useCallback(
    async (materiaId: string, vr: RegistroVR | null) => {
      const atualizada = await repo.definirVR(materiaId, vr);
      await recarregar();
      return atualizada;
    },
    [repo, recarregar],
  );

  const definirVS = useCallback(
    async (materiaId: string, vs: RegistroVS | null) => {
      const atualizada = await repo.definirVS(materiaId, vs);
      await recarregar();
      return atualizada;
    },
    [repo, recarregar],
  );

  const registrarFalta = useCallback(
    async (materiaId: string, input: FaltaInput) => {
      const resultado = await repo.registrarFalta(materiaId, input);
      await recarregar();
      return resultado;
    },
    [repo, recarregar],
  );

  const atualizarFalta = useCallback(
    async (materiaId: string, faltaId: string, input: FaltaUpdateInput) => {
      const atualizada = await repo.atualizarFalta(materiaId, faltaId, input);
      await recarregar();
      return atualizada;
    },
    [repo, recarregar],
  );

  const removerFalta = useCallback(
    async (materiaId: string, faltaId: string) => {
      const atualizada = await repo.removerFalta(materiaId, faltaId);
      await recarregar();
      return atualizada;
    },
    [repo, recarregar],
  );

  const registrarFaltasEmLote = useCallback(
    async (itens: RegistroFaltaEmLoteItem[]) => {
      const criadas = await repo.registrarFaltasEmLote(itens);
      await recarregar();
      return criadas;
    },
    [repo, recarregar],
  );

  const removerFaltasEmLote = useCallback(
    async (itens: { materiaId: string; faltaId: string }[]) => {
      await repo.removerFaltasEmLote(itens);
      await recarregar();
    },
    [repo, recarregar],
  );

  const adicionarTarefa = useCallback(
    async (materiaId: string, input: TarefaInput) => {
      const nova = await repo.adicionarTarefa(materiaId, input);
      await recarregar();
      return nova;
    },
    [repo, recarregar],
  );

  const alternarTarefa = useCallback(
    async (materiaId: string, tarefaId: string) => {
      const atualizada = await repo.alternarTarefa(materiaId, tarefaId);
      await recarregar();
      return atualizada;
    },
    [repo, recarregar],
  );

  const excluirTarefa = useCallback(
    async (materiaId: string, tarefaId: string) => {
      await repo.excluirTarefa(materiaId, tarefaId);
      await recarregar();
    },
    [repo, recarregar],
  );

  const lancarHistoricoRapido = useCallback(
    async (input: HistoricoRapidoInput) => {
      const resultado = await repo.lancarHistoricoRapido(input);
      await recarregar();
      return resultado;
    },
    [repo, recarregar],
  );

  const atualizarRegistroHistorico = useCallback(
    async (materiaId: string, input: AtualizarRegistroHistoricoInput) => {
      const atualizada = await repo.atualizarRegistroHistorico(materiaId, input);
      await recarregar();
      return atualizada;
    },
    [repo, recarregar],
  );

  const fecharSemestre = useCallback(
    async (input: FecharSemestreInput) => {
      const resultado = await repo.fecharSemestre(input);
      await recarregar();
      return resultado;
    },
    [repo, recarregar],
  );

  const atualizarPlanejamentoItemMatriz = useCallback(
    async (itemMatrizId: string, input: PlanejamentoItemMatrizInput) => {
      const atualizado = await repo.atualizarPlanejamentoItemMatriz(itemMatrizId, input);
      await recarregar();
      return atualizado;
    },
    [repo, recarregar],
  );

  const criarPeriodoMatriz = useCallback(
    async (input?: PeriodoMatrizInput) => {
      const matriz = await repo.criarPeriodoMatriz(input);
      await recarregar();
      return matriz;
    },
    [repo, recarregar],
  );

  const atualizarPeriodoMatriz = useCallback(
    async (numeroAtual: number, input: PeriodoMatrizInput) => {
      const matriz = await repo.atualizarPeriodoMatriz(numeroAtual, input);
      await recarregar();
      return matriz;
    },
    [repo, recarregar],
  );

  const excluirPeriodoMatriz = useCallback(
    async (numero: number) => {
      const matriz = await repo.excluirPeriodoMatriz(numero);
      await recarregar();
      return matriz;
    },
    [repo, recarregar],
  );

  const criarItemMatriz = useCallback(
    async (input: ItemMatrizInput) => {
      const resultado = await repo.criarItemMatriz(input);
      await recarregar();
      return resultado;
    },
    [repo, recarregar],
  );

  const atualizarItemMatriz = useCallback(
    async (itemId: string, input: ItemMatrizUpdateInput) => {
      const resultado = await repo.atualizarItemMatriz(itemId, input);
      await recarregar();
      return resultado;
    },
    [repo, recarregar],
  );

  const excluirItemMatriz = useCallback(
    async (itemId: string) => {
      const matriz = await repo.excluirItemMatriz(itemId);
      await recarregar();
      return matriz;
    },
    [repo, recarregar],
  );

  const marcarItemMatrizConcluido = useCallback(
    async (itemId: string, input: MarcarItemMatrizConcluidoInput) => {
      const resultado = await repo.marcarItemMatrizConcluido(itemId, input);
      await recarregar();
      return resultado;
    },
    [repo, recarregar],
  );

  const alterarTema = useCallback(
    async (tema: TemaPreferencia) => {
      aplicarTemaNoDocumento(tema);
      sincronizarTemaStorage(tema);
      const preferencias = await repo.salvarPreferencias({ tema });
      setState((prev) => ({ ...prev, preferencias }));
    },
    [repo],
  );

  const semestreAtivo = useMemo(
    () => state.semestres.find((s) => s.ativo) ?? state.semestres[0] ?? null,
    [state.semestres],
  );

  const value = useMemo<SemestraContextValue>(
    () => ({
      state,
      loading,
      semestreAtivo,
      concluirOnboarding,
      pularOnboarding,
      carregarDemonstracao,
      importarBackupJson,
      exportarBackupJson,
      importarMatrizCurricular,
      exportarMatrizCurricular,
      limparTodosOsDados,
      atualizarCurso,
      atualizarMetaHorasComplementares,
      criarAtividadeComplementar,
      atualizarAtividadeComplementar,
      excluirAtividadeComplementar,
      criarSemestre,
      atualizarSemestre,
      alternarSemestreAtivo,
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
      alterarTema,
      recarregar,
    }),
    [
      state,
      loading,
      semestreAtivo,
      concluirOnboarding,
      pularOnboarding,
      carregarDemonstracao,
      importarBackupJson,
      exportarBackupJson,
      importarMatrizCurricular,
      exportarMatrizCurricular,
      limparTodosOsDados,
      atualizarCurso,
      atualizarMetaHorasComplementares,
      criarAtividadeComplementar,
      atualizarAtividadeComplementar,
      excluirAtividadeComplementar,
      criarSemestre,
      atualizarSemestre,
      alternarSemestreAtivo,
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
      alterarTema,
      recarregar,
    ],
  );

  return <SemestraContext.Provider value={value}>{children}</SemestraContext.Provider>;
}

export function useSemestra(): SemestraContextValue {
  const ctx = useContext(SemestraContext);
  if (!ctx) {
    throw new Error('useSemestra deve ser usado dentro de SemestraProvider.');
  }
  return ctx;
}
