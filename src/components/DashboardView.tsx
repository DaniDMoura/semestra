'use client';

import React, { useMemo } from 'react';
import Link from 'next/link';
import { useSemestra } from '@/context/SemestraProvider';
import {
  calcularCR,
  calcularMediaAtual,
  calcularProgressoCurso,
  calcularProgressoSemestre,
  calcularResumoFaltas,
  obterAulasDeHoje,
} from '@/domain/calculations';
import {
  classesBadgeSituacao,
  formatarDataCompletaPtBr,
  formatarDataDDMM,
  formatarHoras,
  formatarNotaPtBr,
} from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';

interface DashboardViewProps {
  dataReferencia?: Date;
}

export function DashboardView({ dataReferencia }: DashboardViewProps) {
  const { state, loading, semestreAtivo } = useSemestra();
  const hoje = useMemo(() => dataReferencia ?? new Date(), [dataReferencia]);

  const materiasAtivas = useMemo(
    () => state.materias.filter((m) => m.semestreId === semestreAtivo?.id),
    [state.materias, semestreAtivo?.id],
  );

  const progressoCurso = useMemo(
    () => calcularProgressoCurso(state.curso, state.materias),
    [state.curso, state.materias],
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

  const dataCompleta = useMemo(() => formatarDataCompletaPtBr(hoje), [hoje]);

  if (loading) {
    return null;
  }

  return (
    <div className="flex flex-col gap-section">
      {/* Desktop Page Header */}
      <header className="hidden lg:flex items-baseline justify-between border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
        <h1 className="font-display text-display-lg text-light-on-surface dark:text-dark-on-surface">
          Painel do Semestre
        </h1>
        <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {dataCompleta}
        </span>
      </header>

      {/* Hero Card — Progresso do Curso, CR & Semestre Ativo */}
      <section
        aria-label="Progresso do Curso"
        className="rounded-md bg-navy text-on-navy p-gutter-xl grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg lg:gap-gutter-xl"
      >
        <div className="lg:col-span-5 flex flex-col gap-gutter-md">
          <div className="flex items-start justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs min-w-0">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-primary-container">
                Progresso do Curso
              </span>
              <h2 className="font-headline text-headline-md text-on-navy truncate">
                {state.curso?.nome ?? 'Meu Curso'}
              </h2>
            </div>
            <span className="font-metric text-metric-lg tabular-nums text-on-navy shrink-0">
              {progressoCurso.percentualConcluido}%
            </span>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <div
              role="progressbar"
              aria-label="Percentual concluído do curso"
              aria-valuenow={progressoCurso.percentualConcluido}
              aria-valuemin={0}
              aria-valuemax={100}
              className="w-full h-2 rounded-full bg-navy-muted overflow-hidden"
            >
              <div
                className="h-full rounded-full bg-on-navy transition-[width] duration-surface-enter"
                style={{ width: `${progressoCurso.percentualConcluido}%` }}
              />
            </div>

            <div className="flex items-center justify-between text-body-sm text-light-on-primary-container">
              <span className="font-metric tabular-nums">
                {formatarHoras(progressoCurso.horasConcluidas)} /{' '}
                {formatarHoras(progressoCurso.cargaHorariaTotal)}
              </span>
              <span className="font-metric tabular-nums">
                Faltam {formatarHoras(progressoCurso.horasFaltantes)}
              </span>
            </div>
          </div>
        </div>

        {/* CR Atual & CR Projetado */}
        <div className="lg:col-span-4 border-t lg:border-t-0 lg:border-l border-navy-muted pt-gutter-md lg:pt-0 lg:pl-gutter-xl grid grid-cols-2 gap-gutter-md items-center">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-primary-container">
              CR Atual
            </span>
            <span className="font-metric text-metric-lg tabular-nums text-on-navy">
              {resumoCR.crAtual !== null ? formatarNotaPtBr(resumoCR.crAtual, 2) : '—'}
            </span>
          </div>

          <div className="flex flex-col gap-gutter-xs border-l border-navy-muted pl-gutter-md">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-primary-container">
              CR Projetado
            </span>
            <div className="flex items-baseline gap-gutter-xs flex-wrap">
              <span className="font-metric text-metric-lg tabular-nums text-on-navy">
                {resumoCR.crProjetado !== null ? formatarNotaPtBr(resumoCR.crProjetado, 2) : '—'}
              </span>
              {resumoCR.variacao !== null && (
                <span
                  className={`font-metric text-metric-sm tabular-nums ${
                    resumoCR.variacao >= 0 ? 'text-dark-success' : 'text-dark-warning'
                  }`}
                >
                  {resumoCR.variacao >= 0 ? '+' : ''}
                  {formatarNotaPtBr(resumoCR.variacao, 2)}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-navy-muted pt-gutter-md lg:pt-0 lg:pl-gutter-xl flex flex-col justify-between gap-gutter-sm">
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-primary-container">
                Semestre Ativo
              </span>
              <span className="font-body text-body-sm text-on-navy">
                Semestre{' '}
                <strong className="font-metric tabular-nums">{semestreAtivo?.nome ?? '—'}</strong>
                {semestreAtivo && (
                  <span className="text-light-on-primary-container font-metric tabular-nums">
                    {' '}
                    · {formatarDataDDMM(semestreAtivo.dataInicio)} a{' '}
                    {formatarDataDDMM(semestreAtivo.dataFim)}
                  </span>
                )}
              </span>
            </div>
            <span className="font-metric text-metric-sm tabular-nums text-on-navy shrink-0">
              {progressoSemestre}%
            </span>
          </div>

          <div
            role="progressbar"
            aria-label="Progresso temporal do semestre ativo"
            aria-valuenow={progressoSemestre}
            aria-valuemin={0}
            aria-valuemax={100}
            className="w-full h-1.5 rounded-full bg-navy-muted overflow-hidden"
          >
            <div
              className="h-full rounded-full bg-light-on-primary-container transition-[width] duration-surface-enter"
              style={{ width: `${progressoSemestre}%` }}
            />
          </div>
        </div>
      </section>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-section lg:gap-gutter-xl">
        {/* Aulas de Hoje */}
        <section
          aria-label="Aulas de Hoje"
          className="lg:col-span-5 flex flex-col gap-gutter-md"
        >
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Aulas de Hoje
            </h2>
            <span className="font-metric text-metric-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {aulasDeHoje.length} {aulasDeHoje.length === 1 ? 'encontro' : 'encontros'}
            </span>
          </div>

          {aulasDeHoje.length === 0 ? (
            <div className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col items-center text-center gap-gutter-sm">
              <MaterialIcon
                name="event_available"
                className="text-[28px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
              />
              <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Nenhuma aula agendada para hoje.
              </p>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Aproveite para revisar conteúdos, adiantar trabalhos ou organizar sua agenda.
              </p>
            </div>
          ) : (
            <ul className="flex flex-col gap-gutter-sm">
              {aulasDeHoje.map((aula) => (
                <li key={aula.encontro.id} data-testid="aula-hoje-item">
                  <Link
                    href={`/materias/${aula.materia.id}`}
                    className="flex items-center justify-between gap-gutter-md rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
                  >
                    <div className="flex items-center gap-gutter-md min-w-0">
                      <div className="w-10 h-10 shrink-0 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface flex items-center justify-center text-navy dark:text-dark-primary">
                        <MaterialIcon name={aula.materia.icone} className="text-[20px]" />
                      </div>
                      <div className="flex flex-col min-w-0">
                        <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                          {aula.materia.nome}
                        </span>
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                          <span className="font-metric tabular-nums">
                            {aula.encontro.horarioInicio}
                          </span>{' '}
                          · {aula.localExibicao} ·{' '}
                          <span className="font-metric tabular-nums">
                            {formatarHoras(aula.encontro.duracaoHoras)}
                          </span>
                        </span>
                      </div>
                    </div>
                    <MaterialIcon
                      name="chevron_right"
                      className="text-[20px] shrink-0 text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Minhas Matérias */}
        <section
          aria-label="Minhas Matérias"
          className="lg:col-span-7 flex flex-col gap-gutter-md"
        >
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Minhas Matérias
            </h2>
            <span className="font-metric text-metric-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {materiasAtivas.length} {materiasAtivas.length === 1 ? 'ativa' : 'ativas'}
            </span>
          </div>

          {materiasAtivas.length === 0 ? (
            <div className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <p className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Nenhuma matéria neste semestre
                </p>
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Cadastre suas matérias para acompanhar horários, faltas e notas em um só lugar.
                </p>
              </div>
              <Link
                href="/materias/nova"
                className="inline-flex items-center gap-gutter-xs rounded bg-navy text-on-navy px-gutter-lg py-gutter-sm font-label text-label-lg hover:bg-light-primary transition-colors duration-state-change"
              >
                <MaterialIcon name="add" className="text-[18px]" />
                <span>Cadastrar primeira matéria</span>
              </Link>
            </div>
          ) : (
            <ul className="flex flex-col gap-gutter-sm">
              {materiasAtivas.map((materia) => {
                const resumoFaltas = calcularResumoFaltas(materia);
                const mediaAtual = calcularMediaAtual(materia, state.curso?.regrasAprovacao);
                const faltasCriticas =
                  resumoFaltas.estourado ||
                  resumoFaltas.percentualConsumido >= 75 ||
                  resumoFaltas.encontrosRestantes <= 1;

                return (
                  <li key={materia.id}>
                    <Link
                      href={`/materias/${materia.id}`}
                      className="flex flex-col gap-gutter-sm rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
                    >
                      <div className="flex items-start justify-between gap-gutter-sm">
                        <div className="flex items-center gap-gutter-md min-w-0">
                          <div className="w-10 h-10 shrink-0 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface flex items-center justify-center text-navy dark:text-dark-primary">
                            <MaterialIcon name={materia.icone} className="text-[20px]" />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                              {materia.nome}
                            </span>
                            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                              {formatarHoras(materia.cargaHoraria)}
                              {materia.professor ? ` · ${materia.professor}` : ''}
                            </span>
                          </div>
                        </div>

                        <span
                          className={`shrink-0 rounded-full px-gutter-sm py-gutter-xs font-label text-label-sm ${classesBadgeSituacao(materia.situacao)}`}
                        >
                          {materia.situacao}
                        </span>
                      </div>

                      <div className="flex items-center justify-between gap-gutter-sm border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 pt-gutter-sm">
                        <span
                          className={`font-body text-body-sm ${
                            resumoFaltas.estourado
                              ? 'text-light-error dark:text-dark-error font-bold'
                              : faltasCriticas
                                ? 'text-light-warning dark:text-dark-warning font-bold'
                                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                          }`}
                        >
                          {resumoFaltas.estourado
                            ? `Limite estourado (${formatarHoras(resumoFaltas.horasFaltadas)} / ${formatarHoras(resumoFaltas.limiteHoras)})`
                            : `Faltas: ${formatarHoras(resumoFaltas.horasFaltadas)} / ${formatarHoras(resumoFaltas.limiteHoras)} · Restam ${formatarHoras(resumoFaltas.horasRestantes)}`}
                        </span>

                        <span className="font-metric text-metric-sm tabular-nums text-light-on-surface dark:text-dark-on-surface shrink-0">
                          {mediaAtual !== null ? `Média ${formatarNotaPtBr(mediaAtual)}` : 'Sem notas'}
                        </span>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
