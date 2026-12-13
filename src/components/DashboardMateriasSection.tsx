'use client';

import React from 'react';
import Link from 'next/link';
import { Materia, RegrasAprovacao } from '@/domain/types';
import { calcularMediaAtual, calcularResumoFaltas } from '@/domain/calculations';
import { formatarHoras, formatarNotaPtBr } from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';

interface DashboardMateriasSectionProps {
  materiasAtivas: Materia[];
  regrasAprovacao?: RegrasAprovacao;
  variant: 'overview' | 'expanded';
  onExpandir?: () => void;
  className?: string;
}

const ICON_BADGE_TONES = [
  'bg-navy text-on-navy',
  'bg-blue-mid text-on-blue-mid',
  'bg-blue-slate text-on-blue-slate',
];

const OVERVIEW_ICON_TONES = [
  'text-navy dark:text-blue-tint',
  'text-blue-mid dark:text-blue-light',
  'text-blue-slate dark:text-blue-soft',
];

export function DashboardMateriasSection({
  materiasAtivas,
  regrasAprovacao,
  variant,
  onExpandir,
  className = '',
}: DashboardMateriasSectionProps) {
  if (materiasAtivas.length === 0) {
    return (
      <section aria-label="Minhas Matérias" className={`flex flex-col gap-gutter-sm ${className}`}>
        <div className="rounded-xl bg-white border border-outline-light dark:border-transparent dark:bg-charcoal text-on-offwhite dark:text-on-charcoal p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <p className="font-title text-title-md text-on-offwhite dark:text-on-charcoal">
              Nenhuma matéria neste semestre
            </p>
            <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
              Cadastre suas matérias para acompanhar encontros, faltas e notas em um só lugar.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-gutter-sm">
            <Link
              href="/materias/nova"
              className="inline-flex items-center gap-gutter-xs rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-gutter-lg py-gutter-sm font-label text-label-lg hover:opacity-90 transition-opacity duration-state-change ease-state-change"
            >
              <MaterialIcon name="add" className="text-[18px]" />
              <span>Cadastrar primeira matéria</span>
            </Link>
            <Link
              href="/curso/importar"
              className="inline-flex items-center gap-gutter-xs rounded-full bg-offwhite dark:bg-charcoal-elevated text-on-offwhite dark:text-on-charcoal-elevated border border-outline-light dark:border-outline-dark px-gutter-lg py-gutter-sm font-label text-label-lg hover:opacity-90 transition-opacity duration-state-change ease-state-change"
            >
              <MaterialIcon name="auto_awesome" className="text-[18px]" />
              <span>Importar grade com IA</span>
            </Link>
          </div>
        </div>
      </section>
    );
  }

  if (variant === 'expanded') {
    return (
      <section aria-label="Minhas Matérias" className={`flex flex-col gap-gutter-xs ${className}`}>
        <ul className="grid grid-cols-1 lg:grid-cols-2 gap-gutter-xs lg:gap-gutter-md">
          {materiasAtivas.map((materia, index) => {
            const resumoFaltas = calcularResumoFaltas(materia);
            const mediaAtual = calcularMediaAtual(materia, regrasAprovacao);
            const subtituloFaltas = resumoFaltas.estourado
              ? `Limite estourado (${formatarHoras(resumoFaltas.horasFaltadas)} / ${formatarHoras(resumoFaltas.limiteHoras)})`
              : `${formatarHoras(resumoFaltas.horasFaltadas)} / ${formatarHoras(resumoFaltas.limiteHoras)} · restam ${formatarHoras(resumoFaltas.horasRestantes)}`;

            const emRisco =
              resumoFaltas.estourado ||
              materia.situacao === 'Em VS' ||
              materia.situacao === 'Reprovado por nota' ||
              materia.situacao === 'Reprovado por falta';

            return (
              <li key={materia.id}>
                <Link
                  href={`/materias/${materia.id}`}
                  className="rounded-xl bg-white border border-outline-light dark:border-transparent dark:bg-offwhite text-on-offwhite p-gutter-lg flex items-center justify-between gap-gutter-md hover:bg-offwhite dark:hover:bg-white transition-colors duration-state-change ease-state-change"
                >
                  <div className="flex items-center gap-gutter-md min-w-0">
                    <span
                      className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                        ICON_BADGE_TONES[index % ICON_BADGE_TONES.length]
                      }`}
                    >
                      <MaterialIcon name={materia.icone} className="text-[20px]" />
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-title-md text-on-offwhite truncate">
                        {materia.nome}
                      </span>
                      <span
                        className={`font-body text-body-sm truncate ${
                          emRisco ? 'text-danger-light font-medium' : 'text-offwhite-muted'
                        }`}
                      >
                        {subtituloFaltas} · {materia.situacao}
                      </span>
                    </div>
                  </div>

                  <span
                    className={`font-metric text-metric-lg tabular-nums shrink-0 ${
                      emRisco ? 'text-danger-light' : 'text-navy'
                    }`}
                  >
                    {mediaAtual !== null ? formatarNotaPtBr(mediaAtual) : '—'}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    );
  }

  // Overview compact charcoal list (matches inicio-desktop.html "matérias em curso")
  return (
    <section
      aria-label="Minhas Matérias"
      className={`rounded-xl bg-white border border-outline-light dark:border-transparent dark:bg-charcoal text-on-offwhite dark:text-on-charcoal px-gutter-lg py-gutter-md flex flex-col gap-gutter-xs ${className}`}
    >
      <header className="flex items-center justify-between gap-gutter-sm">
        <h2 className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
          matérias em curso ·{' '}
          <span className="font-metric tabular-nums">
            {materiasAtivas.length} {materiasAtivas.length === 1 ? 'ativa' : 'ativas'}
          </span>
        </h2>

        {onExpandir && (
          <button
            type="button"
            onClick={onExpandir}
            className="font-label text-label-sm text-navy dark:text-blue-light hover:text-blue-mid dark:hover:text-blue-tint transition-colors duration-state-change ease-state-change shrink-0"
          >
            expandir
          </button>
        )}
      </header>

      <ul className="flex flex-col divide-y divide-outline-light dark:divide-outline-dark">
        {materiasAtivas.map((materia, index) => {
          const resumoFaltas = calcularResumoFaltas(materia);
          const mediaAtual = calcularMediaAtual(materia, regrasAprovacao);
          const faltasTexto = resumoFaltas.estourado
            ? `${formatarHoras(resumoFaltas.horasFaltadas)} / ${formatarHoras(resumoFaltas.limiteHoras)} · estourado`
            : `${formatarHoras(resumoFaltas.horasFaltadas)} / ${formatarHoras(resumoFaltas.limiteHoras)}`;

          const emRisco =
            resumoFaltas.estourado ||
            materia.situacao === 'Em VS' ||
            materia.situacao === 'Reprovado por nota' ||
            materia.situacao === 'Reprovado por falta';

          return (
            <li key={materia.id}>
              <Link
                href={`/materias/${materia.id}`}
                className="py-2 flex items-center justify-between gap-3 hover:text-navy dark:hover:text-blue-tint transition-colors duration-state-change ease-state-change"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <MaterialIcon
                    name={materia.icone}
                    className={`text-[16px] shrink-0 ${
                      OVERVIEW_ICON_TONES[index % OVERVIEW_ICON_TONES.length]
                    }`}
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="font-body text-body-md truncate">{materia.nome}</span>
                    <span
                      className={`font-body text-body-sm truncate ${
                        emRisco
                          ? 'text-danger-light dark:text-danger font-medium'
                          : 'text-offwhite-muted dark:text-on-canvas-muted'
                      }`}
                    >
                      {faltasTexto} · {materia.situacao}
                    </span>
                  </div>
                </div>

                <span
                  className={`font-metric tabular-nums text-metric-sm shrink-0 ${
                    emRisco
                      ? 'text-danger-light dark:text-danger'
                      : 'text-navy dark:text-blue-tint'
                  }`}
                >
                  {mediaAtual !== null ? formatarNotaPtBr(mediaAtual) : '—'}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
