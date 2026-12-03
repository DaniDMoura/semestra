'use client';

import React from 'react';
import { useSemestra } from '@/context/SemestraProvider';

export default function InicioPage() {
  const { state, semestreAtivo } = useSemestra();
  const materiasAtivas = state.materias.filter((m) => m.semestreId === semestreAtivo?.id);

  return (
    <div className="flex flex-col gap-gutter-xl">
      <header className="hidden lg:flex items-baseline justify-between border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
        <h1 className="font-display text-display-lg text-light-on-surface dark:text-dark-on-surface">
          Painel do Semestre
        </h1>
        <span className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {state.curso?.nome ?? 'Meu Curso'}
        </span>
      </header>

      <section className="rounded-md bg-navy text-on-navy p-gutter-xl flex flex-col gap-gutter-md">
        <div className="flex items-start justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-primary-container">
              Progresso do Curso
            </span>
            <h2 className="font-headline text-headline-md text-on-navy">
              {state.curso?.nome ?? 'Meu Curso'}
            </h2>
            <p className="font-body text-body-sm text-light-on-primary-container">
              {state.curso?.faculdade ?? 'Minha Faculdade'}
            </p>
          </div>
          <span className="font-metric text-metric-lg tabular-nums text-on-navy">
            {state.curso?.cargaHorariaTotal ?? 0}h
          </span>
        </div>

        <div className="border-t border-navy-muted pt-gutter-md flex items-center justify-between text-body-sm text-light-on-primary-container">
          <span>
            Semestre <strong className="font-metric text-on-navy">{semestreAtivo?.nome}</strong>
          </span>
          <span className="font-metric tabular-nums">
            {materiasAtivas.length} {materiasAtivas.length === 1 ? 'matéria' : 'matérias'}
          </span>
        </div>
      </section>
    </div>
  );
}
