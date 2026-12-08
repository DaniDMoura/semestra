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
      <div className="flex flex-col gap-gutter-md rounded-2xl border border-light-outline-variant/60 dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-surface p-gutter-xl">
        <h1 className="font-headline text-headline-md text-light-on-surface dark:text-nocturne-ink">
          Matéria não encontrada
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-nocturne-muted">
          A matéria solicitada não existe ou foi removida.
        </p>
        <Link
          href="/"
          className="self-start rounded-full bg-navy text-on-navy dark:bg-bento-surface dark:text-bento-ink px-gutter-lg py-2.5 font-label text-label-lg"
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
      {/* Contextual Header */}
      <header className="flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <Link
            href="/"
            aria-label="Voltar ao Início"
            className="w-9 h-9 shrink-0 rounded-full bg-bento-surface dark:bg-nocturne-surface-elevated text-light-on-surface dark:text-nocturne-ink hover:bg-midnight-ice dark:hover:bg-midnight-elevated flex items-center justify-center transition-colors duration-state-change"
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
            className="w-9 h-9 shrink-0 rounded-full bg-bento-surface dark:bg-nocturne-surface-elevated text-light-on-surface dark:text-nocturne-ink hover:bg-midnight-ice dark:hover:bg-midnight-elevated flex items-center justify-center transition-colors duration-state-change"
          >
            <MaterialIcon name="edit" className="text-[18px]" />
          </Link>
        </div>

        <div className="flex items-center gap-gutter-md pt-0.5">
          <span className="w-11 h-11 shrink-0 rounded-full bg-navy text-midnight-ice flex items-center justify-center">
            <MaterialIcon name={materia.icone} className="text-[22px]" />
          </span>
          <div className="flex flex-col gap-0.5 min-w-0">
            <h1 className="font-headline text-headline-md lg:text-headline-lg text-light-on-surface dark:text-nocturne-ink truncate">
              {materia.nome}
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted flex flex-wrap items-center gap-x-2 gap-y-0.5">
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
                    className="underline text-navy dark:text-midnight-accent hover:opacity-80"
                  >
                    Link rápido
                  </a>
                </>
              )}
            </p>
          </div>
        </div>
      </header>

      {/* Asymmetric Status Strip (Stitch v1.1 Nocturne Bento) */}
      <section
        aria-label="Resumo da Matéria"
        className="grid grid-cols-12 gap-gutter-sm items-stretch"
      >
        <article className="col-span-5 rounded-2xl bg-bento-surface text-bento-ink border border-light-outline-variant/40 dark:border-transparent p-gutter-lg flex flex-col justify-between">
          <span className="font-body text-body-sm text-bento-muted">média atual</span>
          <div className="flex flex-col pt-gutter-sm">
            <span className="font-metric text-[32px] leading-[36px] font-medium tabular-nums text-bento-ink">
              {mediaAtual !== null ? formatarNotaPtBr(mediaAtual) : '—'}
            </span>
            <span className="font-body text-body-sm text-navy mt-1">
              meta {formatarNotaPtBr(regras.mediaDireta)}
            </span>
          </div>
        </article>

        <article className="col-span-7 rounded-2xl bg-navy text-on-navy dark:bg-nocturne-surface dark:text-nocturne-ink border border-transparent dark:border-nocturne-border p-gutter-lg flex flex-col justify-between">
          <div className="flex items-center justify-between gap-gutter-xs">
            <span className="font-body text-body-sm text-midnight-accent dark:text-nocturne-muted">
              faltas
            </span>
            <span className="font-label text-label-sm font-metric tabular-nums text-midnight-ice dark:text-midnight-accent">
              {resumoFaltas.percentualConsumido}% / {materia.limiteFaltasPercentual}%
            </span>
          </div>

          <div className="flex flex-col gap-2 pt-gutter-sm">
            <span className="font-metric text-[26px] sm:text-[30px] leading-[34px] font-medium tabular-nums text-on-navy dark:text-nocturne-ink">
              {formatarHoras(resumoFaltas.horasFaltadas)} / {formatarHoras(resumoFaltas.limiteHoras)}
            </span>

            <div
              role="progressbar"
              aria-label="Consumo do limite de faltas"
              aria-valuenow={resumoFaltas.percentualConsumido}
              aria-valuemin={0}
              aria-valuemax={100}
              className="w-full h-1.5 rounded-full bg-midnight-surface dark:bg-nocturne-canvas overflow-hidden"
            >
              <motion.div
                initial={false}
                animate={{ width: `${percentualBarraFaltas}%` }}
                transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}
                className="h-full rounded-full bg-midnight-ice dark:bg-midnight-accent"
              />
            </div>

            <span className="font-body text-body-sm text-midnight-accent dark:text-nocturne-muted">
              {resumoFaltas.estourado
                ? 'Limite estourado'
                : `Restam ${formatarHoras(resumoFaltas.horasRestantes)} (${resumoFaltas.encontrosRestantes} ${resumoFaltas.encontrosRestantes === 1 ? 'encontro' : 'encontros'})`}
            </span>
          </div>
        </article>
      </section>

      {/* Segmented Pill Sub-tabs: Notas | Faltas | Tarefas & Info */}
      <div
        role="tablist"
        aria-label="Seções da Matéria"
        className="grid grid-cols-3 p-1 rounded-full bg-bento-surface dark:bg-nocturne-surface border border-light-outline-variant/50 dark:border-nocturne-border"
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
              className={`relative rounded-full px-gutter-sm py-2 font-label text-label-lg transition-colors duration-state-change ${
                ativa
                  ? 'text-on-navy dark:text-bento-ink'
                  : 'text-bento-muted dark:text-nocturne-ink hover:text-navy dark:hover:text-midnight-accent'
              }`}
            >
              {ativa && (
                <motion.span
                  layoutId="detalhe-materia-tab-indicator"
                  transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                  className="absolute inset-0 rounded-full bg-navy dark:bg-bento-surface"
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
