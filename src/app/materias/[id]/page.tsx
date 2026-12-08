'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { useSemestra } from '@/context/SemestraProvider';
import { calcularMediaAtual, calcularResumoFaltas } from '@/domain/calculations';
import { REGRAS_APROVACAO_PADRAO } from '@/domain/types';
import {
  classesBadgeSituacao,
  formatarHoras,
  formatarNotaPtBr,
} from '@/domain/formatters';
import { MaterialIcon } from '@/components/MaterialIcon';
import { MateriaNotasTab } from '@/components/MateriaNotasTab';
import { MateriaFaltasTab } from '@/components/MateriaFaltasTab';
import { MateriaTarefasInfoTab } from '@/components/MateriaTarefasInfoTab';

type SubAbaMateria = 'notas' | 'faltas' | 'tarefas';

const TAB_PANEL_TRANSITION = {
  duration: 0.18,
  ease: [0.2, 0, 0, 1] as const,
};

function resolverSubAba(valor: string | null): SubAbaMateria {
  if (valor === 'faltas' || valor === 'tarefas' || valor === 'notas') {
    return valor;
  }
  return 'notas';
}

function DetalheMateriaContent() {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const tabParam = searchParams.get('tab');
  const materiaId = typeof params?.id === 'string' ? params.id : '';
  const { state, loading } = useSemestra();
  const [abaAtiva, setAbaAtiva] = useState<SubAbaMateria>(() => resolverSubAba(tabParam));

  useEffect(() => {
    if (tabParam) {
      setAbaAtiva(resolverSubAba(tabParam));
    }
  }, [tabParam]);

  if (loading) {
    return null;
  }

  const materia = state.materias.find((m) => m.id === materiaId);

  if (!materia) {
    return (
      <div className="flex flex-col gap-gutter-md rounded-2xl border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal p-gutter-xl">
        <h1 className="font-headline text-headline-md text-on-offwhite dark:text-on-charcoal">
          Matéria não encontrada
        </h1>
        <p className="font-body text-body-md text-offwhite-muted dark:text-on-canvas-muted">
          A matéria solicitada não existe ou foi removida.
        </p>
        <Link
          href="/"
          className="self-start rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-gutter-lg py-2.5 font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change"
        >
          Voltar ao Início
        </Link>
      </div>
    );
  }

  const regras = state.curso?.regrasAprovacao ?? REGRAS_APROVACAO_PADRAO;
  const resumoFaltas = calcularResumoFaltas(materia);
  const mediaAtual = calcularMediaAtual(materia, regras);
  const percentualBarraFaltas = Math.min(100, Math.max(0, resumoFaltas.percentualConsumido));

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Contextual Back Header */}
      <header className="flex items-center justify-between gap-gutter-sm">
        <Link
          href="/"
          aria-label="Voltar ao Início"
          className="w-9 h-9 shrink-0 rounded-full bg-offwhite dark:bg-charcoal-elevated text-on-offwhite dark:text-on-charcoal-elevated hover:bg-blue-tint dark:hover:bg-blue-mid flex items-center justify-center transition-colors duration-state-change ease-state-change"
        >
          <MaterialIcon name="arrow_back" className="text-[18px]" />
        </Link>

        <span
          className={`shrink-0 rounded-full px-3 py-1 font-label text-label-sm ${classesBadgeSituacao(materia.situacao)}`}
        >
          {materia.situacao}
        </span>

        <Link
          href={`/materias/${materia.id}/editar`}
          aria-label="Editar matéria"
          className="w-9 h-9 shrink-0 rounded-full bg-offwhite dark:bg-charcoal-elevated text-on-offwhite dark:text-on-charcoal-elevated hover:bg-blue-tint dark:hover:bg-blue-mid flex items-center justify-center transition-colors duration-state-change ease-state-change"
        >
          <MaterialIcon name="edit" className="text-[18px]" />
        </Link>
      </header>

      {/* Midnight Blue Subject Hero with Circular Icon & Asymmetric Metrics */}
      <section className="rounded-2xl bg-navy text-on-navy p-gutter-xl flex flex-col gap-gutter-lg">
        <div className="flex items-center gap-gutter-md">
          <span className="w-11 h-11 shrink-0 rounded-full bg-blue-mid text-blue-tint flex items-center justify-center">
            <MaterialIcon name={materia.icone} className="text-[22px]" />
          </span>
          <div className="flex flex-col gap-0.5 min-w-0">
            <h1 className="font-headline text-headline-md lg:text-headline-lg text-on-navy truncate">
              {materia.nome}
            </h1>
            <p className="font-body text-body-sm text-blue-light flex flex-wrap items-center gap-x-2 gap-y-0.5">
              <span>{formatarHoras(materia.cargaHoraria)}</span>
              {materia.professor && <span>· {materia.professor}</span>}
              {materia.sala && <span>· {materia.sala}</span>}
              {materia.linkRapido && (
                <>
                  <span>·</span>
                  <a
                    href={materia.linkRapido}
                    target="_blank"
                    rel="noreferrer"
                    className="underline text-blue-tint hover:opacity-80"
                  >
                    Link rápido
                  </a>
                </>
              )}
            </p>
          </div>
        </div>

        {/* Asymmetric Status Strip */}
        <section
          aria-label="Resumo da Matéria"
          className="grid grid-cols-12 gap-gutter-sm items-stretch"
        >
          <article className="col-span-5 rounded-xl bg-offwhite text-on-offwhite p-gutter-md flex flex-col justify-between">
            <span className="font-body text-body-sm text-offwhite-muted">média atual</span>
            <div className="flex flex-col pt-gutter-sm">
              <span className="font-metric text-metric-xl-mobile tabular-nums text-navy">
                {mediaAtual !== null ? formatarNotaPtBr(mediaAtual) : '—'}
              </span>
              <span className="font-body text-body-sm text-offwhite-muted mt-1">
                meta {formatarNotaPtBr(regras.mediaDireta)}
              </span>
            </div>
          </article>

          <article className="col-span-7 rounded-xl bg-blue-deep text-on-navy p-gutter-md flex flex-col justify-between">
            <div className="flex items-center justify-between gap-gutter-xs">
              <span className="font-body text-body-sm text-blue-light">faltas</span>
              <span className="font-label text-label-sm font-metric tabular-nums text-blue-tint">
                {resumoFaltas.percentualConsumido}% / {materia.limiteFaltasPercentual}%
              </span>
            </div>

            <div className="flex flex-col gap-2 pt-gutter-sm">
              <span className="font-metric text-metric-lg sm:text-metric-xl-mobile tabular-nums text-on-navy">
                {formatarHoras(resumoFaltas.horasFaltadas)} / {formatarHoras(resumoFaltas.limiteHoras)}
              </span>

              <div
                role="progressbar"
                aria-label="Consumo do limite de faltas"
                aria-valuenow={resumoFaltas.percentualConsumido}
                aria-valuemin={0}
                aria-valuemax={100}
                className="w-full h-1.5 rounded-full bg-navy overflow-hidden"
              >
                <motion.div
                  initial={false}
                  animate={{ width: `${percentualBarraFaltas}%` }}
                  transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}
                  className="h-full rounded-full bg-blue-tint"
                />
              </div>

              <span className="font-body text-body-sm text-blue-light">
                {resumoFaltas.estourado
                  ? 'Limite estourado'
                  : `Restam ${formatarHoras(resumoFaltas.horasRestantes)} (${resumoFaltas.encontrosRestantes} ${resumoFaltas.encontrosRestantes === 1 ? 'encontro' : 'encontros'})`}
              </span>
            </div>
          </article>
        </section>
      </section>

      {/* Segmented Pill Sub-tabs: Notas | Faltas | Tarefas & Info */}
      <div
        role="tablist"
        aria-label="Seções da Matéria"
        className="grid grid-cols-3 p-1 rounded-full bg-offwhite dark:bg-charcoal border border-outline-light dark:border-outline-dark"
      >
        {(
          [
            { id: 'notas', label: 'Notas' },
            { id: 'faltas', label: 'Faltas' },
            { id: 'tarefas', label: 'Tarefas & Info' },
          ] as { id: SubAbaMateria; label: string }[]
        ).map((tab) => {
          const ativa = abaAtiva === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={ativa}
              onClick={() => setAbaAtiva(tab.id)}
              className={`relative rounded-full px-gutter-sm py-2 font-label text-label-lg transition-colors duration-state-change ease-state-change ${
                ativa
                  ? 'text-on-navy dark:text-on-offwhite'
                  : 'text-offwhite-muted dark:text-on-canvas-muted hover:text-on-offwhite dark:hover:text-on-canvas'
              }`}
            >
              {ativa && (
                <motion.span
                  layoutId="detalhe-materia-tab-indicator"
                  transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                  className="absolute inset-0 rounded-full bg-navy dark:bg-offwhite"
                />
              )}
              <span className="relative z-10">{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Conteúdo da sub-aba ativa */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={abaAtiva}
          role="tabpanel"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={TAB_PANEL_TRANSITION}
        >
          {abaAtiva === 'notas' && <MateriaNotasTab materia={materia} />}

          {abaAtiva === 'faltas' && <MateriaFaltasTab materia={materia} />}

          {abaAtiva === 'tarefas' && <MateriaTarefasInfoTab materia={materia} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

export default function DetalheMateriaPage() {
  return (
    <Suspense fallback={null}>
      <DetalheMateriaContent />
    </Suspense>
  );
}
