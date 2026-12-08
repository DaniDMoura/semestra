'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ItemMatriz } from '@/domain/types';
import {
  ItemMatrizResolvido,
  ResumoPeriodoMatriz,
  ROTULO_STATUS_ITEM_MATRIZ,
  TipoResumoPeriodo,
} from '@/domain/matriz';
import { formatarHoras, formatarNotaPtBr } from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';

interface CursoPeriodoCardProps {
  titulo: string;
  periodoNumero?: number;
  itens: ItemMatrizResolvido[];
  resumo: ResumoPeriodoMatriz;
  expandido: boolean;
  onAlternar: () => void;
  onPlanejarItem?: (resolvido: ItemMatrizResolvido) => void;
  vazioMensagem?: string;
  onEditarPeriodo?: () => void;
  onExcluirPeriodo?: () => void;
  onAdicionarItem?: () => void;
  onEditarItem?: (item: ItemMatriz) => void;
  onExcluirItem?: (item: ItemMatriz) => void;
  onMarcarConcluido?: (item: ItemMatriz) => void;
}

function classesBadgePeriodo(tipo: TipoResumoPeriodo): string {
  switch (tipo) {
    case 'concluido':
      return 'bg-offwhite text-navy dark:bg-blue-deep dark:text-blue-light';
    case 'em_curso':
      return 'bg-navy text-blue-tint dark:bg-navy dark:text-blue-tint';
    case 'planejado':
      return 'bg-blue-tint text-navy dark:bg-blue-deep dark:text-blue-tint';
    case 'disponivel':
      return 'bg-blue-tint text-navy dark:bg-blue-tint dark:text-navy';
    case 'bloqueado':
    case 'vazio':
    default:
      return 'bg-offwhite text-offwhite-muted dark:bg-canvas dark:text-on-canvas-muted';
  }
}

function resolverVisualStatusItem(resolvido: ItemMatrizResolvido): {
  label: string;
  badgeClass: string;
  titleClass: string;
  nota?: number | null;
} {
  switch (resolvido.status) {
    case 'concluida':
      return {
        label: ROTULO_STATUS_ITEM_MATRIZ.concluida.singular,
        badgeClass: 'bg-offwhite text-navy dark:bg-blue-deep dark:text-blue-light',
        titleClass: 'text-on-offwhite dark:text-on-charcoal',
        nota: resolvido.materiaConcluida?.notaFinal,
      };
    case 'em_curso':
      return {
        label: ROTULO_STATUS_ITEM_MATRIZ.em_curso.singular,
        badgeClass: 'bg-navy text-blue-tint',
        titleClass: 'text-on-offwhite dark:text-on-charcoal',
      };
    case 'planejada':
      return {
        label: resolvido.item.semestrePlanejado
          ? `no rascunho ${resolvido.item.semestrePlanejado}`
          : ROTULO_STATUS_ITEM_MATRIZ.planejada.singular.toLowerCase(),
        badgeClass: 'bg-blue-tint text-navy dark:bg-blue-deep dark:text-blue-tint',
        titleClass: 'text-on-offwhite dark:text-on-charcoal',
      };
    case 'disponivel':
      return {
        label: ROTULO_STATUS_ITEM_MATRIZ.disponivel.singular,
        badgeClass: 'bg-blue-tint text-navy',
        titleClass: 'text-navy dark:text-blue-tint',
      };
    case 'bloqueada':
      return {
        label: ROTULO_STATUS_ITEM_MATRIZ.bloqueada.singular,
        badgeClass: 'bg-offwhite text-offwhite-muted dark:bg-canvas dark:text-on-canvas-muted',
        titleClass: 'text-offwhite-muted dark:text-on-canvas-muted',
      };
  }
}

export function CursoPeriodoCard({
  titulo,
  periodoNumero,
  itens,
  resumo,
  expandido,
  onAlternar,
  onPlanejarItem,
  vazioMensagem = 'Nenhuma matéria cadastrada neste período.',
  onEditarPeriodo,
  onExcluirPeriodo,
  onAdicionarItem,
  onEditarItem,
  onExcluirItem,
  onMarcarConcluido,
}: CursoPeriodoCardProps) {
  const rotuloContagem =
    resumo.totalItens === 1 ? '1 matéria' : `${resumo.totalItens} matérias`;

  return (
    <article className="rounded-2xl bg-white border border-outline-light dark:bg-charcoal dark:border-outline-dark overflow-hidden flex flex-col">
      <div className="flex items-center justify-between gap-gutter-xs">
        <button
          type="button"
          aria-expanded={expandido}
          onClick={onAlternar}
          className="flex-1 min-w-0 px-gutter-lg py-3 flex items-center justify-between gap-gutter-sm text-left hover:bg-offwhite/60 dark:hover:bg-charcoal-elevated/60 transition-colors duration-state-change ease-state-change"
        >
          <div className="flex flex-col gap-0.5 min-w-0">
            <span className="font-title text-title-md text-on-offwhite dark:text-on-canvas truncate">
              {titulo}
            </span>
            <span className="font-metric tabular-nums text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
              {rotuloContagem} · {formatarHoras(resumo.totalHoras)}
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {resumo.tipo !== 'planejado' && resumo.contagens.planejada > 0 && (
              <span className="rounded-full px-2.5 py-0.5 font-label text-label-sm bg-blue-tint text-navy dark:bg-blue-deep dark:text-blue-tint">
                {resumo.contagens.planejada === 1
                  ? '1 planejada'
                  : `${resumo.contagens.planejada} planejadas`}
              </span>
            )}
            {resumo.tipo !== 'vazio' && (
              <span
                className={`rounded-full px-2.5 py-0.5 font-label text-label-sm ${classesBadgePeriodo(
                  resumo.tipo,
                )}`}
              >
                {resumo.rotulo}
              </span>
            )}
            <MaterialIcon
              name="expand_more"
              className={`text-[18px] text-offwhite-muted dark:text-on-canvas-muted transition-transform duration-state-change ease-state-change ${
                expandido ? 'rotate-180' : ''
              }`}
            />
          </div>
        </button>

        {periodoNumero !== undefined && (onEditarPeriodo || onExcluirPeriodo) && (
          <div className="flex items-center gap-1 pr-gutter-sm shrink-0">
            {onEditarPeriodo && (
              <button
                type="button"
                aria-label={`Editar período ${periodoNumero}`}
                title="Editar período"
                onClick={onEditarPeriodo}
                className="w-8 h-8 rounded-full bg-offwhite dark:bg-charcoal-elevated flex items-center justify-center text-offwhite-muted dark:text-on-canvas-muted hover:text-navy dark:hover:text-on-canvas transition-colors duration-state-change ease-state-change"
              >
                <MaterialIcon name="edit" className="text-[16px]" />
              </button>
            )}
            {onExcluirPeriodo && (
              <button
                type="button"
                aria-label={`Excluir período ${periodoNumero}`}
                title="Excluir período"
                onClick={onExcluirPeriodo}
                className="w-8 h-8 rounded-full bg-offwhite dark:bg-charcoal-elevated flex items-center justify-center text-offwhite-muted dark:text-on-canvas-muted hover:bg-light-error-container dark:hover:bg-dark-error-container hover:text-light-on-error-container dark:hover:text-dark-on-error-container transition-colors duration-state-change ease-state-change"
              >
                <MaterialIcon name="delete_outline" className="text-[16px]" />
              </button>
            )}
          </div>
        )}
      </div>

      <AnimatePresence initial={false}>
        {expandido && (
          <motion.div
            key="conteudo"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
            className="overflow-hidden border-t border-outline-light dark:border-outline-dark"
          >
            <div className="px-gutter-lg py-gutter-md flex flex-col gap-gutter-sm">
              {itens.length === 0 ? (
                <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                  {vazioMensagem}
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-outline-light dark:divide-outline-dark">
                  {itens.map((resolvido) => {
                    const { item } = resolvido;
                    const status = resolverVisualStatusItem(resolvido);
                    const bloqueada = resolvido.status === 'bloqueada';
                    const faltantes = resolvido.preRequisitosPendentes.map((p) => p.nome);
                    const cumpridos = resolvido.preRequisitosCumpridos.map((p) => p.nome);

                    return (
                      <li
                        key={item.id}
                        className="py-2.5 first:pt-0.5 last:pb-0.5 flex flex-col gap-2"
                      >
                        <div className="flex items-start justify-between gap-gutter-sm">
                          <div className="flex flex-col gap-0.5 min-w-0">
                            <span
                              className={`font-body text-body-md truncate ${status.titleClass}`}
                            >
                              {item.nome}
                            </span>
                            <span className="font-metric tabular-nums text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                              {formatarHoras(item.cargaHoraria)}
                              {status.nota !== undefined && status.nota !== null
                                ? ` · ${formatarNotaPtBr(status.nota)}`
                                : ''}
                            </span>
                            {bloqueada && faltantes.length > 0 && (
                              <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                                Falta: {faltantes.join(', ')}
                              </span>
                            )}
                            {resolvido.status === 'disponivel' && cumpridos.length > 0 && (
                              <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                                Pré-req: {cumpridos.join(', ')}
                              </span>
                            )}
                          </div>

                          <span
                            className={`rounded-full px-2.5 py-0.5 font-label text-label-sm shrink-0 ${status.badgeClass}`}
                          >
                            {status.label}
                          </span>
                        </div>

                        {(onPlanejarItem || onMarcarConcluido || onEditarItem || onExcluirItem) && (
                          <div className="flex items-center justify-between gap-gutter-xs">
                            <div className="flex flex-wrap items-center gap-1.5">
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
                                    className="inline-flex items-center gap-1 rounded-full bg-offwhite dark:bg-charcoal-elevated px-2.5 py-1 font-label text-label-sm text-navy dark:text-blue-tint hover:bg-bar-inactive dark:hover:bg-blue-mid transition-colors duration-state-change ease-state-change"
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
                                      {resolvido.status === 'planejada'
                                        ? 'Editar plano'
                                        : 'Planejar'}
                                    </span>
                                  </button>
                                )}
                              {resolvido.status !== 'concluida' && onMarcarConcluido && (
                                <button
                                  type="button"
                                  aria-label={`Já cursada / Dispensada: ${item.nome}`}
                                  onClick={() => onMarcarConcluido(item)}
                                  className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 font-label text-label-sm text-offwhite-muted dark:text-blue-light hover:bg-offwhite dark:hover:bg-charcoal-elevated hover:text-navy dark:hover:text-blue-tint transition-colors duration-state-change ease-state-change"
                                >
                                  <MaterialIcon name="check_circle" className="text-[14px]" />
                                  <span>Já cursada / Dispensada</span>
                                </button>
                              )}
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              {onEditarItem && (
                                <button
                                  type="button"
                                  aria-label={`Editar ${item.nome}`}
                                  title="Editar matéria"
                                  onClick={() => onEditarItem(item)}
                                  className="w-7 h-7 rounded-full bg-offwhite dark:bg-charcoal-elevated flex items-center justify-center text-offwhite-muted dark:text-on-canvas-muted hover:text-navy dark:hover:text-on-canvas transition-colors duration-state-change ease-state-change"
                                >
                                  <MaterialIcon name="edit" className="text-[15px]" />
                                </button>
                              )}
                              {onExcluirItem && (
                                <button
                                  type="button"
                                  aria-label={`Excluir ${item.nome}`}
                                  title="Excluir matéria"
                                  onClick={() => onExcluirItem(item)}
                                  className="w-7 h-7 rounded-full bg-offwhite dark:bg-charcoal-elevated flex items-center justify-center text-offwhite-muted dark:text-on-canvas-muted hover:bg-light-error-container dark:hover:bg-dark-error-container hover:text-light-on-error-container dark:hover:text-dark-on-error-container transition-colors duration-state-change ease-state-change"
                                >
                                  <MaterialIcon name="delete_outline" className="text-[15px]" />
                                </button>
                              )}
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}

              {onAdicionarItem && (
                <button
                  type="button"
                  aria-label={
                    periodoNumero !== undefined
                      ? `Adicionar matéria no período ${periodoNumero}`
                      : 'Adicionar matéria optativa'
                  }
                  onClick={onAdicionarItem}
                  className="self-start inline-flex items-center gap-1 rounded-full bg-offwhite dark:bg-charcoal-elevated px-3 py-1.5 font-label text-label-sm text-navy dark:text-blue-tint hover:bg-bar-inactive dark:hover:bg-blue-mid transition-colors duration-state-change ease-state-change"
                >
                  <MaterialIcon name="add" className="text-[15px]" />
                  <span>Adicionar matéria</span>
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}
