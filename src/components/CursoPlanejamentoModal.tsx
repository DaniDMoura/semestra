'use client';

import React, { useState } from 'react';
import { ItemMatrizResolvido } from '@/domain/matriz';
import { PlanejamentoItemMatrizInput } from '@/domain/types';
import { formatarHoras } from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';

interface CursoPlanejamentoModalProps {
  resolvido: ItemMatrizResolvido;
  sugestaoSemestre?: string;
  onSalvar: (input: PlanejamentoItemMatrizInput) => Promise<void>;
  onFechar: () => void;
}

export function CursoPlanejamentoModal({
  resolvido,
  sugestaoSemestre,
  onSalvar,
  onFechar,
}: CursoPlanejamentoModalProps) {
  const { item, preRequisitosPendentes } = resolvido;
  const [semestreAlvo, setSemestreAlvo] = useState(item.semestrePlanejado ?? '');
  const [salvando, setSalvando] = useState(false);

  const possuiPendencias = preRequisitosPendentes.length > 0;
  const nomesPendentes = preRequisitosPendentes.map((p) => p.nome);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setSalvando(true);
    try {
      await onSalvar({
        planejada: true,
        semestrePlanejado: semestreAlvo.trim() || null,
      });
      onFechar();
    } finally {
      setSalvando(false);
    }
  }

  async function handleRemover() {
    setSalvando(true);
    try {
      await onSalvar({ planejada: false });
      onFechar();
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Planejar ${item.nome}`}
      className="fixed inset-0 z-30 bg-light-primary/40 flex items-end lg:items-center justify-center"
      onClick={onFechar}
    >
      <div
        className="w-full max-w-md rounded-t-xl lg:rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-t lg:border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-gutter-md">
          <div className="flex flex-col gap-0.5 min-w-0">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
              {item.nome}
            </h2>
            <span className="font-metric tabular-nums text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {formatarHoras(item.cargaHoraria)}
            </span>
          </div>
          <button
            type="button"
            aria-label="Fechar planejamento"
            onClick={onFechar}
            className="w-9 h-9 rounded-full border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
          >
            <MaterialIcon name="close" className="text-[20px]" />
          </button>
        </div>

        {possuiPendencias && (
          <div
            role="alert"
            className="rounded-md border border-l-4 border-light-warning dark:border-dark-warning bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container p-gutter-md flex items-start gap-gutter-sm"
          >
            <MaterialIcon name="warning" className="text-[20px] shrink-0 mt-0.5" />
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-title text-title-md">Pré-requisitos pendentes</span>
              <p className="font-body text-body-sm">
                Esta matéria ainda depende de: {nomesPendentes.join(', ')}. Você pode planejá-la
                mesmo assim caso pretenda pedir quebra de pré-requisito ou dispensa.
              </p>
            </div>
          </div>
        )}

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="semestre-planejado-input"
              className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              Semestre alvo (opcional)
            </label>
            <input
              id="semestre-planejado-input"
              type="text"
              placeholder="Ex.: 2027.1"
              value={semestreAlvo}
              onChange={(e) => setSemestreAlvo(e.target.value)}
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Exibe como &ldquo;no rascunho 2027.1&rdquo; sem criar um semestre real nem afetar seu
              CR ou Grade.
            </span>

            {sugestaoSemestre && semestreAlvo.trim() !== sugestaoSemestre && (
              <button
                type="button"
                onClick={() => setSemestreAlvo(sugestaoSemestre)}
                className="self-start rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs font-metric tabular-nums text-label-sm text-navy dark:text-dark-primary hover:bg-light-surface-container transition-colors duration-state-change"
              >
                Usar {sugestaoSemestre}
              </button>
            )}
          </div>

          <div className="flex flex-col gap-gutter-sm pt-gutter-xs">
            <button
              type="submit"
              disabled={salvando}
              className="w-full rounded bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary px-gutter-md py-gutter-md font-label text-label-lg hover:bg-light-primary transition-colors duration-state-change disabled:opacity-60"
            >
              {item.planejada
                ? 'Salvar planejamento'
                : possuiPendencias
                  ? 'Planejar mesmo assim'
                  : 'Marcar como planejada'}
            </button>

            {item.planejada ? (
              <button
                type="button"
                disabled={salvando}
                onClick={handleRemover}
                className="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change disabled:opacity-60"
              >
                Remover do planejamento
              </button>
            ) : (
              <button
                type="button"
                onClick={onFechar}
                className="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
              >
                Cancelar
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
