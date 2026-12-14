'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useSearchParams } from 'next/navigation';
import { AnimatePresence, motion } from 'motion/react';
import { useSemestra } from '@/context/SemestraProvider';
import { calcularMediaAtual, calcularResumoFaltas } from '@/domain/calculations';
import { formatarDataIsoLocal, ordenarFaltasRecentes } from '@/domain/faltas';
import { REGRAS_APROVACAO_PADRAO } from '@/domain/types';
import {
  classesTextoSituacao,
  formatarHoras,
  formatarNotaPtBr,
  formatarResumoEncontros,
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
  const { state, loading, registrarFalta, removerFalta } = useSemestra();
  const [abaAtiva, setAbaAtiva] = useState<SubAbaMateria>(() => resolverSubAba(tabParam));
  const [salvandoFaltaRapida, setSalvandoFaltaRapida] = useState(false);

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
  const resumoEncontros = formatarResumoEncontros(materia.encontros);

  const encontroPadrao =
    materia.encontros.length > 0
      ? [...materia.encontros].sort((a, b) => a.duracaoHoras - b.duracaoHoras)[0]
      : null;
  const passoHoras = encontroPadrao ? encontroPadrao.duracaoHoras : 2;
  const faltasRecentes = ordenarFaltasRecentes(materia.faltas);
  const ultimaFalta = faltasRecentes[0] ?? null;

  async function handleAdicionarFaltaRapida() {
    if (!materia || salvandoFaltaRapida) return;
    setSalvandoFaltaRapida(true);
    try {
      await registrarFalta(materia.id, {
        data: formatarDataIsoLocal(new Date()),
        horas: passoHoras,
        encontroId: encontroPadrao?.id,
      });
    } finally {
      setSalvandoFaltaRapida(false);
    }
  }

  async function handleRemoverUltimaFalta() {
    if (!materia || !ultimaFalta || salvandoFaltaRapida) return;
    setSalvandoFaltaRapida(true);
    try {
      await removerFalta(materia.id, ultimaFalta.id);
    } finally {
      setSalvandoFaltaRapida(false);
    }
  }

  const metadados = [
    resumoEncontros,
    materia.sala || null,
    formatarHoras(materia.cargaHoraria),
  ].filter(Boolean) as string[];

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Contextual Header + Open Subject Identity on Canvas */}
      <header className="flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-gutter-sm">
          <Link
            href="/"
            aria-label="Voltar ao Início"
            className="w-9 h-9 shrink-0 rounded-full bg-white border border-outline-light dark:border-transparent dark:bg-charcoal-elevated text-on-offwhite dark:text-on-charcoal-elevated hover:bg-blue-tint dark:hover:bg-blue-mid flex items-center justify-center transition-colors duration-state-change ease-state-change"
          >
            <MaterialIcon name="arrow_back" className="text-[18px]" />
          </Link>

          <span className={`font-label text-label-sm ${classesTextoSituacao(materia.situacao)}`}>
            {materia.situacao}
          </span>

          <Link
            href={`/materias/${materia.id}/editar`}
            aria-label="Editar matéria"
            className="w-9 h-9 shrink-0 rounded-full bg-white border border-outline-light dark:border-transparent dark:bg-charcoal-elevated text-on-offwhite dark:text-on-charcoal-elevated hover:bg-blue-tint dark:hover:bg-blue-mid flex items-center justify-center transition-colors duration-state-change ease-state-change"
          >
            <MaterialIcon name="edit" className="text-[18px]" />
          </Link>
        </div>

        <div className="flex items-center gap-gutter-md pt-1">
          <span className="w-11 h-11 shrink-0 rounded-full bg-navy text-blue-tint flex items-center justify-center">
            <MaterialIcon name={materia.icone} className="text-[22px]" />
          </span>
          <div className="flex flex-col gap-0.5 min-w-0">
            <h1 className="font-headline text-headline-lg text-on-offwhite dark:text-on-canvas truncate">
              {materia.nome}
            </h1>
            <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
              <span>{metadados.join(' · ')}</span>
              {materia.linkRapido && (
                <>
                  <span>·</span>
                  <a
                    href={materia.linkRapido}
                    target="_blank"
                    rel="noreferrer"
                    className="underline text-navy dark:text-blue-light hover:opacity-80"
                  >
                    Link rápido
                  </a>
                </>
              )}
            </p>
          </div>
        </div>
      </header>

      {/* Asymmetric 5/7 Status Strip directly on Canvas */}
      <section
        aria-label="Resumo da Matéria"
        className="grid grid-cols-12 gap-gutter-sm items-stretch"
      >
        <article className="col-span-5 rounded-2xl bg-white border border-outline-light dark:border-transparent dark:bg-offwhite text-on-offwhite p-gutter-lg flex flex-col justify-between">
          <span className="font-body text-body-sm text-offwhite-muted">média atual</span>
          <div className="flex flex-col pt-gutter-sm">
            <span className="font-metric text-metric-xl-mobile tabular-nums text-on-offwhite">
              {mediaAtual !== null ? formatarNotaPtBr(mediaAtual) : '—'}
            </span>
            <span className="font-body text-body-sm text-navy mt-1">
              meta {formatarNotaPtBr(regras.mediaDireta)}
            </span>
          </div>
        </article>

        <article className="col-span-7 rounded-2xl bg-offwhite border border-outline-light dark:border-transparent dark:bg-charcoal text-on-offwhite dark:text-on-charcoal p-gutter-lg flex flex-col justify-between">
          <div className="flex items-center justify-between gap-gutter-xs">
            <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
              faltas
            </span>
            <span className="font-label text-label-sm font-metric tabular-nums text-navy dark:text-blue-light">
              {resumoFaltas.percentualConsumido}% / {materia.limiteFaltasPercentual}%
            </span>
          </div>

          <div className="flex flex-col gap-2 pt-gutter-sm">
            <span className="font-metric text-metric-lg sm:text-metric-xl-mobile tabular-nums text-on-offwhite dark:text-on-charcoal">
              {formatarHoras(resumoFaltas.horasFaltadas)} / {formatarHoras(resumoFaltas.limiteHoras)}
            </span>

            <div
              role="progressbar"
              aria-label="Consumo do limite de faltas"
              aria-valuenow={resumoFaltas.percentualConsumido}
              aria-valuemin={0}
              aria-valuemax={100}
              className="w-full h-1.5 rounded-full bg-bar-inactive dark:bg-canvas overflow-hidden"
            >
              <motion.div
                initial={false}
                animate={{ width: `${percentualBarraFaltas}%` }}
                transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}
                className={`h-full rounded-full ${
                  resumoFaltas.estourado
                    ? 'bg-danger-light dark:bg-danger'
                    : 'bg-navy dark:bg-blue-light'
                }`}
              />
            </div>

            <span
              className={`font-body text-body-sm ${
                resumoFaltas.estourado
                  ? 'text-danger-light dark:text-danger font-medium'
                  : 'text-offwhite-muted dark:text-on-canvas-muted'
              }`}
            >
              {resumoFaltas.estourado
                ? 'Limite estourado'
                : `Restam ${formatarHoras(resumoFaltas.horasRestantes)} (${resumoFaltas.encontrosRestantes} ${resumoFaltas.encontrosRestantes === 1 ? 'encontro' : 'encontros'})`}
            </span>
          </div>
        </article>
      </section>

      {/* Tactile Forest Green Quick-Absence Pill */}
      <section
        aria-label="Registro rápido de falta"
        className="rounded-full bg-navy text-on-navy px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md"
      >
        <div className="flex flex-col min-w-0">
          <span className="font-title text-title-md text-on-navy">registrar falta</span>
          <span className="font-body text-body-sm text-blue-light">
            {encontroPadrao
              ? `1 encontro = ${formatarHoras(passoHoras)}`
              : `incremento de ${formatarHoras(passoHoras)}`}
          </span>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={!ultimaFalta || salvandoFaltaRapida}
            onClick={handleRemoverUltimaFalta}
            aria-label="Desfazer última falta"
            className="w-10 h-10 rounded-full bg-blue-deep text-blue-tint flex items-center justify-center hover:bg-blue-mid disabled:opacity-40 disabled:cursor-not-allowed transition-colors duration-state-change ease-state-change"
          >
            <MaterialIcon name="remove" className="text-[18px]" />
          </button>
          <button
            type="button"
            disabled={salvandoFaltaRapida}
            onClick={handleAdicionarFaltaRapida}
            aria-label={`Registrar falta de ${formatarHoras(passoHoras)}`}
            className="w-10 h-10 rounded-full bg-offwhite text-on-offwhite flex items-center justify-center hover:bg-white disabled:opacity-50 transition-colors duration-state-change ease-state-change"
          >
            <MaterialIcon name="add" className="text-[18px]" />
          </button>
        </div>
      </section>

      {/* Segmented Pill Sub-tabs: Notas | Faltas | Tarefas & Info */}
      <div
        role="tablist"
        aria-label="Seções da Matéria"
        className="grid grid-cols-3 p-1 rounded-full bg-white border border-outline-light dark:border-transparent dark:bg-charcoal"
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
