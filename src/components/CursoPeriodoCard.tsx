'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ItemMatrizResolvido,
  ResumoPeriodoMatriz,
  ROTULO_STATUS_ITEM_MATRIZ,
  TipoResumoPeriodo,
} from '@/domain/matriz';
import { calcularMediaParcialMateria } from '@/domain/notas';
import { formatarHoras, formatarNotaPtBr } from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';

interface CursoPeriodoCardProps {
  titulo: string;
  periodoNumero?: number;
  itens: ItemMatrizResolvido[];
  resumo: ResumoPeriodoMatriz;
  expandido: boolean;
  itemSelecionadoId?: string | null;
  onAlternar: () => void;
  onSelecionarItem?: (resolvido: ItemMatrizResolvido) => void;
  vazioMensagem?: string;
  onEditarPeriodo?: () => void;
  onExcluirPeriodo?: () => void;
  onAdicionarItem?: () => void;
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
  subtitulo?: string;
} {
  const faltantes = resolvido.preRequisitosPendentes.map((p) => p.nome);
  const cumpridos = resolvido.preRequisitosCumpridos.map((p) => p.nome);

  switch (resolvido.status) {
    case 'concluida': {
      const nota = resolvido.materiaConcluida?.notaFinal;
      return {
        label: ROTULO_STATUS_ITEM_MATRIZ.concluida.singular,
        badgeClass: 'bg-offwhite text-navy dark:bg-blue-deep dark:text-blue-light',
        titleClass: 'text-on-offwhite dark:text-on-charcoal',
        subtitulo:
          nota !== undefined && nota !== null ? `nota final ${formatarNotaPtBr(nota)}` : undefined,
      };
    }
    case 'em_curso': {
      const mediaAtual = resolvido.materiaAtiva
        ? calcularMediaParcialMateria(resolvido.materiaAtiva)
        : null;
      return {
        label: ROTULO_STATUS_ITEM_MATRIZ.em_curso.singular,
        badgeClass: 'bg-navy text-blue-tint',
        titleClass: 'text-on-offwhite dark:text-on-charcoal',
        subtitulo:
          mediaAtual !== null ? `média atual ${formatarNotaPtBr(mediaAtual)}` : undefined,
      };
    }
    case 'planejada':
      return {
        label: resolvido.item.semestrePlanejado
          ? `no rascunho ${resolvido.item.semestrePlanejado}`
          : ROTULO_STATUS_ITEM_MATRIZ.planejada.singular.toLowerCase(),
        badgeClass: 'bg-blue-tint text-navy dark:bg-blue-deep dark:text-blue-tint',
        titleClass: 'text-on-offwhite dark:text-on-charcoal',
        subtitulo:
          faltantes.length > 0
            ? `falta: ${faltantes.join(', ')}`
            : cumpridos.length > 0
              ? `pré-req: ${cumpridos.join(', ')}`
              : undefined,
      };
    case 'disponivel':
      return {
        label: ROTULO_STATUS_ITEM_MATRIZ.disponivel.singular,
        badgeClass: 'bg-blue-tint text-navy',
        titleClass: 'text-on-offwhite dark:text-on-canvas',
        subtitulo: cumpridos.length > 0 ? `pré-req: ${cumpridos.join(', ')}` : undefined,
      };
    case 'bloqueada':
      return {
        label: ROTULO_STATUS_ITEM_MATRIZ.bloqueada.singular,
        badgeClass: 'bg-offwhite text-offwhite-muted dark:bg-canvas dark:text-on-canvas-muted',
        titleClass: 'text-offwhite-muted dark:text-on-canvas-muted',
        subtitulo: faltantes.length > 0 ? `falta: ${faltantes.join(', ')}` : undefined,
      };
  }
}

export function CursoPeriodoCard({
  titulo,
  periodoNumero,
  itens,
  resumo,
  expandido,
  itemSelecionadoId,
  onAlternar,
  onSelecionarItem,
  vazioMensagem = 'Nenhuma matéria cadastrada neste período.',
  onEditarPeriodo,
  onExcluirPeriodo,
  onAdicionarItem,
}: CursoPeriodoCardProps) {
  const rotuloContagem =
    resumo.totalItens === 1 ? '1 matéria' : `${resumo.totalItens} matérias`;

  return (
    <article className="rounded-2xl bg-white border border-outline-light dark:bg-charcoal dark:border-outline-dark overflow-hidden flex flex-col">
      <button
        type="button"
        aria-expanded={expandido}
        onClick={onAlternar}
        className="w-full px-gutter-lg py-3.5 flex items-center justify-between gap-gutter-sm text-left hover:bg-offwhite/60 dark:hover:bg-charcoal-elevated/60 transition-colors duration-state-change ease-state-change"
      >
        <div className="flex items-baseline gap-2.5 min-w-0 flex-wrap">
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
            <div className="px-gutter-sm lg:px-gutter-md py-gutter-sm flex flex-col gap-gutter-xs">
              {itens.length === 0 ? (
                <p className="px-2.5 py-2 font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                  {vazioMensagem}
                </p>
              ) : (
                <ul className="flex flex-col divide-y divide-outline-light dark:divide-outline-dark">
                  {itens.map((resolvido) => {
                    const { item } = resolvido;
                    const status = resolverVisualStatusItem(resolvido);
                    const selecionado = itemSelecionadoId === item.id;

                    return (
                      <li key={item.id} className="py-1 first:pt-0.5 last:pb-0.5">
                        <button
                          type="button"
                          onClick={() => onSelecionarItem?.(resolvido)}
                          aria-pressed={selecionado}
                          className={`w-full text-left rounded-xl px-2.5 py-2.5 flex items-center justify-between gap-gutter-sm transition-colors duration-state-change ease-state-change ${
                            selecionado
                              ? 'lg:bg-offwhite lg:dark:bg-charcoal-elevated hover:bg-offwhite/60 dark:hover:bg-charcoal-elevated/60'
                              : 'hover:bg-offwhite/60 dark:hover:bg-charcoal-elevated/50'
                          }`}
                        >
                          <div className="flex flex-col gap-0.5 min-w-0">
                            <span
                              className={`font-title text-title-sm truncate ${status.titleClass}`}
                            >
                              {item.nome}
                            </span>
                            {status.subtitulo && (
                              <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted truncate">
                                {status.subtitulo}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-2.5 shrink-0">
                            <span className="hidden sm:inline font-metric tabular-nums text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                              {formatarHoras(item.cargaHoraria)}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 font-label text-label-sm lowercase shrink-0 ${status.badgeClass}`}
                            >
                              {status.label}
                            </span>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}

              {(onAdicionarItem ||
                (periodoNumero !== undefined && (onEditarPeriodo || onExcluirPeriodo))) && (
                <div className="flex items-center justify-between gap-2 px-1 pt-2 pb-0.5 border-t border-outline-light/60 dark:border-outline-dark/60">
                  {onAdicionarItem ? (
                    <button
                      type="button"
                      aria-label={
                        periodoNumero !== undefined
                          ? `Adicionar matéria no período ${periodoNumero}`
                          : 'Adicionar matéria optativa'
                      }
                      onClick={onAdicionarItem}
                      className="inline-flex items-center gap-1 rounded-full px-2 py-1 font-label text-label-sm text-navy dark:text-blue-tint hover:bg-offwhite dark:hover:bg-charcoal-elevated transition-colors duration-state-change ease-state-change whitespace-nowrap"
                    >
                      <MaterialIcon name="add" className="text-[15px]" />
                      <span>matéria</span>
                    </button>
                  ) : (
                    <span />
                  )}

                  {periodoNumero !== undefined && (onEditarPeriodo || onExcluirPeriodo) && (
                    <div className="flex items-center gap-1 shrink-0">
                      {onEditarPeriodo && (
                        <button
                          type="button"
                          aria-label={`Editar período ${periodoNumero}`}
                          onClick={onEditarPeriodo}
                          className="inline-flex items-center gap-1 rounded-full px-2 py-1 font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted hover:text-navy dark:hover:text-on-canvas hover:bg-offwhite dark:hover:bg-charcoal-elevated transition-colors duration-state-change ease-state-change whitespace-nowrap"
                        >
                          <MaterialIcon name="edit" className="text-[14px]" />
                          <span>editar</span>
                        </button>
                      )}
                      {onExcluirPeriodo && (
                        <button
                          type="button"
                          aria-label={`Excluir período ${periodoNumero}`}
                          onClick={onExcluirPeriodo}
                          className="inline-flex items-center gap-1 rounded-full px-2 py-1 font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted hover:bg-light-error-container dark:hover:bg-dark-error-container hover:text-light-on-error-container dark:hover:text-dark-on-error-container transition-colors duration-state-change ease-state-change whitespace-nowrap"
                        >
                          <MaterialIcon name="delete_outline" className="text-[14px]" />
                          <span>excluir</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </article>
  );
}
