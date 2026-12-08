'use client';

import React from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { BlocoGrade, DiaGradeSemanal, ItemAgenda } from '@/domain/agenda';
import { formatarDataDDMM, formatarHoras } from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';

export interface BlocoSelecionado {
  dia: DiaGradeSemanal;
  bloco: BlocoGrade;
}

export interface ToastFalta {
  materiaId: string;
  faltaId: string;
  mensagem: string;
}

interface GradeSemanalSectionProps {
  gradeSemanal: DiaGradeSemanal[];
  proximasEntregas: ItemAgenda[];
  blocoSelecionado: BlocoSelecionado | null;
  toastFalta: ToastFalta | null;
  onSelecionarBloco: (selecao: BlocoSelecionado | null) => void;
  onMarcarFaltaNoBloco: () => Promise<void>;
  onDesfazerFalta: () => Promise<void>;
}

const SURFACE_TRANSITION = {
  duration: 0.2,
  ease: [0.2, 0, 0, 1] as const,
};

export function GradeSemanalSection({
  gradeSemanal,
  proximasEntregas,
  blocoSelecionado,
  toastFalta,
  onSelecionarBloco,
  onMarcarFaltaNoBloco,
  onDesfazerFalta,
}: GradeSemanalSectionProps) {
  const destaqueEntrega = proximasEntregas[0] ?? null;
  const demaisEntregas = proximasEntregas.slice(1, 5);

  return (
    <>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left 8 cols on desktop (full width on mobile): Weekly schedule timeline rows */}
        <section
          aria-label="Grade Semanal"
          className="lg:col-span-8 flex flex-col gap-gutter-sm"
        >
          <div className="hidden lg:flex items-center justify-between px-1">
            <h2 className="font-title text-title-md text-on-offwhite dark:text-on-canvas">
              grade semanal
            </h2>
            <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
              segunda a sábado
            </span>
          </div>

          <div className="flex flex-col gap-gutter-xs lg:gap-2">
            {gradeSemanal.map((dia) => {
              const ehHoje = dia.ehHoje;
              return (
                <article
                  key={dia.diaSemana}
                  data-testid={`grade-dia-${dia.diaSemana}`}
                  className={`p-gutter-lg flex flex-col lg:flex-row lg:items-center gap-gutter-sm lg:gap-gutter-lg transition-colors duration-state-change ease-state-change ${
                    ehHoje
                      ? 'rounded-2xl bg-navy text-on-navy'
                      : 'rounded-xl bg-white border border-outline-light dark:border-transparent dark:bg-offwhite text-on-offwhite'
                  }`}
                >
                  {/* Day header / left timeline column */}
                  <div className="flex items-center justify-between lg:flex-col lg:items-start lg:justify-center lg:w-28 shrink-0 gap-gutter-xs">
                    <div className="flex items-center gap-gutter-sm lg:flex-col lg:items-start lg:gap-1">
                      {ehHoje && (
                        <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-mid text-on-blue-mid px-3 py-1">
                          <MaterialIcon name="flare" className="text-[14px] text-blue-tint" />
                          <span className="font-label text-label-sm">HOJE</span>
                        </span>
                      )}
                      <h2
                        className={`font-title text-title-md ${
                          ehHoje ? 'text-on-navy' : 'text-on-offwhite'
                        }`}
                      >
                        {dia.nomeDia}
                      </h2>
                    </div>
                    <span
                      className={`font-metric text-body-sm tabular-nums ${
                        ehHoje ? 'text-blue-light' : 'text-offwhite-muted'
                      }`}
                    >
                      {dia.totalHoras > 0 ? formatarHoras(dia.totalHoras) : 'Livre'}
                    </span>
                  </div>

                  {/* Day meeting blocks */}
                  <div className="flex-1 min-w-0">
                    {dia.blocos.length === 0 ? (
                      <p
                        className={`font-body text-body-sm py-1 ${
                          ehHoje ? 'text-blue-light' : 'text-offwhite-muted'
                        }`}
                      >
                        Sem encontros neste dia.
                      </p>
                    ) : (
                      <ul
                        className={
                          ehHoje
                            ? `flex flex-col divide-y divide-blue-mid lg:divide-y-0 lg:grid lg:gap-gutter-sm ${
                                dia.blocos.length > 1 ? 'lg:grid-cols-2' : 'lg:grid-cols-1'
                              }`
                            : 'flex flex-col divide-y divide-outline-light'
                        }
                      >
                        {dia.blocos.map((bloco) => (
                          <li key={bloco.encontro.id}>
                            <button
                              type="button"
                              data-testid="grade-bloco"
                              onClick={() => onSelecionarBloco({ dia, bloco })}
                              className={`w-full text-left flex items-center justify-between gap-gutter-md transition-colors duration-state-change ease-state-change ${
                                ehHoje
                                  ? 'py-gutter-sm lg:p-3.5 lg:rounded-xl lg:bg-blue-deep hover:bg-blue-mid/60 lg:hover:bg-blue-mid text-on-navy'
                                  : 'py-gutter-sm hover:opacity-80 text-on-offwhite'
                              }`}
                            >
                              <div className="flex items-center gap-gutter-md min-w-0">
                                <span
                                  className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center ${
                                    ehHoje
                                      ? 'bg-blue-deep lg:bg-blue-mid text-blue-tint'
                                      : 'bg-blue-tint text-navy'
                                  }`}
                                >
                                  <MaterialIcon name={bloco.materia.icone} className="text-[18px]" />
                                </span>
                                <div className="flex flex-col min-w-0">
                                  <span
                                    className={`font-title text-title-md truncate ${
                                      ehHoje ? 'text-on-navy' : 'text-on-offwhite'
                                    }`}
                                  >
                                    {bloco.materia.nome}
                                  </span>
                                  <span
                                    className={`font-body text-body-sm truncate ${
                                      ehHoje ? 'text-blue-light' : 'text-offwhite-muted'
                                    }`}
                                  >
                                    {bloco.localExibicao}
                                  </span>
                                </div>
                              </div>
                              <div className="flex flex-col items-end shrink-0">
                                <span
                                  className={`font-metric text-metric-sm tabular-nums ${
                                    ehHoje ? 'text-blue-tint' : 'text-navy'
                                  }`}
                                >
                                  {bloco.encontro.horarioInicio}
                                </span>
                                <span
                                  className={`font-metric text-body-sm tabular-nums ${
                                    ehHoje ? 'text-blue-light' : 'text-offwhite-muted'
                                  }`}
                                >
                                  {formatarHoras(bloco.encontro.duracaoHoras)}
                                </span>
                              </div>
                            </button>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        {/* Right 4 cols on desktop: Próximos trabalhos feed (Stitch desktop layout) */}
        <aside
          aria-label="Próximos trabalhos"
          className="hidden lg:flex lg:col-span-4 flex-col gap-gutter-sm"
        >
          <div className="flex items-center justify-between px-1">
            <h2 className="font-title text-title-md text-on-offwhite dark:text-on-canvas">
              próximos trabalhos
            </h2>
            <span className="font-metric tabular-nums text-body-sm text-navy dark:text-blue-light">
              {proximasEntregas.length}{' '}
              {proximasEntregas.length === 1 ? 'evento' : 'eventos'}
            </span>
          </div>

          {!destaqueEntrega ? (
            <div className="rounded-2xl bg-white border border-outline-light dark:border-outline-dark dark:bg-charcoal p-gutter-lg">
              <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                Nenhuma avaliação, trabalho ou tarefa futura prevista.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-xs">
              <Link
                href={`/materias/${destaqueEntrega.materiaId}`}
                className="rounded-2xl bg-white border border-outline-light dark:border-transparent dark:bg-offwhite text-on-offwhite p-gutter-lg flex items-start justify-between gap-gutter-md hover:bg-offwhite dark:hover:bg-white transition-colors duration-state-change ease-state-change"
              >
                <div className="flex flex-col gap-1 min-w-0">
                  {destaqueEntrega.data && (
                    <span className="font-label text-label-sm bg-blue-tint text-navy px-2.5 py-0.5 rounded-full self-start font-metric tabular-nums">
                      {formatarDataDDMM(destaqueEntrega.data)}
                    </span>
                  )}
                  <span className="font-title text-title-md text-on-offwhite pt-1 truncate">
                    {destaqueEntrega.titulo}
                  </span>
                  <span className="font-body text-body-sm text-offwhite-muted truncate">
                    {destaqueEntrega.materiaNome} · {destaqueEntrega.detalhe}
                  </span>
                </div>
                <MaterialIcon name="arrow_forward" className="text-[18px] text-navy shrink-0 mt-1" />
              </Link>

              {demaisEntregas.length > 0 && (
                <div className="rounded-2xl bg-white border border-outline-light dark:border-transparent dark:bg-charcoal text-on-offwhite dark:text-on-charcoal px-gutter-lg py-1 flex flex-col divide-y divide-outline-light dark:divide-outline-dark">
                  {demaisEntregas.map((item) => (
                    <Link
                      key={item.id}
                      href={`/materias/${item.materiaId}`}
                      className="py-3.5 flex items-center justify-between gap-gutter-sm hover:opacity-80 transition-opacity duration-state-change ease-state-change"
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="font-body text-body-md text-on-offwhite dark:text-on-charcoal truncate">
                          {item.titulo}
                        </span>
                        <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted truncate">
                          {item.materiaNome}
                        </span>
                      </div>
                      {item.data && (
                        <span className="font-metric tabular-nums text-metric-sm text-navy dark:text-blue-light shrink-0">
                          {formatarDataDDMM(item.data)}
                        </span>
                      )}
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </aside>
      </div>

      {/* Quick Action Bottom Sheet / Dialog para Bloco da Grade Semanal */}
      <AnimatePresence>
        {blocoSelecionado && (
          <motion.div
            key="bloco-dialog-backdrop"
            role="dialog"
            aria-modal="true"
            aria-label="Ações do encontro"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="fixed inset-0 z-40 bg-canvas/70 flex items-end lg:items-center justify-center"
            onClick={() => onSelecionarBloco(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={SURFACE_TRANSITION}
              className="w-full max-w-md rounded-t-2xl lg:rounded-2xl bg-white dark:bg-charcoal border-t lg:border border-outline-light dark:border-outline-dark p-gutter-xl flex flex-col gap-gutter-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-gutter-md">
                <div className="flex items-center gap-gutter-md min-w-0">
                  <div className="w-10 h-10 shrink-0 rounded-full bg-blue-tint dark:bg-blue-mid flex items-center justify-center text-navy dark:text-blue-tint">
                    <MaterialIcon name={blocoSelecionado.bloco.materia.icone} className="text-[20px]" />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <h2 className="font-headline text-headline-md text-on-offwhite dark:text-on-charcoal truncate">
                      {blocoSelecionado.bloco.materia.nome}
                    </h2>
                    <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                      {blocoSelecionado.dia.nomeDia} ({formatarDataDDMM(blocoSelecionado.dia.dataISO)}) ·{' '}
                      <span className="font-metric tabular-nums">
                        {blocoSelecionado.bloco.encontro.horarioInicio}
                      </span>{' '}
                      ·{' '}
                      <span className="font-metric tabular-nums">
                        {formatarHoras(blocoSelecionado.bloco.encontro.duracaoHoras)}
                      </span>
                    </span>
                    <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                      {blocoSelecionado.bloco.localExibicao}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  aria-label="Fechar painel do encontro"
                  onClick={() => onSelecionarBloco(null)}
                  className="w-9 h-9 shrink-0 rounded-full bg-offwhite dark:bg-charcoal-elevated flex items-center justify-center text-on-offwhite dark:text-on-charcoal-elevated hover:opacity-80 transition-opacity duration-state-change ease-state-change"
                >
                  <MaterialIcon name="close" className="text-[20px]" />
                </button>
              </div>

              <div className="flex flex-col gap-gutter-sm">
                <Link
                  href={`/materias/${blocoSelecionado.bloco.materia.id}`}
                  onClick={() => onSelecionarBloco(null)}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-gutter-lg py-gutter-md font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change"
                >
                  <MaterialIcon name="menu_book" className="text-[20px]" />
                  <span>Abrir matéria</span>
                </Link>

                <button
                  type="button"
                  onClick={() => void onMarcarFaltaNoBloco()}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-lg py-gutter-md font-label text-label-lg text-light-error dark:text-dark-error hover:bg-light-error-container/30 dark:hover:bg-dark-error-container/30 transition-colors duration-state-change ease-state-change"
                >
                  <MaterialIcon name="event_busy" className="text-[20px]" />
                  <span>Marcar falta neste dia</span>
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast com Desfazer */}
      <AnimatePresence>
        {toastFalta && (
          <motion.div
            key={toastFalta.faltaId}
            role="status"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={SURFACE_TRANSITION}
            className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-40 w-[calc(100%-2.5rem)] max-w-md rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md"
          >
            <span className="font-body text-body-sm">{toastFalta.mensagem}</span>
            <button
              type="button"
              onClick={() => void onDesfazerFalta()}
              className="shrink-0 font-label text-label-lg underline hover:opacity-80"
            >
              Desfazer
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
