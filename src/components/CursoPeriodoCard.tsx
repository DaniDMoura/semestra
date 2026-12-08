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
        label: ROTULO_STATUS_ITEM_MATRIZ.concluida.singular,
        badgeClass:
          'bg-light-success-container text-light-on-success-container dark:bg-dark-success-container dark:text-dark-on-success-container',
        nota: resolvido.materiaConcluida?.notaFinal,
      };
    case 'em_curso':
      return {
        label: ROTULO_STATUS_ITEM_MATRIZ.em_curso.singular,
        badgeClass:
          'bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container',
      };
    case 'planejada':
      return {
        label: resolvido.item.semestrePlanejado
          ? `no rascunho ${resolvido.item.semestrePlanejado}`
          : ROTULO_STATUS_ITEM_MATRIZ.planejada.singular.toLowerCase(),
        badgeClass:
          'bg-navy-tint text-navy dark:bg-dark-primary-container dark:text-dark-on-primary-container',
      };
    case 'disponivel':
      return {
        label: ROTULO_STATUS_ITEM_MATRIZ.disponivel.singular,
        badgeClass:
          'bg-navy-tint text-navy dark:bg-dark-primary-container dark:text-dark-on-primary-container',
      };
    case 'bloqueada':
      return {
        label: ROTULO_STATUS_ITEM_MATRIZ.bloqueada.singular,
        badgeClass:
          'bg-light-surface-container text-light-on-surface-variant dark:bg-dark-surface-container-high dark:text-dark-on-surface-variant',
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
    <article className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low overflow-hidden flex flex-col">
      <div className="flex items-center justify-between gap-gutter-xs">
        <button
          type="button"
          aria-expanded={expandido}
          onClick={onAlternar}
          className="flex-1 min-w-0 px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-sm text-left hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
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

        {periodoNumero !== undefined && (onEditarPeriodo || onExcluirPeriodo) && (
          <div className="flex items-center gap-gutter-xs pr-gutter-sm shrink-0">
            {onEditarPeriodo && (
              <button
                type="button"
                aria-label={`Editar período ${periodoNumero}`}
                title="Editar período"
                onClick={onEditarPeriodo}
                className="rounded p-gutter-xs text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container hover:text-navy dark:hover:text-dark-primary transition-colors duration-state-change"
              >
                <MaterialIcon name="edit" className="text-[18px]" />
              </button>
            )}
            {onExcluirPeriodo && (
              <button
                type="button"
                aria-label={`Excluir período ${periodoNumero}`}
                title="Excluir período"
                onClick={onExcluirPeriodo}
                className="rounded p-gutter-xs text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-error-container dark:hover:bg-dark-error-container hover:text-light-on-error-container dark:hover:text-dark-on-error-container transition-colors duration-state-change"
              >
                <MaterialIcon name="delete_outline" className="text-[18px]" />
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
            className="overflow-hidden border-t border-light-outline-variant dark:border-dark-outline-variant"
          >
            <div className="px-gutter-lg py-gutter-md flex flex-col gap-gutter-sm">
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
                        className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs"
                      >
                        <div className="flex items-start justify-between gap-gutter-sm">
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

                          <span
                            className={`rounded-full px-gutter-sm py-gutter-xs font-label text-label-sm shrink-0 ${status.badgeClass}`}
                          >
                            {status.label}
                          </span>
                        </div>

                        {(onPlanejarItem || onMarcarConcluido || onEditarItem || onExcluirItem) && (
                          <div className="flex items-center justify-between gap-gutter-xs pt-gutter-xs border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60">
                            <div className="flex flex-wrap items-center gap-gutter-xs">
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
                                  className="inline-flex items-center gap-1 rounded px-gutter-xs py-0.5 font-label text-label-sm text-navy dark:text-dark-primary hover:bg-navy-tint dark:hover:bg-dark-primary-container transition-colors duration-state-change"
                                >
                                  <MaterialIcon name="check_circle" className="text-[15px]" />
                                  <span>Já cursada / Dispensada</span>
                                </button>
                              )}
                            </div>

                            <div className="flex items-center gap-gutter-xs">
                              {onEditarItem && (
                                <button
                                  type="button"
                                  aria-label={`Editar ${item.nome}`}
                                  title="Editar matéria"
                                  onClick={() => onEditarItem(item)}
                                  className="rounded p-1 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container hover:text-navy dark:hover:text-dark-primary transition-colors duration-state-change"
                                >
                                  <MaterialIcon name="edit" className="text-[16px]" />
                                </button>
                              )}
                              {onExcluirItem && (
                                <button
                                  type="button"
                                  aria-label={`Excluir ${item.nome}`}
                                  title="Excluir matéria"
                                  onClick={() => onExcluirItem(item)}
                                  className="rounded p-1 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-error-container dark:hover:bg-dark-error-container hover:text-light-on-error-container dark:hover:text-dark-on-error-container transition-colors duration-state-change"
                                >
                                  <MaterialIcon name="delete_outline" className="text-[16px]" />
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
                  className="self-start inline-flex items-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs font-label text-label-sm text-navy dark:text-dark-primary hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
                >
                  <MaterialIcon name="add" className="text-[16px]" />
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
