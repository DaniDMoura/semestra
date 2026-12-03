'use client';

import React from 'react';
import Link from 'next/link';
import { useSemestra } from '@/context/SemestraProvider';
import { TemaPreferencia } from '@/domain/types';
import { formatarDataDDMM } from '@/domain/formatters';
import { MaterialIcon } from '@/components/MaterialIcon';

const OPCOES_TEMA: { id: TemaPreferencia; label: string; icon: string }[] = [
  { id: 'light', label: 'Claro', icon: 'light_mode' },
  { id: 'dark', label: 'Escuro', icon: 'dark_mode' },
  { id: 'system', label: 'Sistema', icon: 'contrast' },
];

export default function AjustesPage() {
  const { state, semestreAtivo, alterarTema } = useSemestra();

  return (
    <div className="flex flex-col gap-gutter-xl">
      <header className="flex items-baseline justify-between border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
        <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Ajustes</h1>
        <span className="font-metric text-metric-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          v1.0 PWA
        </span>
      </header>

      <section className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col gap-gutter-md">
        <h2 className="font-headline text-headline-md">Aparência</h2>
        <div
          role="radiogroup"
          aria-label="Tema da interface"
          className="grid grid-cols-3 gap-gutter-xs p-gutter-xs rounded bg-light-surface-container-high dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
        >
          {OPCOES_TEMA.map((opcao) => {
            const ativo = state.preferencias.tema === opcao.id;
            return (
              <button
                key={opcao.id}
                type="button"
                role="radio"
                aria-checked={ativo}
                onClick={() => void alterarTema(opcao.id)}
                className={`flex items-center justify-center gap-gutter-xs rounded-sm py-gutter-sm font-label text-label-sm transition-colors duration-state-change ${
                  ativo
                    ? 'bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary'
                    : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                }`}
              >
                <MaterialIcon name={opcao.icon} className="text-[18px]" />
                <span>{opcao.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {semestreAtivo && (
        <section className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col gap-gutter-md">
          <div className="flex items-baseline justify-between gap-gutter-sm">
            <h2 className="font-headline text-headline-md">Semestre Ativo</h2>
            <span className="font-metric tabular-nums text-metric-sm text-navy dark:text-dark-primary">
              {semestreAtivo.nome}
            </span>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {formatarDataDDMM(semestreAtivo.dataInicio)} a {formatarDataDDMM(semestreAtivo.dataFim)}
          </p>
          <Link
            href="/semestres/fechar"
            className="w-full inline-flex items-center justify-center gap-gutter-xs rounded bg-navy text-on-navy px-gutter-lg py-gutter-md font-label text-label-lg hover:bg-light-primary transition-colors duration-state-change"
          >
            <MaterialIcon name="task_alt" className="text-[20px]" />
            <span>Fechar Semestre / Iniciar Novo</span>
          </Link>
        </section>
      )}
    </div>
  );
}
