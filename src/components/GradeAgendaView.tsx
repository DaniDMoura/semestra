'use client';

import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useSemestra } from '@/context/SemestraProvider';
import {
  agruparItensAgenda,
  construirGradeSemanal,
  construirItensAgenda,
} from '@/domain/agenda';
import { formatarDataDDMM, formatarHoras } from '@/domain/formatters';
import {
  BlocoSelecionado,
  GradeSemanalSection,
  ToastFalta,
} from './GradeSemanalSection';
import { AgendaSection } from './AgendaSection';

type AbaGradeAgenda = 'grade' | 'agenda';

interface GradeAgendaViewProps {
  dataReferencia?: Date;
  abaInicial?: AbaGradeAgenda;
  abrirNovaTarefaInicial?: boolean;
}

const TAB_PANEL_TRANSITION = {
  duration: 0.18,
  ease: [0.2, 0, 0, 1] as const,
};

export function GradeAgendaView({
  dataReferencia,
  abaInicial = 'grade',
  abrirNovaTarefaInicial = false,
}: GradeAgendaViewProps) {
  const {
    state,
    loading,
    semestreAtivo,
    adicionarTarefa,
    alternarTarefa,
    excluirTarefa,
    salvarAvaliacao,
    registrarFalta,
    removerFalta,
  } = useSemestra();

  const hoje = useMemo(() => dataReferencia ?? new Date(), [dataReferencia]);
  const [abaAtiva, setAbaAtiva] = useState<AbaGradeAgenda>(abaInicial);
  const [blocoSelecionado, setBlocoSelecionado] = useState<BlocoSelecionado | null>(null);
  const [toastFalta, setToastFalta] = useState<ToastFalta | null>(null);

  const materiasAtivas = useMemo(
    () => state.materias.filter((m) => m.semestreId === semestreAtivo?.id),
    [state.materias, semestreAtivo?.id],
  );

  const gradeSemanal = useMemo(
    () => construirGradeSemanal(state.materias, semestreAtivo?.id, hoje),
    [state.materias, semestreAtivo?.id, hoje],
  );

  const totalEncontrosSemana = useMemo(
    () => gradeSemanal.reduce((acc, dia) => acc + dia.blocos.length, 0),
    [gradeSemanal],
  );

  const itensAgenda = useMemo(
    () => construirItensAgenda(state.materias, semestreAtivo?.id),
    [state.materias, semestreAtivo?.id],
  );

  const gruposAgenda = useMemo(
    () => agruparItensAgenda(itensAgenda, hoje),
    [itensAgenda, hoje],
  );

  const proximasEntregas = useMemo(
    () => [
      ...gruposAgenda.estaSemana,
      ...gruposAgenda.proximaSemana,
      ...gruposAgenda.depois,
    ],
    [gruposAgenda],
  );

  if (loading) {
    return null;
  }

  async function handleMarcarFaltaNoBloco() {
    if (!blocoSelecionado) return;
    const { dia, bloco } = blocoSelecionado;
    const { falta } = await registrarFalta(bloco.materia.id, {
      data: dia.dataISO,
      horas: bloco.encontro.duracaoHoras,
      encontroId: bloco.encontro.id,
    });
    setBlocoSelecionado(null);
    setToastFalta({
      materiaId: bloco.materia.id,
      faltaId: falta.id,
      mensagem: `Falta de ${formatarHoras(bloco.encontro.duracaoHoras)} registrada em ${bloco.materia.nome} (${formatarDataDDMM(dia.dataISO)}).`,
    });
  }

  async function handleDesfazerFalta() {
    if (!toastFalta) return;
    const alvo = toastFalta;
    setToastFalta(null);
    await removerFalta(alvo.materiaId, alvo.faltaId);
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
      {/* Header + Segmented Pill Switcher */}
      <header className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-gutter-md border-b border-light-outline-variant/60 dark:border-nocturne-border pb-gutter-md">
        <div className="flex flex-col gap-0.5">
          {subtituloHeader && (
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted">
              {subtituloHeader}
            </span>
          )}
          <div className="flex items-baseline justify-between lg:justify-start lg:gap-gutter-md">
            <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-light-on-surface dark:text-nocturne-ink">
              Grade &amp; Agenda
            </h1>
            <span className="lg:hidden font-metric text-metric-sm tabular-nums text-light-on-surface-variant dark:text-nocturne-muted">
              {abaAtiva === 'grade' ? 'Seg – Sáb' : semestreAtivo?.nome ?? ''}
            </span>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-gutter-sm">
          <span className="hidden lg:inline-flex items-center rounded-full bg-bento-surface dark:bg-nocturne-surface border border-light-outline-variant/40 dark:border-nocturne-border text-navy dark:text-midnight-accent px-4 py-1.5 font-label text-label-sm font-metric tabular-nums">
            {totalEncontrosSemana}{' '}
            {totalEncontrosSemana === 1 ? 'encontro semanal' : 'encontros semanais'} ·{' '}
            {materiasAtivas.length}{' '}
            {materiasAtivas.length === 1 ? 'matéria' : 'matérias'}
          </span>

          <div
            role="tablist"
            aria-label="Visualização de Grade e Agenda"
            className="grid grid-cols-2 lg:w-72 p-1 rounded-full bg-bento-surface dark:bg-nocturne-surface border border-light-outline-variant/50 dark:border-nocturne-border"
          >
            {(
              [
                { id: 'grade', label: 'Grade Semanal' },
                { id: 'agenda', label: 'Agenda' },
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
                      layoutId="grade-agenda-tab-indicator"
                      transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                      className="absolute inset-0 rounded-full bg-navy dark:bg-bento-surface"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Tab Panels with subtle motion transitions */}
      <AnimatePresence mode="wait" initial={false}>
        {abaAtiva === 'grade' ? (
          <motion.div
            key="panel-grade"
            id="panel-grade"
            role="tabpanel"
            aria-labelledby="tab-grade"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={TAB_PANEL_TRANSITION}
          >
            <GradeSemanalSection
              gradeSemanal={gradeSemanal}
              proximasEntregas={proximasEntregas}
              blocoSelecionado={blocoSelecionado}
              toastFalta={toastFalta}
              onSelecionarBloco={setBlocoSelecionado}
              onMarcarFaltaNoBloco={handleMarcarFaltaNoBloco}
              onDesfazerFalta={handleDesfazerFalta}
            />
          </motion.div>
        ) : (
          <motion.div
            key="panel-agenda"
            id="panel-agenda"
            role="tabpanel"
            aria-labelledby="tab-agenda"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={TAB_PANEL_TRANSITION}
          >
            <AgendaSection
              hoje={hoje}
              semestreAtivo={semestreAtivo}
              materias={state.materias}
              materiasAtivas={materiasAtivas}
              itensAgenda={itensAgenda}
              gruposAgenda={gruposAgenda}
              abrirNovaTarefaInicial={abrirNovaTarefaInicial}
              onAdicionarTarefa={adicionarTarefa}
              onAlternarTarefa={alternarTarefa}
              onExcluirTarefa={excluirTarefa}
              onSalvarAvaliacao={salvarAvaliacao}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
