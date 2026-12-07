'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import packageJson from '../../package.json';
import { obterReleasesNaoVistas, type ReleaseEntry } from '@/domain/releases';
import { useSemestra } from './SemestraProvider';

export const ULTIMA_VERSAO_VISTA_KEY = 'semestra:ultimaVersaoVista';

export type ModoModalNovidades = 'novidades' | 'historico';

interface ReleasesContextValue {
  currentVersion: string;
  releases: ReleaseEntry[];
  modalAberto: boolean;
  modoModal: ModoModalNovidades;
  releasesExibidas: ReleaseEntry[];
  abrirHistorico: () => void;
  fecharModal: () => void;
}

const DEFAULT_VALUE: ReleasesContextValue = {
  currentVersion: packageJson.version,
  releases: [],
  modalAberto: false,
  modoModal: 'historico',
  releasesExibidas: [],
  abrirHistorico: () => {},
  fecharModal: () => {},
};

const ReleasesContext = createContext<ReleasesContextValue>(DEFAULT_VALUE);

function lerUltimaVersaoVista(): string | null {
  try {
    return window.localStorage.getItem(ULTIMA_VERSAO_VISTA_KEY);
  } catch {
    return null;
  }
}

function salvarUltimaVersaoVista(version: string): void {
  try {
    window.localStorage.setItem(ULTIMA_VERSAO_VISTA_KEY, version);
  } catch {
    // Ignora falhas de acesso ao localStorage em modos restritos
  }
}

export function ReleasesProvider({
  currentVersion,
  releases,
  children,
}: {
  currentVersion: string;
  releases: ReleaseEntry[];
  children: React.ReactNode;
}) {
  const { state, loading } = useSemestra();
  const [modalAberto, setModalAberto] = useState(false);
  const [modoModal, setModoModal] = useState<ModoModalNovidades>('historico');
  const [releasesNaoVistas, setReleasesNaoVistas] = useState<ReleaseEntry[]>([]);
  const verificadoRef = useRef(false);

  useEffect(() => {
    if (loading || !state.preferencias.onboardingConcluido || verificadoRef.current) {
      return;
    }
    verificadoRef.current = true;

    const ultimaVista = lerUltimaVersaoVista();
    if (!ultimaVista) {
      salvarUltimaVersaoVista(currentVersion);
      return;
    }

    const naoVistas = obterReleasesNaoVistas(releases, currentVersion, ultimaVista);
    if (naoVistas.length > 0) {
      setReleasesNaoVistas(naoVistas);
      setModoModal('novidades');
      setModalAberto(true);
    } else if (ultimaVista !== currentVersion) {
      salvarUltimaVersaoVista(currentVersion);
    }
  }, [loading, state.preferencias.onboardingConcluido, currentVersion, releases]);

  const abrirHistorico = useCallback(() => {
    setModoModal('historico');
    setModalAberto(true);
  }, []);

  const fecharModal = useCallback(() => {
    salvarUltimaVersaoVista(currentVersion);
    setModalAberto(false);
  }, [currentVersion]);

  const releasesExibidas = useMemo(
    () => (modoModal === 'novidades' ? releasesNaoVistas : releases),
    [modoModal, releasesNaoVistas, releases],
  );

  const value = useMemo<ReleasesContextValue>(
    () => ({
      currentVersion,
      releases,
      modalAberto,
      modoModal,
      releasesExibidas,
      abrirHistorico,
      fecharModal,
    }),
    [currentVersion, releases, modalAberto, modoModal, releasesExibidas, abrirHistorico, fecharModal],
  );

  return <ReleasesContext.Provider value={value}>{children}</ReleasesContext.Provider>;
}

export function useReleases(): ReleasesContextValue {
  return useContext(ReleasesContext);
}
