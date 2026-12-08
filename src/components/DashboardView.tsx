'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { useSemestra } from '@/context/SemestraProvider';
import {
  AulaDeHoje,
  calcularCR,
  calcularProgressoCurso,
  calcularProgressoSemestre,
  obterAulasDeHoje,
} from '@/domain/calculations';
import { construirGradeSemanal, obterProximasAvaliacoes } from '@/domain/agenda';
import { gerarAlertasOndeFocar } from '@/domain/alertas';
import { formatarDataIsoLocal, obterEncontrosPendentesNoDia } from '@/domain/faltas';
import {
  formatarDataCompletaPtBr,
  formatarDataDDMM,
  formatarHoras,
} from '@/domain/formatters';
import { DashboardBentoHeader } from './DashboardBentoHeader';
import { DashboardSuaSemanaCard } from './DashboardSuaSemanaCard';
import { DashboardFocusCard } from './DashboardFocusCard';
import { DashboardMateriasSection } from './DashboardMateriasSection';

type AbaInicio = 'visao-geral' | 'materias';

interface ToastFaltaState {
  mensagem: string;
  itensParaDesfazer: { materiaId: string; faltaId: string }[];
}

interface DashboardViewProps {
  dataReferencia?: Date;
}

const TAB_PANEL_TRANSITION = {
  duration: 0.18,
  ease: [0.2, 0, 0, 1] as const,
};

export function DashboardView({ dataReferencia }: DashboardViewProps) {
  const {
    state,
    loading,
    semestreAtivo,
    registrarFalta,
    removerFalta,
    registrarFaltasEmLote,
    removerFaltasEmLote,
  } = useSemestra();
  const hoje = useMemo(() => dataReferencia ?? new Date(), [dataReferencia]);
  const dataHojeIso = useMemo(() => formatarDataIsoLocal(hoje), [hoje]);
  const [abaAtiva, setAbaAtiva] = useState<AbaInicio>('visao-geral');
  const [toast, setToast] = useState<ToastFaltaState | null>(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);

  const materiasAtivas = useMemo(
    () => state.materias.filter((m) => m.semestreId === semestreAtivo?.id),
    [state.materias, semestreAtivo?.id],
  );

  const progressoCurso = useMemo(
    () => calcularProgressoCurso(state.curso, state.materias, state.atividadesComplementares),
    [state.curso, state.materias, state.atividadesComplementares],
  );

  const progressoSemestre = useMemo(
    () => calcularProgressoSemestre(semestreAtivo, hoje),
    [semestreAtivo, hoje],
  );

  const resumoCR = useMemo(
    () => calcularCR(state.materias, semestreAtivo?.id, state.curso?.regrasAprovacao),
    [state.materias, semestreAtivo?.id, state.curso?.regrasAprovacao],
  );

  const aulasDeHoje = useMemo(
    () => obterAulasDeHoje(state.materias, semestreAtivo?.id, hoje),
    [state.materias, semestreAtivo?.id, hoje],
  );

  const encontrosPendentesHoje = useMemo(
    () => obterEncontrosPendentesNoDia(aulasDeHoje, dataHojeIso),
    [aulasDeHoje, dataHojeIso],
  );

  const gradeSemanal = useMemo(
    () => construirGradeSemanal(state.materias, semestreAtivo?.id, hoje),
    [state.materias, semestreAtivo?.id, hoje],
  );

  const proximasAvaliacoes = useMemo(
    () => obterProximasAvaliacoes(state.materias, semestreAtivo?.id, hoje),
    [state.materias, semestreAtivo?.id, hoje],
  );

  const alertasFoco = useMemo(
    () =>
      gerarAlertasOndeFocar(
        state.materias,
        semestreAtivo?.id,
        state.curso?.regrasAprovacao,
        hoje,
      ),
    [state.materias, semestreAtivo?.id, state.curso?.regrasAprovacao, hoje],
  );

  const dataCompleta = useMemo(() => formatarDataCompletaPtBr(hoje), [hoje]);

  async function handleRegistrarFaltaEncontro(aula: AulaDeHoje) {
    if (ocupado) return;
    setOcupado(true);
    try {
      const { falta } = await registrarFalta(aula.materia.id, {
        data: dataHojeIso,
        horas: aula.encontro.duracaoHoras,
        encontroId: aula.encontro.id,
      });
      setToast({
        mensagem: `Falta registrada (+${formatarHoras(aula.encontro.duracaoHoras)} em ${aula.materia.nome}).`,
        itensParaDesfazer: [{ materiaId: aula.materia.id, faltaId: falta.id }],
      });
    } finally {
      setOcupado(false);
    }
  }

  async function handleFalteiDiaTodo() {
    if (ocupado || encontrosPendentesHoje.length === 0) return;
    setOcupado(true);
    try {
      const criadas = await registrarFaltasEmLote(
        encontrosPendentesHoje.map((aula) => ({
          materiaId: aula.materia.id,
          falta: {
            data: dataHojeIso,
            horas: aula.encontro.duracaoHoras,
            encontroId: aula.encontro.id,
          },
        })),
      );
      const totalHoras = criadas.reduce((acc, item) => acc + item.falta.horas, 0);
      setToast({
        mensagem: `Faltas registradas para ${criadas.length} ${criadas.length === 1 ? 'encontro' : 'encontros'} (+${formatarHoras(totalHoras)}).`,
        itensParaDesfazer: criadas.map((item) => ({
          materiaId: item.materiaId,
          faltaId: item.falta.id,
        })),
      });
    } finally {
      setOcupado(false);
    }
  }

  async function handleDesfazerToast() {
    if (!toast || ocupado) return;
    const itens = toast.itensParaDesfazer;
    setOcupado(true);
    setToast(null);
    try {
      if (itens.length === 1) {
        await removerFalta(itens[0].materiaId, itens[0].faltaId);
      } else if (itens.length > 1) {
        await removerFaltasEmLote(itens);
      }
    } finally {
      setOcupado(false);
    }
  }

  if (loading) {
    return null;
  }

  const subtituloHeader = [
    semestreAtivo?.nome,
    state.curso?.faculdade,
    state.curso?.nome,
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Page Header + Segmented Pill Switcher */}
      <header className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-gutter-md border-b border-light-outline-variant/60 dark:border-nocturne-border pb-gutter-md">
        <div className="flex flex-col gap-0.5 min-w-0">
          {subtituloHeader && (
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted truncate">
              {subtituloHeader}
            </span>
          )}
          <div className="flex items-baseline justify-between lg:justify-start lg:gap-gutter-md">
            <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-light-on-surface dark:text-nocturne-ink">
              Resumo
            </h1>
            <span className="hidden lg:inline font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted">
              {dataCompleta}
            </span>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Visões do painel"
          className="grid grid-cols-2 lg:w-64 p-1 rounded-full bg-bento-surface dark:bg-nocturne-surface border border-light-outline-variant/50 dark:border-nocturne-border shrink-0"
        >
          {(
            [
              { id: 'visao-geral', label: 'Visão geral' },
              { id: 'materias', label: 'Matérias' },
            ] as const
          ).map((tab) => {
            const ativa = abaAtiva === tab.id;
            return (
              <button
                key={tab.id}
                id={`tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={ativa}
                aria-controls={`panel-${tab.id}`}
                onClick={() => setAbaAtiva(tab.id)}
                className={`relative rounded-full px-gutter-md py-2 font-label text-label-lg transition-colors duration-state-change ${
                  ativa
                    ? 'text-on-navy dark:text-bento-ink'
                    : 'text-bento-muted dark:text-nocturne-ink hover:text-navy dark:hover:text-midnight-accent'
                }`}
              >
                {ativa && (
                  <motion.span
                    layoutId="inicio-tab-indicator"
                    transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                    className="absolute inset-0 rounded-full bg-navy dark:bg-bento-surface"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </header>

      {/* Tab Panels */}
      <AnimatePresence mode="wait" initial={false}>
        {abaAtiva === 'visao-geral' ? (
          <motion.div
            key="panel-visao-geral"
            id="panel-visao-geral"
            role="tabpanel"
            aria-labelledby="tab-visao-geral"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={TAB_PANEL_TRANSITION}
            className="flex flex-col gap-gutter-sm"
          >
            {/* Semestre Status Strip + CR & Progresso do Curso Bento Row */}
            <DashboardBentoHeader
              curso={state.curso}
              semestreAtivo={semestreAtivo}
              materiasAtivas={materiasAtivas}
              progressoCurso={progressoCurso}
              progressoSemestre={progressoSemestre}
              resumoCR={resumoCR}
              totalAlertas={alertasFoco.length}
            />

            {/* Main 12-Col Bento Workspace */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-sm items-start">
              {/* Right 5 Cols Desktop / First Mobile: Deep Midnight Blue Focus Card */}
              <div className="lg:col-span-5 order-first lg:order-last">
                <DashboardFocusCard
                  aulasDeHoje={aulasDeHoje}
                  encontrosPendentesHoje={encontrosPendentesHoje}
                  alertasFoco={alertasFoco}
                  dataHojeIso={dataHojeIso}
                  ocupado={ocupado}
                  onRegistrarFalta={handleRegistrarFaltaEncontro}
                  onFalteiDiaTodo={handleFalteiDiaTodo}
                />
              </div>

              {/* Left 7 Cols Desktop: Sua Semana + Próximas Avaliações + Minhas Matérias */}
              <div className="lg:col-span-7 flex flex-col gap-gutter-sm">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm items-stretch">
                  <DashboardSuaSemanaCard gradeSemanal={gradeSemanal} />

                  {/* Próximas Avaliações */}
                  <section
                    aria-label="Próximas Avaliações"
                    className="rounded-2xl bg-bento-surface text-bento-ink dark:bg-nocturne-surface dark:text-nocturne-ink border border-light-outline-variant/40 dark:border-nocturne-border p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full"
                  >
                    <header className="flex items-center justify-between gap-2">
                      <h2 className="font-body text-body-sm text-bento-muted dark:text-nocturne-muted">
                        Próximas Avaliações
                      </h2>
                      <Link
                        href="/grade?tab=agenda"
                        className="font-label text-label-sm text-navy dark:text-midnight-accent hover:underline shrink-0"
                      >
                        Ver agenda
                      </Link>
                    </header>

                    {proximasAvaliacoes.length === 0 ? (
                      <p className="font-body text-body-sm text-bento-muted dark:text-nocturne-muted py-gutter-sm">
                        Nenhuma avaliação ou trabalho futuro agendado neste semestre.
                      </p>
                    ) : (
                      <ul className="flex flex-col divide-y divide-light-outline-variant/50 dark:divide-nocturne-border">
                        {proximasAvaliacoes.slice(0, 6).map((item) => (
                          <li key={item.id} data-testid="proxima-avaliacao-item">
                            <Link
                              href={`/materias/${item.materiaId}`}
                              className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-gutter-sm hover:opacity-80 transition-opacity duration-state-change"
                            >
                              <div className="flex flex-col min-w-0">
                                <span className="font-title text-title-md text-bento-ink dark:text-nocturne-ink truncate">
                                  {item.titulo} · {item.materiaNome}
                                </span>
                                <span className="font-body text-body-sm text-bento-muted dark:text-nocturne-muted truncate">
                                  {item.detalhe}
                                </span>
                              </div>
                              <span className="font-metric tabular-nums text-metric-sm text-navy dark:text-midnight-accent shrink-0">
                                {formatarDataDDMM(item.data)}
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </section>
                </div>

                {/* Minhas Matérias (Overview List) */}
                <DashboardMateriasSection
                  materiasAtivas={materiasAtivas}
                  regrasAprovacao={state.curso?.regrasAprovacao}
                  variant="overview"
                  onExpandir={() => setAbaAtiva('materias')}
                />
              </div>
            </div>
          </motion.div>
        ) : (
          <motion.div
            key="panel-materias"
            id="panel-materias"
            role="tabpanel"
            aria-labelledby="tab-materias"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={TAB_PANEL_TRANSITION}
          >
            <DashboardMateriasSection
              materiasAtivas={materiasAtivas}
              regrasAprovacao={state.curso?.regrasAprovacao}
              variant="expanded"
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast Desfazer Falta */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key="toast-falta"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
            className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-30 flex items-center gap-gutter-md rounded-full bg-navy text-on-navy dark:bg-bento-surface dark:text-bento-ink px-gutter-lg py-gutter-md max-w-[calc(100vw-2rem)]"
          >
            <span className="font-body text-body-md">{toast.mensagem}</span>
            <button
              type="button"
              onClick={handleDesfazerToast}
              className="font-label text-label-lg underline shrink-0 hover:opacity-80"
            >
              Desfazer
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
