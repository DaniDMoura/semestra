'use client';

import React from 'react';
import Link from 'next/link';
import { useSemestra } from '@/context/SemestraProvider';

export default function NovaMateriaPage() {
  const { semestreAtivo } = useSemestra();

  return (
    <div className="flex flex-col gap-gutter-lg">
      <header className="flex items-baseline justify-between border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
        <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Nova Matéria</h1>
        <span className="font-metric text-metric-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Semestre {semestreAtivo?.nome ?? ''}
        </span>
      </header>
      <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
        O formulário completo de cadastro de Matéria será conectado na próxima etapa.
      </p>
      <Link
        href="/"
        className="self-start rounded border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-label text-label-lg"
      >
        Voltar ao Início
      </Link>
    </div>
  );
}
