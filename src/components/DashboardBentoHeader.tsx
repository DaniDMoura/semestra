'use client';

import React from 'react';
import { motion } from 'motion/react';
import { Curso, Materia, Semestre } from '@/domain/types';
import { ProgressoCurso, ResumoCR } from '@/domain/calculations';
import { formatarDataDDMM, formatarHoras, formatarNotaPtBr } from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';

interface DashboardBentoHeaderProps {
  curso: Curso | null;
  semestreAtivo: Semestre | null;
  materiasAtivas: Materia[];
  progressoCurso: ProgressoCurso;
  progressoSemestre: number;
  resumoCR: ResumoCR;
  totalAlertas: number;
}

const AVATAR_TONES = [
  'bg-[#D8E2FF] text-navy',
  'bg-[#B8C6EA] text-navy',
  'bg-[#9DABCD] text-navy',
  'bg-[#22304C] text-[#D8E2FF]',
  'bg-[#394764] text-[#D8E2FF]',
];

export function DashboardBentoHeader({
  curso,
  semestreAtivo,
  materiasAtivas,
  progressoCurso,
  progressoSemestre,
  resumoCR,
  totalAlertas,
}: DashboardBentoHeaderProps) {
  const percentualCurso = Math.max(0, Math.min(100, progressoCurso.percentualConcluido));
  const percentualSem = Math.max(0, Math.min(100, progressoSemestre));
  const cursoNome = curso?.nome ?? 'Meu Curso';

  return (
    <section aria-label="Progresso do Curso" className="flex flex-col gap-gutter-sm">
      {/* Semestre Status Strip */}
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
        className="rounded-2xl bg-[#EEEDE9] text-[#0B0B0D] dark:bg-[#18191C] dark:text-[#F2F1EE] border border-light-outline-variant/40 dark:border-[#2C2E33] px-gutter-lg py-gutter-md flex flex-col gap-gutter-sm"
      >
        <div className="flex flex-wrap items-center justify-between gap-gutter-md">
          <div className="flex flex-col gap-0.5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span className="font-body text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
                Semestre{' '}
                <strong className="font-metric tabular-nums text-[#0B0B0D] dark:text-[#F2F1EE]">
                  {semestreAtivo?.nome ?? '—'}
                </strong>
              </span>
              {semestreAtivo && (
                <span className="font-metric tabular-nums text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
                  · {formatarDataDDMM(semestreAtivo.dataInicio)} a{' '}
                  {formatarDataDDMM(semestreAtivo.dataFim)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <span className="font-title text-title-md text-[#0B0B0D] dark:text-[#F2F1EE] font-metric tabular-nums">
                {progressoSemestre}%
              </span>
              <span className="font-body text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
                concluído ·{' '}
                {totalAlertas === 0
                  ? 'tudo em dia'
                  : `${totalAlertas} ${totalAlertas === 1 ? 'alerta ativo' : 'alertas ativos'}`}
              </span>
            </div>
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
                  className={`w-7 h-7 lg:w-8 lg:h-8 rounded-full border-2 border-[#EEEDE9] dark:border-[#18191C] flex items-center justify-center ${
                    AVATAR_TONES[index % AVATAR_TONES.length]
                  }`}
                >
                  <MaterialIcon name={materia.icone} className="text-[14px] lg:text-[15px]" />
                </span>
              ))}
              {materiasAtivas.length > 5 && (
                <span className="w-7 h-7 lg:w-8 lg:h-8 rounded-full border-2 border-[#EEEDE9] dark:border-[#18191C] bg-navy text-on-navy flex items-center justify-center font-metric tabular-nums text-[10px]">
                  +{materiasAtivas.length - 5}
                </span>
              )}
            </div>
          )}
        </div>

        <div
          role="progressbar"
          aria-label="Progresso temporal do semestre ativo"
          aria-valuenow={progressoSemestre}
          aria-valuemin={0}
          aria-valuemax={100}
          className="w-full h-1.5 rounded-full bg-[#D5D4D0] dark:bg-[#2C2E33] overflow-hidden"
        >
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: `${percentualSem}%` }}
            transition={{ duration: 0.45, ease: [0.2, 0, 0, 1] }}
            className="h-full rounded-full bg-navy dark:bg-[#D8E2FF]"
          />
        </div>
      </motion.div>

      {/* Top Bento Metrics Row: CR Atual, CR Projetado, Progresso do Curso */}
      <div className="grid grid-cols-12 gap-gutter-sm items-stretch">
        {/* Card: CR Atual */}
        <motion.article
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.03, ease: [0.2, 0, 0, 1] }}
          className="col-span-6 lg:col-span-3 rounded-2xl bg-[#EEEDE9] text-[#0B0B0D] dark:bg-[#18191C] dark:text-[#F2F1EE] border border-light-outline-variant/40 dark:border-[#2C2E33] p-gutter-lg flex flex-col justify-between gap-gutter-sm"
        >
          <span className="font-body text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
            CR atual
          </span>
          <div className="flex flex-col gap-1 py-gutter-xs">
            <span className="font-metric tabular-nums text-[32px] lg:text-[36px] leading-[36px] lg:leading-[40px] font-medium text-[#0B0B0D] dark:text-[#F2F1EE]">
              {resumoCR.crAtual !== null ? formatarNotaPtBr(resumoCR.crAtual, 2) : '—'}
            </span>
            <span className="font-body text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
              acumulado
            </span>
          </div>
        </motion.article>

        {/* Card: CR Projetado */}
        <motion.article
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.06, ease: [0.2, 0, 0, 1] }}
          className="col-span-6 lg:col-span-3 rounded-2xl bg-[#EEEDE9] text-[#0B0B0D] dark:bg-[#18191C] dark:text-[#F2F1EE] border border-light-outline-variant/40 dark:border-[#2C2E33] p-gutter-lg flex flex-col justify-between gap-gutter-sm"
        >
          <span className="font-body text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
            CR projetado
          </span>
          <div className="flex flex-col gap-1 py-gutter-xs">
            <div className="flex items-baseline gap-2 flex-wrap">
              <span className="font-metric tabular-nums text-[32px] lg:text-[36px] leading-[36px] lg:leading-[40px] font-medium text-[#0B0B0D] dark:text-[#F2F1EE]">
                {resumoCR.crProjetado !== null ? formatarNotaPtBr(resumoCR.crProjetado, 2) : '—'}
              </span>
              {resumoCR.variacao !== null && (
                <span
                  className={`font-metric tabular-nums text-label-sm rounded-full px-2 py-0.5 ${
                    resumoCR.variacao >= 0
                      ? 'bg-[#D8E2FF] text-navy dark:bg-[#22304C] dark:text-[#D8E2FF]'
                      : 'bg-light-warning-container text-light-on-warning-container dark:bg-dark-warning-container dark:text-dark-on-warning-container'
                  }`}
                >
                  {resumoCR.variacao >= 0 ? '+' : ''}
                  {formatarNotaPtBr(resumoCR.variacao, 2)}
                </span>
              )}
            </div>
            <span className="font-body text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
              com notas atuais
            </span>
          </div>
        </motion.article>

        {/* Card: Progresso do Curso (combinado Matérias + Atividades Complementares) */}
        <motion.article
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22, delay: 0.09, ease: [0.2, 0, 0, 1] }}
          className="col-span-12 lg:col-span-6 rounded-2xl bg-[#EEEDE9] text-[#0B0B0D] dark:bg-[#18191C] dark:text-[#F2F1EE] border border-light-outline-variant/40 dark:border-[#2C2E33] p-gutter-lg flex flex-col justify-between gap-gutter-sm"
        >
          <div className="flex items-start justify-between gap-2">
            <div className="flex flex-col min-w-0">
              <span className="font-body text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
                Progresso do curso
              </span>
              <h2 className="font-title text-title-md text-[#0B0B0D] dark:text-[#F2F1EE] truncate">
                {cursoNome}
              </h2>
            </div>
            <span className="font-metric tabular-nums text-label-sm rounded-full bg-[#D8E2FF] text-navy dark:bg-[#22304C] dark:text-[#D8E2FF] px-2.5 py-0.5 shrink-0">
              {progressoCurso.percentualConcluido}%
            </span>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-metric tabular-nums text-metric-lg text-[#0B0B0D] dark:text-[#F2F1EE]">
                {formatarHoras(progressoCurso.horasConcluidas)} /{' '}
                {formatarHoras(progressoCurso.cargaHorariaTotal)}
              </span>
              <span className="font-metric tabular-nums text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
                Faltam {formatarHoras(progressoCurso.horasFaltantes)}
              </span>
            </div>

            <div
              role="progressbar"
              aria-label="Percentual concluído do curso"
              aria-valuenow={progressoCurso.percentualConcluido}
              aria-valuemin={0}
              aria-valuemax={100}
              className="w-full h-2 rounded-full bg-[#D5D4D0] dark:bg-[#2C2E33] overflow-hidden"
            >
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${percentualCurso}%` }}
                transition={{ duration: 0.45, ease: [0.2, 0, 0, 1] }}
                className="h-full rounded-full bg-navy dark:bg-[#D8E2FF]"
              />
            </div>

            <span className="font-body text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
              {formatarHoras(progressoCurso.horasMaterias)} matérias +{' '}
              {formatarHoras(progressoCurso.horasComplementaresContabilizadas)} compl.
            </span>
          </div>
        </motion.article>
      </div>
    </section>
  );
}
