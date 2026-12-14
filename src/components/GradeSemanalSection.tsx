'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { BlocoGrade, DiaGradeSemanal, organizarGradeBento } from '@/domain/agenda';
import { formatarDataDDMM, formatarHoras } from '@/domain/formatters';
import { Materia } from '@/domain/types';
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
  materiasAtivas: Materia[];
  totalEncontrosSemana: number;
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
  materiasAtivas,
  totalEncontrosSemana,
  blocoSelecionado,
  toastFalta,
  onSelecionarBloco,
  onMarcarFaltaNoBloco,
  onDesfazerFalta,
}: GradeSemanalSectionProps) {
  const { diaHoje, paresDias, diaSolo } = useMemo(
    () => organizarGradeBento(gradeSemanal),
    [gradeSemanal],
  );

  function renderCompactDayCard(dia: DiaGradeSemanal, variant: 'offwhite' | 'charcoal') {
    const isCharcoal = variant === 'charcoal';
    const cardClass = isCharcoal
      ? 'bg-offwhite border border-outline-light dark:border-transparent dark:bg-charcoal text-on-offwhite dark:text-on-charcoal'
      : 'bg-white border border-outline-light dark:border-transparent dark:bg-offwhite text-on-offwhite';
    const titleClass = isCharcoal
      ? 'text-on-offwhite dark:text-on-charcoal'
      : 'text-on-offwhite';
    const mutedClass = isCharcoal
      ? 'text-offwhite-muted dark:text-on-canvas-muted'
      : 'text-offwhite-muted';
    const timeClass = isCharcoal
      ? 'text-navy dark:text-blue-light'
      : 'text-navy';
    const dividerClass = isCharcoal
      ? 'divide-outline-light dark:divide-outline-dark'
      : 'divide-outline-light';

    const singleBloco = dia.blocos.length === 1;

    return (
      <article
        key={dia.diaSemana}
        data-testid={`grade-dia-${dia.diaSemana}`}
        className={`rounded-xl p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-sm h-full transition-colors duration-state-change ease-state-change ${cardClass}`}
      >
        <header className="flex items-center justify-between gap-2">
          <h3 className={`font-title text-title-md lowercase ${titleClass}`}>{dia.nomeDia}</h3>
          <span className={`font-metric text-body-sm tabular-nums ${mutedClass}`}>
            {dia.totalHoras > 0 ? formatarHoras(dia.totalHoras) : 'livre'}
          </span>
        </header>

        {dia.blocos.length === 0 ? (
          <p className={`font-body text-body-sm ${mutedClass}`}>Sem encontros neste dia.</p>
        ) : (
          <ul className={`flex flex-col divide-y ${dividerClass}`}>
            {dia.blocos.map((bloco, index) => (
              <li key={bloco.encontro.id} className={index === 0 ? 'pb-2 first:last:pb-0' : 'pt-2 pb-2 last:pb-0'}>
                <button
                  type="button"
                  data-testid="grade-bloco"
                  onClick={() => onSelecionarBloco({ dia, bloco })}
                  className={`w-full text-left flex flex-col gap-0.5 hover:opacity-80 transition-opacity duration-state-change ease-state-change ${
                    singleBloco ? '' : 'lg:flex-row lg:items-baseline lg:justify-between lg:gap-2'
                  }`}
                >
                  <div className="flex flex-col min-w-0">
                    <span
                      className={`font-metric text-metric-sm tabular-nums ${
                        singleBloco ? '' : 'lg:hidden'
                      } ${timeClass}`}
                    >
                      {bloco.encontro.horarioInicio}
                    </span>
                    <span className={`font-body text-body-sm font-medium truncate ${titleClass}`}>
                      {bloco.materia.nome}
                    </span>
                    <span className={`font-body text-body-sm truncate ${mutedClass}`}>
                      {bloco.localExibicao} · {formatarHoras(bloco.encontro.duracaoHoras)}
                    </span>
                  </div>
                  {!singleBloco && (
                    <span
                      className={`hidden lg:inline font-metric text-metric-sm tabular-nums shrink-0 ${timeClass}`}
                    >
                      {bloco.encontro.horarioInicio}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </article>
    );
  }

  return (
    <>
      <section aria-label="Grade Semanal" className="flex flex-col gap-gutter-sm">
        <header className="hidden lg:flex items-center justify-between px-1">
          <h2 className="font-title text-title-md text-on-offwhite dark:text-on-canvas">
            grade semanal
          </h2>
          <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
            segunda a sábado
          </span>
        </header>

        {totalEncontrosSemana === 0 ? (
          <div
            data-testid="grade-empty-state"
            className="rounded-2xl bg-white border border-outline-light dark:border-transparent dark:bg-charcoal text-on-offwhite dark:text-on-charcoal p-gutter-xl flex flex-col gap-gutter-md"
          >
            <div className="flex items-start gap-gutter-md">
              <div className="w-11 h-11 shrink-0 rounded-full bg-blue-tint dark:bg-navy flex items-center justify-center text-navy dark:text-blue-tint">
                <MaterialIcon name="calendar_view_week" className="text-[22px]" />
              </div>
              <div className="flex flex-col gap-1">
                <h3 className="font-title text-title-lg text-on-offwhite dark:text-on-charcoal">
                  {materiasAtivas.length === 0
                    ? 'nenhuma matéria no semestre ativo'
                    : 'nenhum encontro semanal configurado'}
                </h3>
                <p className="font-body text-body-md text-offwhite-muted dark:text-on-canvas-muted">
                  {materiasAtivas.length === 0
                    ? 'Cadastre suas matérias ou importe a matriz curricular com IA para montar sua grade semanal.'
                    : 'Adicione os encontros semanais nas suas matérias para visualizar a semana e marcar faltas rapidamente.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-gutter-sm">
              {materiasAtivas.length === 0 ? (
                <>
                  <Link
                    href="/materias/nova"
                    className="inline-flex items-center gap-gutter-xs rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-gutter-lg py-gutter-sm font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change"
                  >
                    <MaterialIcon name="add" className="text-[18px]" />
                    <span>Adicionar matéria</span>
                  </Link>
                  <Link
                    href="/curso/importar"
                    className="inline-flex items-center gap-gutter-xs rounded-full border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-lg py-gutter-sm font-label text-label-lg text-on-offwhite dark:text-on-charcoal hover:opacity-85 transition-opacity duration-state-change ease-state-change"
                  >
                    <MaterialIcon name="auto_awesome" className="text-[18px]" />
                    <span>Importar matriz com IA</span>
                  </Link>
                </>
              ) : (
                <>
                  <Link
                    href={`/materias/${materiasAtivas[0].id}/editar`}
                    className="inline-flex items-center gap-gutter-xs rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-gutter-lg py-gutter-sm font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change"
                  >
                    <MaterialIcon name="schedule" className="text-[18px]" />
                    <span>Configurar encontros</span>
                  </Link>
                  <Link
                    href="/materias/nova"
                    className="inline-flex items-center gap-gutter-xs rounded-full border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-lg py-gutter-sm font-label text-label-lg text-on-offwhite dark:text-on-charcoal hover:opacity-85 transition-opacity duration-state-change ease-state-change"
                  >
                    <MaterialIcon name="add" className="text-[18px]" />
                    <span>Adicionar matéria</span>
                  </Link>
                </>
              )}
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-xs">
            {/* Forest Green Highlighted Today Card */}
            {diaHoje && (
              <article
                data-testid={`grade-dia-${diaHoje.diaSemana}`}
                className="rounded-2xl bg-navy text-on-navy p-gutter-lg flex flex-col gap-gutter-sm"
              >
                <header className="flex items-center justify-between gap-2">
                  <h3 className="font-title text-title-md text-on-navy lowercase">
                    {diaHoje.nomeDia} · hoje
                  </h3>
                  <span className="font-metric text-body-sm tabular-nums text-blue-light">
                    {diaHoje.totalHoras > 0 ? formatarHoras(diaHoje.totalHoras) : 'livre'}
                  </span>
                </header>

                {diaHoje.blocos.length === 0 ? (
                  <p className="font-body text-body-sm text-blue-light py-1">
                    Sem encontros hoje.
                  </p>
                ) : (
                  <ul
                    className={`grid grid-cols-1 gap-2 ${
                      diaHoje.blocos.length > 1 ? 'lg:grid-cols-2 lg:gap-gutter-xs' : ''
                    }`}
                  >
                    {diaHoje.blocos.map((bloco) => (
                      <li key={bloco.encontro.id}>
                        <button
                          type="button"
                          data-testid="grade-bloco"
                          onClick={() => onSelecionarBloco({ dia: diaHoje, bloco })}
                          className="w-full text-left rounded-xl bg-blue-deep p-3 lg:p-3.5 flex items-center justify-between gap-3 hover:bg-blue-mid transition-colors duration-state-change ease-state-change"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span className="w-9 h-9 rounded-full bg-navy flex items-center justify-center shrink-0 text-blue-tint">
                              <MaterialIcon name={bloco.materia.icone} className="text-[18px]" />
                            </span>
                            <div className="flex flex-col min-w-0">
                              <span className="font-title text-title-md text-on-navy truncate">
                                {bloco.materia.nome}
                              </span>
                              <span className="font-body text-body-sm text-blue-light truncate">
                                {bloco.localExibicao} · {formatarHoras(bloco.encontro.duracaoHoras)}
                              </span>
                            </div>
                          </div>
                          <span className="font-metric text-metric-sm tabular-nums text-blue-tint shrink-0">
                            {bloco.encontro.horarioInicio}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            )}

            {/* 2-Column Bento Day Pairs */}
            {paresDias.map(([diaEsquerda, diaDireita], pairIndex) => (
              <div
                key={`${diaEsquerda.diaSemana}-${diaDireita.diaSemana}`}
                data-testid="grade-bento-pair"
                className="grid grid-cols-2 gap-gutter-xs items-stretch"
              >
                {renderCompactDayCard(diaEsquerda, pairIndex === 0 ? 'offwhite' : 'charcoal')}
                {renderCompactDayCard(diaDireita, 'offwhite')}
              </div>
            ))}

            {/* Full-width Solo Day (e.g. Sábado) */}
            {diaSolo && (
              <article
                data-testid={`grade-dia-${diaSolo.diaSemana}`}
                className="rounded-xl bg-offwhite border border-outline-light dark:border-transparent dark:bg-charcoal text-on-offwhite dark:text-on-charcoal p-gutter-lg flex flex-col gap-gutter-sm"
              >
                <header className="flex items-center justify-between gap-2">
                  <h3 className="font-title text-title-md text-on-offwhite dark:text-on-charcoal lowercase">
                    {diaSolo.nomeDia}
                  </h3>
                  <span className="font-metric text-body-sm tabular-nums text-offwhite-muted dark:text-on-canvas-muted">
                    {diaSolo.totalHoras > 0 ? formatarHoras(diaSolo.totalHoras) : 'livre'}
                  </span>
                </header>

                {diaSolo.blocos.length === 0 ? (
                  <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                    Sem encontros neste dia.
                  </p>
                ) : (
                  <ul className="flex flex-col divide-y divide-outline-light dark:divide-outline-dark">
                    {diaSolo.blocos.map((bloco, index) => (
                      <li
                        key={bloco.encontro.id}
                        className={index === 0 ? 'pb-2 first:last:pb-0' : 'pt-2 pb-2 last:pb-0'}
                      >
                        <button
                          type="button"
                          data-testid="grade-bloco"
                          onClick={() => onSelecionarBloco({ dia: diaSolo, bloco })}
                          className="w-full text-left flex items-center justify-between gap-gutter-md hover:opacity-80 transition-opacity duration-state-change ease-state-change"
                        >
                          <div className="flex flex-col min-w-0">
                            <span className="font-title text-title-md text-on-offwhite dark:text-on-charcoal truncate">
                              {bloco.materia.nome}
                            </span>
                            <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted truncate">
                              {bloco.localExibicao} · {formatarHoras(bloco.encontro.duracaoHoras)}
                            </span>
                          </div>
                          <span className="font-metric text-metric-sm tabular-nums text-navy dark:text-blue-light shrink-0">
                            {bloco.encontro.horarioInicio}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            )}
          </div>
        )}
      </section>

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
                    <MaterialIcon
                      name={blocoSelecionado.bloco.materia.icone}
                      className="text-[20px]"
                    />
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
                  className="w-full inline-flex items-center justify-center gap-gutter-sm rounded-full border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-lg py-gutter-md font-label text-label-lg text-danger-light dark:text-danger hover:bg-light-error-container/30 dark:hover:bg-dark-error-container/30 transition-colors duration-state-change ease-state-change"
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
