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
      <div className="flex flex-col gap-gutter-md rounded-2xl border border-light-outline-variant/60 dark:border-[#2C2E33] bg-light-surface-container-lowest dark:bg-[#18191C] p-gutter-xl">
        <h1 className="font-headline text-headline-md text-light-on-surface dark:text-[#F2F1EE]">
          Matéria não encontrada
        </h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-[#A1A1A6]">
          A matéria solicitada não existe ou foi removida.
        </p>
        <Link
          href="/"
          className="self-start rounded-full bg-navy text-on-navy dark:bg-[#EEEDE9] dark:text-[#0B0B0D] px-gutter-lg py-2.5 font-label text-label-lg"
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
            className="w-9 h-9 shrink-0 rounded-full bg-[#EEEDE9] dark:bg-[#23252A] text-light-on-surface dark:text-[#F2F1EE] hover:bg-[#D8E2FF] dark:hover:bg-[#22304C] flex items-center justify-center transition-colors duration-state-change"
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
            className="w-9 h-9 shrink-0 rounded-full bg-[#EEEDE9] dark:bg-[#23252A] text-light-on-surface dark:text-[#F2F1EE] hover:bg-[#D8E2FF] dark:hover:bg-[#22304C] flex items-center justify-center transition-colors duration-state-change"
          >
            <MaterialIcon name="edit" className="text-[18px]" />
          </Link>
        </div>

        <div className="flex items-center gap-gutter-md pt-0.5">
          <span className="w-11 h-11 shrink-0 rounded-full bg-navy text-[#D8E2FF] flex items-center justify-center">
            <MaterialIcon name={materia.icone} className="text-[22px]" />
          </span>
          <div className="flex flex-col gap-0.5 min-w-0">
            <h1 className="font-headline text-headline-md lg:text-headline-lg text-light-on-surface dark:text-[#F2F1EE] truncate">
              {materia.nome}
            </h1>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-[#A1A1A6] flex flex-wrap items-center gap-x-2 gap-y-0.5">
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
                    className="underline text-navy dark:text-[#B8C6EA] hover:opacity-80"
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
        <article className="col-span-5 rounded-2xl bg-[#EEEDE9] text-[#0B0B0D] border border-light-outline-variant/40 dark:border-transparent p-gutter-lg flex flex-col justify-between">
          <span className="font-body text-body-sm text-[#59595E]">média atual</span>
          <div className="flex flex-col pt-gutter-sm">
            <span className="font-metric text-[32px] leading-[36px] font-medium tabular-nums text-[#0B0B0D]">
              {mediaAtual !== null ? formatarNotaPtBr(mediaAtual) : '—'}
            </span>
            <span className="font-body text-body-sm text-navy mt-1">
              meta {formatarNotaPtBr(regras.mediaDireta)}
            </span>
          </div>
        </article>

        <article className="col-span-7 rounded-2xl bg-navy text-on-navy dark:bg-[#18191C] dark:text-[#F2F1EE] border border-transparent dark:border-[#2C2E33] p-gutter-lg flex flex-col justify-between">
          <div className="flex items-center justify-between gap-gutter-xs">
            <span className="font-body text-body-sm text-[#B8C6EA] dark:text-[#A1A1A6]">
              faltas
            </span>
            <span className="font-label text-label-sm font-metric tabular-nums text-[#D8E2FF] dark:text-[#B8C6EA]">
              {resumoFaltas.percentualConsumido}% / {materia.limiteFaltasPercentual}%
            </span>
          </div>

          <div className="flex flex-col gap-2 pt-gutter-sm">
            <span className="font-metric text-[26px] sm:text-[30px] leading-[34px] font-medium tabular-nums text-on-navy dark:text-[#F2F1EE]">
              {formatarHoras(resumoFaltas.horasFaltadas)} / {formatarHoras(resumoFaltas.limiteHoras)}
            </span>

            <div
              role="progressbar"
              aria-label="Consumo do limite de faltas"
              aria-valuenow={resumoFaltas.percentualConsumido}
              aria-valuemin={0}
              aria-valuemax={100}
              className="w-full h-1.5 rounded-full bg-[#0B1B36] dark:bg-[#0B0B0D] overflow-hidden"
            >
              <motion.div
                initial={false}
                animate={{ width: `${percentualBarraFaltas}%` }}
                transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}
                className="h-full rounded-full bg-[#D8E2FF] dark:bg-[#B8C6EA]"
              />
            </div>

            <span className="font-body text-body-sm text-[#B8C6EA] dark:text-[#A1A1A6]">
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
        className="grid grid-cols-3 p-1 rounded-full bg-[#EEEDE9] dark:bg-[#18191C] border border-light-outline-variant/50 dark:border-[#2C2E33]"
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
                  ? 'text-on-navy dark:text-[#0B0B0D]'
                  : 'text-[#59595E] dark:text-[#F2F1EE] hover:text-navy dark:hover:text-[#B8C6EA]'
              }`}
            >
              {ativa && (
                <motion.span
                  layoutId="detalhe-materia-tab-indicator"
                  transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                  className="absolute inset-0 rounded-full bg-navy dark:bg-[#EEEDE9]"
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
