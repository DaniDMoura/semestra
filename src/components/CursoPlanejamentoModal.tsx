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
      className="fixed inset-0 z-50 bg-canvas/70 flex items-end lg:items-center justify-center p-0 lg:p-gutter-lg"
      onClick={onFechar}
    >
      <div
        className="w-full max-w-md rounded-t-2xl lg:rounded-xl bg-white dark:bg-charcoal border-t lg:border border-outline-light dark:border-outline-dark p-gutter-xl flex flex-col gap-gutter-lg max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-gutter-md">
          <div className="flex flex-col gap-0.5 min-w-0">
            <h2 className="font-headline text-headline-md text-on-offwhite dark:text-on-charcoal truncate">
              {item.nome}
            </h2>
            <span className="font-metric tabular-nums text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
              {formatarHoras(item.cargaHoraria)}
            </span>
          </div>
          <button
            type="button"
            aria-label="Fechar planejamento"
            onClick={onFechar}
            className="w-9 h-9 rounded-full bg-offwhite dark:bg-charcoal-elevated flex items-center justify-center text-on-offwhite dark:text-on-charcoal-elevated hover:bg-bar-inactive dark:hover:bg-blue-mid transition-colors duration-state-change ease-state-change shrink-0"
          >
            <MaterialIcon name="close" className="text-[18px]" />
          </button>
        </div>

        {possuiPendencias && (
          <div
            role="alert"
            className="rounded-xl border border-l-4 border-light-warning dark:border-dark-warning bg-light-warning-container dark:bg-dark-warning-container text-light-on-warning-container dark:text-dark-on-warning-container p-gutter-md flex items-start gap-gutter-sm"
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
              className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted"
            >
              Semestre alvo (opcional)
            </label>
            <input
              id="semestre-planejado-input"
              type="text"
              placeholder="Ex.: 2027.1"
              value={semestreAlvo}
              onChange={(e) => setSemestreAlvo(e.target.value)}
              className="rounded-lg border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-on-offwhite dark:text-on-charcoal-elevated focus:outline-none focus:border-navy dark:focus:border-blue-tint"
            />
            <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
              Exibe como &ldquo;no rascunho 2027.1&rdquo; sem criar um semestre real nem afetar seu
              CR ou Grade.
            </span>

            {sugestaoSemestre && semestreAlvo.trim() !== sugestaoSemestre && (
              <button
                type="button"
                onClick={() => setSemestreAlvo(sugestaoSemestre)}
                className="self-start rounded-full border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-3 py-1 font-metric tabular-nums text-label-sm text-navy dark:text-blue-tint hover:bg-bar-inactive dark:hover:bg-blue-mid transition-colors duration-state-change ease-state-change"
              >
                Usar {sugestaoSemestre}
              </button>
            )}
          </div>

          <div className="flex flex-col gap-gutter-sm pt-gutter-xs">
            <button
              type="submit"
              disabled={salvando}
              className="w-full rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-gutter-lg py-gutter-md font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change disabled:opacity-60"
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
                className="w-full rounded-full border border-outline-light dark:border-outline-dark px-gutter-md py-gutter-sm font-label text-label-sm text-offwhite-muted dark:text-on-charcoal hover:bg-offwhite dark:hover:bg-charcoal-elevated transition-colors duration-state-change ease-state-change disabled:opacity-60"
              >
                Remover do planejamento
              </button>
            ) : (
              <button
                type="button"
                onClick={onFechar}
                className="w-full rounded-full border border-outline-light dark:border-outline-dark px-gutter-md py-gutter-sm font-label text-label-sm text-offwhite-muted dark:text-on-charcoal hover:bg-offwhite dark:hover:bg-charcoal-elevated transition-colors duration-state-change ease-state-change"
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
