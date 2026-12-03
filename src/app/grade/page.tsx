'use client';

import React from 'react';
import { useSemestra } from '@/context/SemestraProvider';

export default function GradePage() {
  const { semestreAtivo } = useSemestra();

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex items-baseline justify-between border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
        <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Grade & Agenda</h1>
        <span className="font-metric text-metric-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {semestreAtivo?.nome ?? ''}
        </span>
      </header>
      <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
        Visualize sua Grade Semanal e Agenda de Avaliações, Trabalhos e Tarefas do Semestre ativo.
      </p>
    </div>
  );
}
