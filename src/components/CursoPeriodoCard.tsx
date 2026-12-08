'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ItemMatrizResolvido,
  ResumoPeriodoMatriz,
  TipoResumoPeriodo,
} from '@/domain/matriz';
import { formatarHoras, formatarNotaPtBr } from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';

interface CursoPeriodoCardProps {
  titulo: string;
  itens: ItemMatrizResolvido[];
  resumo: ResumoPeriodoMatriz;
  expandido: boolean;
  onAlternar: () => void;
  onPlanejarItem?: (resolvido: ItemMatrizResolvido) => void;
  vazioMensagem?: string;
}

function classesBadgePeriodo(tipo: TipoResumoPeriodo): string {
  switch (tipo) {
    case 'concluido':
      return 'bg-light-success-container text-light-on-success-container dark:bg-dark-success-container dark:text-dark-on-success-container';
    case 'em_curso':
      return 'bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container';
    case 'planejado':
      return 'bg-navy-tint text-navy dark:bg-dark-primary-container dark:text-dark-on-primary-container';
    case 'disponivel':
      return 'bg-navy-tint text-navy dark:bg-dark-primary-container dark:text-dark-on-primary-container';
    case 'bloqueado':
    case 'vazio':
    default:
      return 'bg-light-surface-container text-light-on-surface-variant dark:bg-dark-surface-container-high dark:text-dark-on-surface-variant';
  }
}

function resolverVisualStatusItem(resolvido: ItemMatrizResolvido): {
  label: string;
  badgeClass: string;
  nota?: number | null;
} {
  switch (resolvido.status) {
    case 'concluida':
      return {
        label: 'Concluída',
        badgeClass:
          'bg-light-success-container text-light-on-success-container dark:bg-dark-success-container dark:text-dark-on-success-container',
        nota: resolvido.materiaConcluida?.notaFinal,
      };
    case 'em_curso':
      return {
        label: 'Em curso',
        badgeClass:
          'bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container',
      };
    case 'planejada':
      return {
        label: resolvido.item.semestrePlanejado
          ? `no rascunho ${resolvido.item.semestrePlanejado}`
          : 'planejada',
        badgeClass:
          'bg-navy-tint text-navy dark:bg-dark-primary-container dark:text-dark-on-primary-container',
      };
    case 'disponivel':
      return {
        label: 'Disponível',
        badgeClass:
          'bg-navy-tint text-navy dark:bg-dark-primary-container dark:text-dark-on-primary-container',
      };
    case 'bloqueada':
      return {
        label: 'Bloqueada',
        badgeClass:
          'bg-light-surface-container text-light-on-surface-variant dark:bg-dark-surface-container-high dark:text-dark-on-surface-variant',
      };
  }
}

export function CursoPeriodoCard({
  titulo,
  itens,
  resumo,
  expandido,
  onAlternar,
  onPlanejarItem,
  vazioMensagem = 'Nenhuma matéria cadastrada neste período.',
}: CursoPeriodoCardProps) {
  const rotuloContagem =
    resumo.totalItens === 1 ? '1 matéria' : `${resumo.totalItens} matérias`;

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
            {rotuloContagem} · {formatarHoras(resumo.totalHoras)}
          </span>
        </div>

        <div className="flex items-center gap-gutter-sm shrink-0">
          {resumo.tipo !== 'planejado' && resumo.contagens.planejada > 0 && (
            <span className="rounded-full px-gutter-sm py-gutter-xs font-label text-label-sm bg-navy-tint text-navy dark:bg-dark-primary-container dark:text-dark-on-primary-container">
              {resumo.contagens.planejada === 1
                ? '1 planejada'
                : `${resumo.contagens.planejada} planejadas`}
            </span>
          )}
          {resumo.tipo !== 'vazio' && (
            <span
              className={`rounded-full px-gutter-sm py-gutter-xs font-label text-label-sm ${classesBadgePeriodo(
                resumo.tipo,
              )}`}
            >
              {resumo.rotulo}
            </span>
          )}
          <MaterialIcon
            name="expand_more"
            className={`text-[20px] text-light-on-surface-variant dark:text-dark-on-surface-variant transition-transform duration-state-change ${
              expandido ? 'rotate-180' : ''
            }`}
          />
        </div>
      </button>

      <AnimatePresence initial={false}>
        {expandido && (
          <motion.div
            key="conteudo"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
            className="overflow-hidden border-t border-light-outline-variant dark:border-dark-outline-variant"
          >
            <div className="px-gutter-lg py-gutter-md">
              {itens.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {vazioMensagem}
                </p>
              ) : (
                <ul className="flex flex-col gap-gutter-sm">
                  {itens.map((resolvido) => {
                    const { item } = resolvido;
                    const status = resolverVisualStatusItem(resolvido);
                    const bloqueada = resolvido.status === 'bloqueada';
                    const faltantes = resolvido.preRequisitosPendentes.map((p) => p.nome);
                    const cumpridos = resolvido.preRequisitosCumpridos.map((p) => p.nome);

                    return (
                      <li
                        key={item.id}
                        className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm flex items-start justify-between gap-gutter-sm"
                      >
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <span
                            className={`font-body text-body-md truncate ${
                              bloqueada
                                ? 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                                : 'text-light-on-surface dark:text-dark-on-surface'
                            }`}
                          >
                            {item.nome}
                          </span>
                          <span className="font-metric tabular-nums text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {formatarHoras(item.cargaHoraria)}
                            {status.nota !== undefined && status.nota !== null
                              ? ` · ${formatarNotaPtBr(status.nota)}`
                              : ''}
                          </span>
                          {bloqueada && faltantes.length > 0 && (
                            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              Falta: {faltantes.join(', ')}
                            </span>
                          )}
                          {resolvido.status === 'disponivel' && cumpridos.length > 0 && (
                            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                              Pré-req: {cumpridos.join(', ')}
                            </span>
                          )}
                        </div>

                        <div className="flex flex-col items-end gap-gutter-xs shrink-0">
                          <span
                            className={`rounded-full px-gutter-sm py-gutter-xs font-label text-label-sm ${status.badgeClass}`}
                          >
                            {status.label}
                          </span>
                          {onPlanejarItem &&
                            resolvido.status !== 'concluida' &&
                            resolvido.status !== 'em_curso' && (
                              <button
                                type="button"
                                aria-label={
                                  resolvido.status === 'planejada'
                                    ? `Editar planejamento de ${item.nome}`
                                    : `Planejar ${item.nome}`
                                }
                                onClick={() => onPlanejarItem(resolvido)}
                                className="inline-flex items-center gap-1 rounded border border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm py-0.5 font-label text-label-sm text-navy dark:text-dark-primary hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
                              >
                                <MaterialIcon
                                  name={
                                    resolvido.status === 'planejada'
                                      ? 'edit_calendar'
                                      : 'event_upcoming'
                                  }
                                  className="text-[14px]"
                                />
                                <span>
                                  {resolvido.status === 'planejada' ? 'Editar plano' : 'Planejar'}
                                </span>
                              </button>
                            )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}
