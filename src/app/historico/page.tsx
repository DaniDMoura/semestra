'use client';

import React from 'react';
import { useSemestra } from '@/context/SemestraProvider';

export default function HistoricoPage() {
  const { state } = useSemestra();
  const arquivados = state.semestres.filter((s) => s.arquivado);

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex items-baseline justify-between border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
        <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Histórico & CR</h1>
        <span className="font-metric text-metric-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {arquivados.length} arquivados
        </span>
      </header>
      <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
        Acompanhe o CR acumulado, histórico de Semestres concluídos e fechamento de Semestre.
      </p>
    </div>
  );
}
