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
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Grade semanal
            </h2>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Segunda a sábado
            </span>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            {gradeSemanal.map((dia) => {
              const ehHoje = dia.ehHoje;
              return (
                <article
                  key={dia.diaSemana}
                  data-testid={`grade-dia-${dia.diaSemana}`}
                  className={`rounded-2xl p-gutter-lg flex flex-col lg:flex-row lg:items-center gap-gutter-md transition-colors duration-state-change ${
                    ehHoje
                      ? 'bg-navy text-on-navy'
                      : 'bg-[#EEEDE9] text-[#0B0B0D] dark:bg-[#18191C] dark:text-[#F2F1EE] border border-light-outline-variant/40 dark:border-[#2C2E33]'
                  }`}
                >
                  {/* Day header / left timeline column */}
                  <div className="flex items-center justify-between lg:flex-col lg:items-start lg:justify-center lg:w-32 shrink-0 gap-gutter-xs">
                    <div className="flex items-center gap-gutter-sm lg:flex-col lg:items-start lg:gap-1">
                      {ehHoje && (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#22304C] text-on-navy px-2.5 py-0.5 font-label text-label-sm uppercase">
                          <MaterialIcon name="flare" className="text-[13px] text-[#D8E2FF]" />
                          <span>HOJE</span>
                        </span>
                      )}
                      <h2
                        className={`font-title text-title-md ${
                          ehHoje
                            ? 'text-on-navy'
                            : 'text-[#0B0B0D] dark:text-[#F2F1EE]'
                        }`}
                      >
                        {dia.nomeDia}
                      </h2>
                    </div>
                    <span
                      className={`font-metric text-metric-sm tabular-nums ${
                        ehHoje
                          ? 'text-[#B8C6EA]'
                          : 'text-[#59595E] dark:text-[#A1A1A6]'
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
                          ehHoje
                            ? 'text-[#B8C6EA]'
                            : 'text-[#59595E] dark:text-[#A1A1A6]'
                        }`}
                      >
                        Sem encontros neste dia.
                      </p>
                    ) : (
                      <ul
                        className={`grid grid-cols-1 gap-gutter-sm ${
                          dia.blocos.length > 1 ? 'md:grid-cols-2' : ''
                        }`}
                      >
                        {dia.blocos.map((bloco) => (
                          <li key={bloco.encontro.id}>
                            <button
                              type="button"
                              data-testid="grade-bloco"
                              onClick={() => onSelecionarBloco({ dia, bloco })}
                              className={`w-full text-left flex items-center justify-between gap-gutter-sm rounded-xl p-gutter-md transition-colors duration-state-change ${
                                ehHoje
                                  ? 'bg-[#0B1B36] hover:bg-[#22304C] text-on-navy'
                                  : 'bg-light-surface-container-lowest dark:bg-[#0B0B0D] hover:bg-white dark:hover:bg-[#23252A] border border-light-outline-variant/40 dark:border-[#2C2E33]'
                              }`}
                            >
                              <div className="flex items-center gap-gutter-sm min-w-0">
                                <span
                                  className={`w-9 h-9 shrink-0 rounded-full flex items-center justify-center ${
                                    ehHoje
                                      ? 'bg-[#22304C] text-[#D8E2FF]'
                                      : 'bg-[#D8E2FF]/60 dark:bg-[#22304C] text-navy dark:text-[#B8C6EA]'
                                  }`}
                                >
                                  <MaterialIcon name={bloco.materia.icone} className="text-[18px]" />
                                </span>
                                <div className="flex flex-col min-w-0">
                                  <span
                                    className={`font-title text-title-md truncate ${
                                      ehHoje
                                        ? 'text-on-navy'
                                        : 'text-[#0B0B0D] dark:text-[#F2F1EE]'
                                    }`}
                                  >
                                    {bloco.materia.nome}
                                  </span>
                                  <span
                                    className={`font-body text-body-sm truncate ${
                                      ehHoje
                                        ? 'text-[#B8C6EA]'
                                        : 'text-[#59595E] dark:text-[#A1A1A6]'
                                    }`}
                                  >
                                    {bloco.localExibicao}
                                  </span>
                                </div>
                              </div>
                              <div className="flex flex-col items-end shrink-0">
                                <span
                                  className={`font-metric text-metric-sm tabular-nums ${
                                    ehHoje
                                      ? 'text-[#D8E2FF]'
                                      : 'text-navy dark:text-[#B8C6EA]'
                                  }`}
                                >
                                  {bloco.encontro.horarioInicio}
                                </span>
                                <span
                                  className={`font-metric text-body-sm tabular-nums ${
                                    ehHoje
                                      ? 'text-[#B8C6EA]'
                                      : 'text-[#59595E] dark:text-[#A1A1A6]'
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

        {/* Right 4 cols on desktop: Próximas entregas feed (Stitch desktop layout) */}
        <aside
          aria-label="Próximas entregas"
          className="hidden lg:flex lg:col-span-4 flex-col gap-gutter-sm"
        >
          <div className="flex items-center justify-between px-1">
            <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
              Próximas entregas
            </h2>
            <span className="font-metric tabular-nums text-body-sm text-navy dark:text-[#B8C6EA]">
              {proximasEntregas.length}{' '}
              {proximasEntregas.length === 1 ? 'evento' : 'eventos'}
            </span>
          </div>

          {!destaqueEntrega ? (
            <div className="rounded-2xl bg-[#EEEDE9] dark:bg-[#18191C] border border-light-outline-variant/40 dark:border-[#2C2E33] p-gutter-lg">
              <p className="font-body text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
                Nenhuma avaliação, trabalho ou tarefa futura prevista.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-sm">
              <Link
                href={`/materias/${destaqueEntrega.materiaId}`}
                className="rounded-2xl bg-[#EEEDE9] text-[#0B0B0D] dark:bg-[#EEEDE9] dark:text-[#0B0B0D] p-gutter-lg flex items-start justify-between gap-gutter-md hover:bg-white transition-colors duration-state-change border border-light-outline-variant/40"
              >
                <div className="flex flex-col gap-1 min-w-0">
                  {destaqueEntrega.data && (
                    <span className="font-label text-label-sm bg-[#D8E2FF] text-navy px-2.5 py-0.5 rounded-full self-start font-metric tabular-nums">
                      {formatarDataDDMM(destaqueEntrega.data)}
                    </span>
                  )}
                  <span className="font-title text-title-md text-[#0B0B0D] pt-1 truncate">
                    {destaqueEntrega.titulo}
                  </span>
                  <span className="font-body text-body-sm text-[#59595E] truncate">
                    {destaqueEntrega.materiaNome} · {destaqueEntrega.detalhe}
                  </span>
                </div>
                <MaterialIcon name="arrow_forward" className="text-[18px] text-navy shrink-0 mt-1" />
              </Link>

              {demaisEntregas.length > 0 && (
                <div className="rounded-2xl bg-light-surface-container-lowest dark:bg-[#18191C] border border-light-outline-variant/60 dark:border-[#2C2E33] px-gutter-lg py-1 flex flex-col divide-y divide-light-outline-variant/60 dark:divide-[#2C2E33]">
                  {demaisEntregas.map((item) => (
                    <Link
                      key={item.id}
                      href={`/materias/${item.materiaId}`}
                      className="py-3 flex items-center justify-between gap-gutter-sm hover:opacity-80 transition-opacity duration-state-change"
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="font-body text-body-md text-light-on-surface dark:text-[#F2F1EE] truncate">
                          {item.titulo}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-[#A1A1A6] truncate">
                          {item.materiaNome}
                        </span>
                      </div>
                      {item.data && (
                        <span className="font-metric tabular-nums text-metric-sm text-navy dark:text-[#B8C6EA] shrink-0">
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
            className="fixed inset-0 z-30 bg-[#0B0B0D]/60 flex items-end lg:items-center justify-center"
            onClick={() => onSelecionarBloco(null)}
          >
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              transition={SURFACE_TRANSITION}
              className="w-full max-w-md rounded-t-2xl lg:rounded-2xl bg-light-surface-container-lowest dark:bg-[#18191C] border-t lg:border border-light-outline-variant dark:border-[#2C2E33] p-gutter-xl flex flex-col gap-gutter-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-start justify-between gap-gutter-md">
                <div className="flex items-center gap-gutter-md min-w-0">
                  <div className="w-10 h-10 shrink-0 rounded-full bg-[#D8E2FF]/70 dark:bg-[#22304C] flex items-center justify-center text-navy dark:text-[#D8E2FF]">
                    <MaterialIcon name={blocoSelecionado.bloco.materia.icone} className="text-[20px]" />
                  </div>
                  <div className="flex flex-col min-w-0">
                    <h2 className="font-headline text-headline-md text-light-on-surface dark:text-[#F2F1EE] truncate">
                      {blocoSelecionado.bloco.materia.nome}
                    </h2>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-[#A1A1A6]">
                      {blocoSelecionado.dia.nomeDia} ({formatarDataDDMM(blocoSelecionado.dia.dataISO)}) ·{' '}
                      <span className="font-metric tabular-nums">
                        {blocoSelecionado.bloco.encontro.horarioInicio}
                      </span>{' '}
                      ·{' '}
                      <span className="font-metric tabular-nums">
                        {formatarHoras(blocoSelecionado.bloco.encontro.duracaoHoras)}
                      </span>
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-[#A1A1A6]">
                      {blocoSelecionado.bloco.localExibicao}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  aria-label="Fechar painel do encontro"
                  onClick={() => onSelecionarBloco(null)}
                  className="w-9 h-9 shrink-0 rounded-full bg-light-surface-container-high dark:bg-[#23252A] flex items-center justify-center text-light-on-surface-variant dark:text-[#F2F1EE] hover:opacity-80 transition-opacity duration-state-change"
                >
                  <MaterialIcon name="close" className="text-[20px]" />
                </button>
              </div>

              <div className="flex flex-col gap-gutter-sm">
                <Link
                  href={`/materias/${blocoSelecionado.bloco.materia.id}`}
                  onClick={() => onSelecionarBloco(null)}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full bg-navy text-on-navy dark:bg-[#EEEDE9] dark:text-[#0B0B0D] px-gutter-lg py-gutter-md font-label text-label-lg hover:opacity-90 transition-opacity duration-state-change"
                >
                  <MaterialIcon name="menu_book" className="text-[20px]" />
                  <span>Abrir matéria</span>
                </Link>

                <button
                  type="button"
                  onClick={() => void onMarcarFaltaNoBloco()}
                  className="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full border border-light-outline-variant dark:border-[#2C2E33] bg-light-surface dark:bg-[#23252A] px-gutter-lg py-gutter-md font-label text-label-lg text-light-error dark:text-dark-error hover:bg-light-error-container/30 dark:hover:bg-dark-error-container/30 transition-colors duration-state-change"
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
            className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-2.5rem)] max-w-md rounded-full bg-navy text-on-navy dark:bg-[#EEEDE9] dark:text-[#0B0B0D] px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md"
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
