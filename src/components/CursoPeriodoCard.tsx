'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ItemMatriz, Materia, SITUACOES_QUE_SOMAM_HORAS } from '@/domain/types';
import { formatarHoras, formatarNotaPtBr } from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';

interface CursoPeriodoCardProps {
  titulo: string;
  itens: ItemMatriz[];
  materiasPorItemId: Map<string, Materia[]>;
  expandido: boolean;
  onAlternar: () => void;
  vazioMensagem?: string;
}

function resolverRotuloStatusItem(
  item: ItemMatriz,
  materiasVinculadas: Materia[],
): { label: string; badgeClass: string; nota?: number | null } {
  const concluida = materiasVinculadas.find((m) => SITUACOES_QUE_SOMAM_HORAS.has(m.situacao));
  if (concluida) {
    return {
      label: 'Concluída',
      badgeClass:
        'bg-light-success-container text-light-on-success-container dark:bg-dark-success-container dark:text-dark-on-success-container',
      nota: concluida.notaFinal,
    };
  }

  const emCurso = materiasVinculadas.find(
    (m) => m.situacao === 'Em curso' || m.situacao === 'Em VS',
  );
  if (emCurso) {
    return {
      label: 'Em curso',
      badgeClass:
        'bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container',
    };
  }

  if (item.planejada) {
    return {
      label: item.semestrePlanejado ? `Planejada · ${item.semestrePlanejado}` : 'Planejada',
      badgeClass:
        'bg-navy-tint text-navy dark:bg-dark-primary-container dark:text-dark-on-primary-container',
    };
  }

  return {
    label: 'Disponível',
    badgeClass:
      'bg-light-surface-container text-light-on-surface-variant dark:bg-dark-surface-container-high dark:text-dark-on-surface-variant',
  };
}

export function CursoPeriodoCard({
  titulo,
  itens,
  materiasPorItemId,
  expandido,
  onAlternar,
  vazioMensagem = 'Nenhuma matéria cadastrada neste período.',
}: CursoPeriodoCardProps) {
  const totalHoras = itens.reduce((acc, item) => acc + item.cargaHoraria, 0);
  const rotuloContagem = itens.length === 1 ? '1 matéria' : `${itens.length} matérias`;

  return (
    <article className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low overflow-hidden flex flex-col">
      <button
        type="button"
        aria-expanded={expandido}
        onClick={onAlternar}
        className="w-full px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-sm text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
      >
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
            {titulo}
          </span>
          <span className="font-metric tabular-nums text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {rotuloContagem} · {formatarHoras(totalHoras)}
          </span>
        </div>

        <MaterialIcon
          name="expand_more"
          className={`text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0 transition-transform duration-state-change ${
            expandido ? 'rotate-180' : ''
          }`}
        />
      </button>

      <AnimatePresence initial={false}>
        {expandido && (
          <motion.div
            key="conteudo"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="border-t border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-md"
          >
            {itens.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {vazioMensagem}
              </p>
            ) : (
              <ul className="flex flex-col gap-gutter-sm">
                {itens.map((item) => {
                  const vinculadas = materiasPorItemId.get(item.id) ?? [];
                  const status = resolverRotuloStatusItem(item, vinculadas);

                  return (
                    <li
                      key={item.id}
                      className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm flex items-center justify-between gap-gutter-sm"
                    >
                      <div className="flex flex-col min-w-0">
                        <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface truncate">
                          {item.nome}
                        </span>
                        <span className="font-metric tabular-nums text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {formatarHoras(item.cargaHoraria)}
                          {status.nota !== undefined && status.nota !== null
                            ? ` · ${formatarNotaPtBr(status.nota)}`
                            : ''}
                        </span>
                      </div>

                      <span
                        className={`rounded-full px-gutter-sm py-gutter-xs font-label text-label-sm shrink-0 ${status.badgeClass}`}
                      >
                        {status.label}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}
