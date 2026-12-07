'use client';

import React from 'react';
import { GITHUB_RELEASES_URL } from '@/domain/releases';
import { formatarDataDDMMYYYY } from '@/domain/formatters';
import { useReleases } from '@/context/ReleasesProvider';
import { MaterialIcon } from './MaterialIcon';

export function NovidadesModal() {
  const {
    currentVersion,
    releases,
    modalAberto,
    modoModal,
    releasesExibidas,
    abrirHistorico,
    fecharModal,
  } = useReleases();

  if (!modalAberto) return null;

  const titulo = modoModal === 'novidades' ? 'Novidades' : 'Histórico de versões';
  const possuiVersoesAnteriores =
    modoModal === 'novidades' && releases.length > releasesExibidas.length;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={titulo}
      className="fixed inset-0 z-40 bg-light-primary/40 flex items-end sm:items-center justify-center p-0 sm:p-gutter-lg"
      onClick={fecharModal}
    >
      <div
        className="w-full max-w-lg max-h-[85vh] rounded-t-xl sm:rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-t sm:border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <div className="flex items-center gap-gutter-sm">
              <MaterialIcon
                name="new_releases"
                className="text-[22px] text-navy dark:text-dark-primary"
              />
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                {titulo}
              </h2>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Versão atual{' '}
              <span className="font-metric tabular-nums text-navy dark:text-dark-primary">
                v{currentVersion}
              </span>
            </p>
          </div>
          <button
            type="button"
            aria-label="Fechar novidades"
            onClick={fecharModal}
            className="w-9 h-9 shrink-0 rounded-full border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
          >
            <MaterialIcon name="close" className="text-[20px]" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto flex flex-col gap-gutter-md pr-gutter-xs">
          {releasesExibidas.length === 0 ? (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Nenhuma nota de versão registrada ainda.
            </p>
          ) : (
            releasesExibidas.map((release) => (
              <article
                key={release.version}
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md flex flex-col gap-gutter-sm"
              >
                <div className="flex items-baseline justify-between gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-xs">
                  <span className="font-metric tabular-nums text-title-md text-navy dark:text-dark-primary">
                    v{release.version}
                  </span>
                  <span className="font-metric tabular-nums text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {formatarDataDDMMYYYY(release.date)}
                  </span>
                </div>

                {release.sections.map((section) => (
                  <div key={section.title} className="flex flex-col gap-gutter-xs">
                    <h3 className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {section.title}
                    </h3>
                    <ul className="flex flex-col gap-gutter-xs list-disc pl-gutter-lg font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                      {section.items.map((item) => (
                        <li key={item}>{item}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </article>
            ))
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant pt-gutter-md">
          <div className="flex items-center gap-gutter-md">
            <a
              href={GITHUB_RELEASES_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-navy dark:text-dark-primary hover:underline"
            >
              <span>Ver no GitHub</span>
              <MaterialIcon name="open_in_new" className="text-[16px]" />
            </a>
            {possuiVersoesAnteriores && (
              <button
                type="button"
                onClick={abrirHistorico}
                className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-navy dark:hover:text-dark-primary hover:underline transition-colors duration-state-change"
              >
                Ver histórico completo
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={fecharModal}
            className="rounded bg-navy text-on-navy px-gutter-lg py-gutter-sm font-label text-label-lg hover:bg-light-primary transition-colors duration-state-change"
          >
            {modoModal === 'novidades' ? 'Entendi' : 'Fechar'}
          </button>
        </div>
      </div>
    </div>
  );
}
