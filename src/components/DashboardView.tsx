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
import { formatarDataDDMM, formatarHoras } from '@/domain/formatters';
import { DashboardBentoHeader, DashboardStatusStrip } from './DashboardBentoHeader';
import { DashboardSuaSemanaCard } from './DashboardSuaSemanaCard';
import { DashboardFocusCard } from './DashboardFocusCard';
import { DashboardMateriasSection } from './DashboardMateriasSection';
import { MaterialIcon } from './MaterialIcon';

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

  return (
    <div className="flex flex-col gap-gutter-sm">
      {/* Segmented Pill Switcher */}
      <div
        role="tablist"
        aria-label="Visões do painel"
        className="grid grid-cols-2 w-full lg:w-64 p-1 rounded-full bg-offwhite dark:bg-charcoal"
      >
        {(
          [
            { id: 'visao-geral', label: 'visão geral' },
            { id: 'materias', label: 'matérias' },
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
              className={`relative rounded-full py-2.5 lg:py-2 px-4 font-label text-label-lg text-center transition-colors duration-state-change ease-state-change ${
                ativa
                  ? 'text-on-navy dark:text-on-offwhite'
                  : 'text-offwhite-muted dark:text-on-charcoal hover:text-navy dark:hover:text-blue-light'
              }`}
            >
              {ativa && (
                <motion.span
                  layoutId="inicio-tab-indicator"
                  transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                  className="absolute inset-0 rounded-full bg-navy dark:bg-offwhite"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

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
          >
            <section aria-label="Progresso do Curso" className="flex flex-col gap-gutter-xs">
              {/* Charcoal Status Pill Strip */}
              <DashboardStatusStrip
                semestreAtivo={semestreAtivo}
                materiasAtivas={materiasAtivas}
                progressoSemestre={progressoSemestre}
                totalAlertas={alertasFoco.length}
              />

              {/* Guided Fallback Banner when Curso is not configured or Semestre has no Matérias */}
              {(!state.curso || materiasAtivas.length === 0) && (
                <section
                  aria-label="Primeiros passos"
                  className="rounded-xl bg-white border border-outline-light dark:border-transparent dark:bg-charcoal text-on-offwhite dark:text-on-charcoal p-gutter-lg flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-md"
                >
                  <div className="flex items-start gap-gutter-md min-w-0">
                    <span className="w-10 h-10 shrink-0 rounded-full bg-navy text-on-navy flex items-center justify-center">
                      <MaterialIcon name="auto_awesome" className="text-[20px]" />
                    </span>
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <h2 className="font-title text-title-md text-on-offwhite dark:text-on-charcoal">
                        {!state.curso
                          ? 'Configure seu curso para destravar o painel'
                          : 'Adicione suas matérias deste semestre'}
                      </h2>
                      <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                        {!state.curso
                          ? 'Importe sua Matriz Curricular com IA, cadastre sua primeira matéria ou defina a carga horária do curso.'
                          : 'Importe sua Matriz Curricular com IA ou cadastre manualmente sua primeira matéria para acompanhar faltas, notas e encontros.'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-gutter-sm shrink-0">
                    <Link
                      href="/curso/importar"
                      className="inline-flex items-center gap-1.5 rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-gutter-lg py-gutter-sm font-label text-label-sm hover:opacity-90 transition-opacity duration-state-change ease-state-change"
                    >
                      <MaterialIcon name="auto_awesome" className="text-[16px]" />
                      <span>Importar grade com IA</span>
                    </Link>
                    <Link
                      href="/materias/nova"
                      className="inline-flex items-center gap-1.5 rounded-full bg-offwhite dark:bg-charcoal-elevated text-on-offwhite dark:text-on-charcoal-elevated border border-outline-light dark:border-outline-dark px-gutter-lg py-gutter-sm font-label text-label-sm hover:opacity-90 transition-opacity duration-state-change ease-state-change"
                    >
                      <MaterialIcon name="add" className="text-[16px]" />
                      <span>Cadastrar primeira matéria</span>
                    </Link>
                    {!state.curso && (
                      <Link
                        href="/ajustes"
                        className="inline-flex items-center gap-1.5 rounded-full px-gutter-md py-gutter-sm font-label text-label-sm text-navy dark:text-blue-light underline underline-offset-2 hover:opacity-80 transition-opacity duration-state-change ease-state-change"
                      >
                        Configurar curso
                      </Link>
                    )}
                  </div>
                </section>
              )}

              {/* Asymmetric Bento Grid — Forest · Metrics Top (Mobile: stacked; Desktop: 7-col 2x2 Metrics Left / 5-col Focus Right) */}
              <div className="grid grid-cols-12 gap-gutter-xs items-stretch">
                {/* Left 7 Cols on Desktop / Top on Mobile: 2x2 Asymmetric 5/7 Metrics */}
                <div className="col-span-12 lg:col-span-7 grid grid-cols-12 gap-gutter-xs items-stretch">
                  <DashboardBentoHeader
                    curso={state.curso}
                    progressoCurso={progressoCurso}
                    resumoCR={resumoCR}
                  />

                  <DashboardSuaSemanaCard
                    gradeSemanal={gradeSemanal}
                    ctaHref={
                      materiasAtivas.length === 0
                        ? '/materias/nova'
                        : materiasAtivas.length === 1
                          ? `/materias/${materiasAtivas[0].id}/editar`
                          : '/grade'
                    }
                    className="col-span-7"
                  />
                </div>

                {/* Right 5 Cols on Desktop / Below Metrics on Mobile: Forest Green Focus Card */}
                <div className="col-span-12 lg:col-span-5">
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
              </div>

              {/* Lower Row: Próximas Avaliações + Matérias em Curso */}
              <div className="grid grid-cols-12 gap-gutter-xs items-start">
                <section
                  aria-label="Próximas Avaliações"
                  className="col-span-12 lg:col-span-5 rounded-xl bg-white border border-outline-light dark:border-transparent dark:bg-charcoal text-on-offwhite dark:text-on-charcoal p-gutter-lg flex flex-col justify-between gap-gutter-sm"
                >
                  <header className="flex items-center justify-between gap-2">
                    <h2 className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                      próximas avaliações
                    </h2>
                    <Link
                      href="/grade?tab=agenda"
                      className="font-label text-label-sm text-navy dark:text-blue-light hover:text-blue-mid dark:hover:text-blue-tint transition-colors duration-state-change ease-state-change shrink-0"
                    >
                      ver agenda
                    </Link>
                  </header>

                  {proximasAvaliacoes.length === 0 ? (
                    <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted py-gutter-sm">
                      Nenhuma avaliação ou trabalho futuro agendado neste semestre.
                    </p>
                  ) : (
                    <ul className="flex flex-col divide-y divide-outline-light dark:divide-outline-dark">
                      {proximasAvaliacoes.slice(0, 6).map((item) => (
                        <li key={item.id} data-testid="proxima-avaliacao-item">
                          <Link
                            href={`/materias/${item.materiaId}`}
                            className="py-2 first:pt-0 last:pb-0 flex items-center justify-between gap-2 hover:opacity-80 transition-opacity duration-state-change ease-state-change"
                          >
                            <span className="font-body text-body-md text-on-offwhite dark:text-on-charcoal truncate">
                              {item.titulo} · {item.materiaNome}
                            </span>
                            <span className="font-metric tabular-nums text-metric-sm text-navy dark:text-blue-light shrink-0">
                              {formatarDataDDMM(item.data)}
                            </span>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>

                {/* Matérias em Curso (Quick Overview List) */}
                <DashboardMateriasSection
                  materiasAtivas={materiasAtivas}
                  regrasAprovacao={state.curso?.regrasAprovacao}
                  variant="overview"
                  onExpandir={() => setAbaAtiva('materias')}
                  className="col-span-12 lg:col-span-7"
                />
              </div>
            </section>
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
            className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-30 flex items-center gap-gutter-md rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-gutter-lg py-gutter-md max-w-[calc(100vw-2rem)]"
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
