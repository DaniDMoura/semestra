'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  NovoSemestreInput,
  OnboardingInput,
  PREFERENCIAS_PADRAO,
  SemestraState,
  Semestre,
  TemaPreferencia,
} from '@/domain/types';
import { createSemestraRepository, SemestraRepository } from '@/storage/semestra-repository';

interface SemestraContextValue {
  state: SemestraState;
  loading: boolean;
  semestreAtivo: Semestre | null;
  concluirOnboarding: (input: OnboardingInput) => Promise<void>;
  pularOnboarding: () => Promise<void>;
  carregarDemonstracao: () => Promise<void>;
  importarBackupJson: (payload: unknown) => Promise<void>;
  criarSemestre: (input: NovoSemestreInput) => Promise<Semestre>;
  alternarSemestreAtivo: (semestreId: string) => Promise<void>;
  alterarTema: (tema: TemaPreferencia) => Promise<void>;
  recarregar: () => Promise<void>;
}

const ESTADO_INICIAL: SemestraState = {
  curso: null,
  preferencias: { ...PREFERENCIAS_PADRAO },
  semestres: [],
  materias: [],
};

const SemestraContext = createContext<SemestraContextValue | null>(null);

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
    aplicarTemaNoDocumento(state.preferencias.tema);
  }, [state.preferencias.tema]);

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
    },
    [repo],
  );

  const criarSemestre = useCallback(
    async (input: NovoSemestreInput) => {
      const novo = await repo.criarSemestre(input);
      await recarregar();
      return novo;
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

  const alterarTema = useCallback(
    async (tema: TemaPreferencia) => {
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
      criarSemestre,
      alternarSemestreAtivo,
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
      criarSemestre,
      alternarSemestreAtivo,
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
