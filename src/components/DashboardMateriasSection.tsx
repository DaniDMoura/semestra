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
  className?: string;
}

const ICON_BADGE_TONES = [
  'bg-navy text-on-navy',
  'bg-blue-mid text-on-blue-mid',
  'bg-blue-slate text-on-blue-slate',
];

export function DashboardMateriasSection({
  materiasAtivas,
  regrasAprovacao,
  variant,
  className = '',
}: DashboardMateriasSectionProps) {
  if (materiasAtivas.length === 0) {
    if (variant === 'overview') {
      return null;
    }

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

  return (
    <section aria-label="Minhas Matérias" className={`flex flex-col gap-gutter-xs ${className}`}>
      <ul
        className={
          variant === 'expanded'
            ? 'grid grid-cols-1 lg:grid-cols-2 gap-gutter-xs lg:gap-gutter-md'
            : 'flex flex-col gap-gutter-xs'
        }
      >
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
