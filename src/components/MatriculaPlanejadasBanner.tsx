'use client';

import React from 'react';
import { ItemMatrizResolvido } from '@/domain/matriz';
import { formatarHoras } from '@/domain/formatters';

interface MatriculaPlanejadasBannerProps {
  itensPlanejados: ItemMatrizResolvido[];
  matricular: boolean;
  onToggle: (checked: boolean) => void;
  inputId: string;
}

export function MatriculaPlanejadasBanner({
  itensPlanejados,
  matricular,
  onToggle,
  inputId,
}: MatriculaPlanejadasBannerProps) {
  if (itensPlanejados.length === 0) {
    return null;
  }

  const rotuloQuantidade =
    itensPlanejados.length === 1
      ? '1 matéria planejada'
      : `${itensPlanejados.length} matérias planejadas`;

  return (
    <div className="rounded-xl border border-light-outline-variant/60 dark:border-nocturne-border bg-bento-surface/70 dark:bg-nocturne-surface-elevated p-gutter-md flex flex-col gap-gutter-sm">
      <label htmlFor={inputId} className="flex items-start gap-gutter-sm cursor-pointer">
        <input
          id={inputId}
          type="checkbox"
          checked={matricular}
          onChange={(e) => onToggle(e.target.checked)}
          className="mt-0.5 h-4 w-4 rounded border-light-outline-variant accent-navy"
        />
        <span className="font-title text-title-md text-light-on-surface dark:text-nocturne-ink">
          Matricular {rotuloQuantidade} neste semestre
        </span>
      </label>

      <ul className="flex flex-col gap-gutter-xs pl-6">
        {itensPlanejados.map(({ item }) => (
          <li
            key={item.id}
            className="flex items-center justify-between gap-gutter-sm font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted"
          >
            <span className="truncate">{item.nome}</span>
            <span className="font-metric tabular-nums text-navy dark:text-midnight-accent shrink-0">
              {formatarHoras(item.cargaHoraria)}
              {item.semestrePlanejado ? ` · no rascunho ${item.semestrePlanejado}` : ''}
            </span>
          </li>
        ))}
      </ul>

      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted pl-6">
        As matérias serão criadas vinculadas à Matriz Curricular e a marcação de planejada será
        limpa automaticamente.
      </p>
    </div>
  );
}
