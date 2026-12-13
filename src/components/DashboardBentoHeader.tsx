'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { Curso, Materia, Semestre } from '@/domain/types';
import { ProgressoCurso, ResumoCR } from '@/domain/calculations';
import { formatarDataDDMM, formatarHoras, formatarNotaPtBr } from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';

interface DashboardStatusStripProps {
  semestreAtivo: Semestre | null;
  materiasAtivas: Materia[];
  progressoSemestre: number;
  totalAlertas: number;
}

interface DashboardBentoHeaderProps {
  curso: Curso | null;
  progressoCurso: ProgressoCurso;
  resumoCR: ResumoCR;
}

const AVATAR_TONES = [
  'bg-blue-tint text-navy',
  'bg-blue-light text-navy',
  'bg-blue-soft text-navy',
  'bg-blue-mid text-blue-tint',
  'bg-blue-slate text-blue-tint',
];

const AVATAR_Z_INDEX = ['z-[5]', 'z-[4]', 'z-[3]', 'z-[2]', 'z-[1]'];

export function DashboardStatusStrip({
  semestreAtivo,
  materiasAtivas,
  progressoSemestre,
  totalAlertas,
}: DashboardStatusStripProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
      className="rounded-full bg-white border border-outline-light dark:border-transparent dark:bg-charcoal text-on-offwhite dark:text-on-charcoal px-gutter-lg lg:px-gutter-xl py-gutter-md flex items-center justify-between gap-gutter-md"
    >
      <div className="flex flex-col lg:flex-row lg:items-center lg:gap-gutter-lg min-w-0">
        <span className="font-body text-body-sm lg:font-title lg:text-title-md text-offwhite-muted dark:text-on-canvas-muted lg:text-on-offwhite lg:dark:text-on-charcoal truncate">
          semestre{' '}
          <span className="font-metric tabular-nums">
            {semestreAtivo?.nome ?? '—'}
          </span>
        </span>
        <span className="font-title text-title-md lg:font-body lg:text-body-sm text-on-offwhite dark:text-on-charcoal lg:text-offwhite-muted lg:dark:text-on-canvas-muted truncate">
          <span className="font-metric tabular-nums">{progressoSemestre}%</span> concluído ·{' '}
          {totalAlertas === 0 ? (
            'tudo em dia'
          ) : (
            <span className="text-danger-light dark:text-danger font-medium">
              {totalAlertas} {totalAlertas === 1 ? 'alerta' : 'alertas'}
            </span>
          )}
          {semestreAtivo && (
            <span className="hidden sm:inline font-metric tabular-nums text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
              {' '}· {formatarDataDDMM(semestreAtivo.dataInicio)} a{' '}
              {formatarDataDDMM(semestreAtivo.dataFim)}
            </span>
          )}
        </span>
      </div>

      {materiasAtivas.length > 0 && (
        <div
          className="flex items-center -space-x-2 shrink-0"
          role="group"
          aria-label={`Ícones das ${materiasAtivas.length} matérias em curso`}
        >
          {materiasAtivas.slice(0, 5).map((materia, index) => (
            <span
              key={materia.id}
              title={materia.nome}
              className={`w-7 h-7 lg:w-8 lg:h-8 rounded-full border-2 border-white dark:border-charcoal flex items-center justify-center ${
                AVATAR_TONES[index % AVATAR_TONES.length]
              } ${AVATAR_Z_INDEX[index] ?? ''}`}
            >
              <MaterialIcon name={materia.icone} className="text-[14px] lg:text-[16px]" />
            </span>
          ))}
          {materiasAtivas.length > 5 && (
            <span className="w-7 h-7 lg:w-8 lg:h-8 rounded-full border-2 border-white dark:border-charcoal bg-navy text-on-navy flex items-center justify-center font-metric tabular-nums text-label-sm">
              +{materiasAtivas.length - 5}
            </span>
          )}
        </div>
      )}
    </motion.div>
  );
}

export function DashboardBentoHeader({
  curso,
  progressoCurso,
  resumoCR,
}: DashboardBentoHeaderProps) {
  const cursoNome = curso?.nome ?? 'Meu Curso';

  return (
    <>
      {/* Card: CR Atual */}
      <motion.article
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay: 0.03, ease: [0.2, 0, 0, 1] }}
        className="col-span-5 rounded-xl bg-white border border-outline-light dark:border-transparent dark:bg-offwhite text-on-offwhite p-gutter-lg flex flex-col justify-between h-full"
      >
        <header>
          <h2 className="font-body text-body-sm text-offwhite-muted">cr atual</h2>
        </header>
        <div className="flex flex-col items-center py-gutter-sm">
          <span className="font-metric text-metric-xl-mobile lg:text-metric-xl tabular-nums text-on-offwhite">
            {resumoCR.crAtual !== null ? formatarNotaPtBr(resumoCR.crAtual, 2) : '—'}
          </span>
          <span className="font-body text-body-sm text-offwhite-muted mt-1 text-center">
            {resumoCR.crAtual !== null
              ? 'acumulado'
              : resumoCR.crProjetado !== null
                ? 'sem matérias concluídas'
                : 'lance a primeira nota para calcular'}
          </span>
        </div>
      </motion.article>

      {/* Card: Progresso do Curso */}
      <motion.article
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay: 0.06, ease: [0.2, 0, 0, 1] }}
        className="col-span-7 rounded-xl bg-white border border-outline-light dark:border-transparent dark:bg-offwhite text-on-offwhite p-gutter-lg flex flex-col justify-between h-full"
      >
        <header className="flex items-center justify-between gap-2">
          <h2 className="font-body text-body-sm text-offwhite-muted truncate">
            progresso do curso
          </h2>
          {curso && progressoCurso.cargaHorariaTotal > 0 && (
            <span className="font-label text-label-sm font-metric tabular-nums bg-blue-tint text-on-blue-tint px-2 py-0.5 rounded-full shrink-0">
              {progressoCurso.percentualConcluido}%
            </span>
          )}
        </header>
        {!curso || progressoCurso.cargaHorariaTotal === 0 ? (
          <div className="flex flex-col items-center py-gutter-sm gap-1">
            <span className="font-metric text-metric-xl-mobile lg:text-metric-xl tabular-nums text-on-offwhite">
              —
            </span>
            <span className="font-body text-body-sm text-offwhite-muted text-center">
              Curso não configurado
            </span>
            <Link
              href="/ajustes"
              className="font-label text-label-sm text-navy underline underline-offset-2 hover:text-blue-mid transition-colors duration-state-change ease-state-change"
            >
              Configurar curso
            </Link>
          </div>
        ) : (
          <div className="flex flex-col items-center py-gutter-sm">
            <span className="sr-only">{cursoNome}</span>
            <span className="sr-only">
              {formatarHoras(progressoCurso.horasConcluidas)} /{' '}
              {formatarHoras(progressoCurso.cargaHorariaTotal)}
            </span>
            <div
              aria-hidden="true"
              className="flex items-baseline justify-center gap-1 flex-wrap"
            >
              <span className="font-metric text-metric-xl-mobile lg:text-metric-xl tabular-nums text-on-offwhite">
                {formatarHoras(progressoCurso.horasConcluidas)}
              </span>
              <span className="font-metric text-metric-sm tabular-nums text-offwhite-muted">
                / {formatarHoras(progressoCurso.cargaHorariaTotal)}
              </span>
            </div>
            <span className="font-body text-body-sm text-offwhite-muted mt-1 text-center">
              {formatarHoras(progressoCurso.horasMaterias)} matérias +{' '}
              {formatarHoras(progressoCurso.horasComplementaresContabilizadas)} compl.
            </span>
            <span className="sr-only">
              Faltam {formatarHoras(progressoCurso.horasFaltantes)}
            </span>
          </div>
        )}
      </motion.article>

      {/* Card: CR Projetado */}
      <motion.article
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay: 0.09, ease: [0.2, 0, 0, 1] }}
        className="col-span-5 rounded-xl bg-white border border-outline-light dark:border-transparent dark:bg-offwhite text-on-offwhite p-gutter-lg flex flex-col justify-between h-full"
      >
        <header>
          <h2 className="font-body text-body-sm text-offwhite-muted">cr projetado</h2>
        </header>
        <div className="flex flex-col items-center py-gutter-sm">
          <span className="font-metric text-metric-xl-mobile lg:text-metric-xl tabular-nums text-on-offwhite">
            {resumoCR.crProjetado !== null ? formatarNotaPtBr(resumoCR.crProjetado, 2) : '—'}
          </span>
          {resumoCR.crProjetado === null ? (
            <span className="font-body text-body-sm text-offwhite-muted mt-1 text-center">
              lance a primeira nota para projetar
            </span>
          ) : resumoCR.variacao !== null ? (
            <span
              className={`font-body text-body-sm mt-1 text-center ${
                resumoCR.variacao < 0 ? 'text-danger-light' : 'text-navy'
              }`}
            >
              <span className="font-metric tabular-nums">
                {resumoCR.variacao >= 0 ? '+' : ''}
                {formatarNotaPtBr(resumoCR.variacao, 2)}
              </span>{' '}
              previsto
            </span>
          ) : (
            <span className="font-body text-body-sm text-navy mt-1 text-center">
              com notas atuais
            </span>
          )}
        </div>
      </motion.article>
    </>
  );
}
