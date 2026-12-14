'use client';

import React from 'react';
import { ItemMatriz } from '@/domain/types';
import { ItemMatrizResolvido, ROTULO_STATUS_ITEM_MATRIZ } from '@/domain/matriz';
import { calcularMediaParcialMateria } from '@/domain/notas';
import { formatarHoras, formatarNotaPtBr } from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';

interface CursoItemDetalhePanelProps {
  resolvido: ItemMatrizResolvido;
  periodoTitulo?: string;
  onSelecionarItem?: (itemId: string) => void;
  onPlanejarItem?: (resolvido: ItemMatrizResolvido) => void;
  onMarcarConcluido?: (item: ItemMatriz) => void;
  onEditarItem?: (item: ItemMatriz) => void;
  onExcluirItem?: (item: ItemMatriz) => void;
  onFechar?: () => void;
}

function resolverBadgeStatus(resolvido: ItemMatrizResolvido): {
  label: string;
  badgeClass: string;
} {
  switch (resolvido.status) {
    case 'concluida':
      return {
        label: ROTULO_STATUS_ITEM_MATRIZ.concluida.singular.toLowerCase(),
        badgeClass: 'bg-offwhite text-navy dark:bg-blue-deep dark:text-blue-light',
      };
    case 'em_curso':
      return {
        label: ROTULO_STATUS_ITEM_MATRIZ.em_curso.singular.toLowerCase(),
        badgeClass: 'bg-navy text-blue-tint',
      };
    case 'planejada':
      return {
        label: resolvido.item.semestrePlanejado
          ? `no rascunho ${resolvido.item.semestrePlanejado}`
          : ROTULO_STATUS_ITEM_MATRIZ.planejada.singular.toLowerCase(),
        badgeClass: 'bg-blue-tint text-navy dark:bg-blue-deep dark:text-blue-tint',
      };
    case 'disponivel':
      return {
        label: ROTULO_STATUS_ITEM_MATRIZ.disponivel.singular.toLowerCase(),
        badgeClass: 'bg-blue-tint text-navy',
      };
    case 'bloqueada':
      return {
        label: ROTULO_STATUS_ITEM_MATRIZ.bloqueada.singular.toLowerCase(),
        badgeClass: 'bg-offwhite text-offwhite-muted dark:bg-canvas dark:text-on-canvas-muted',
      };
  }
}

export function CursoItemDetalhePanel({
  resolvido,
  periodoTitulo,
  onSelecionarItem,
  onPlanejarItem,
  onMarcarConcluido,
  onEditarItem,
  onExcluirItem,
  onFechar,
}: CursoItemDetalhePanelProps) {
  const { item } = resolvido;
  const badge = resolverBadgeStatus(resolvido);
  const mediaAtual =
    resolvido.status === 'em_curso' && resolvido.materiaAtiva
      ? calcularMediaParcialMateria(resolvido.materiaAtiva)
      : null;
  const eyebrow = item.optativa
    ? 'optativa'
    : `${periodoTitulo ?? `${item.periodo ?? ''}º período`} · obrigatória`;

  return (
    <section
      aria-label="Detalhes da matéria"
      className="rounded-2xl bg-white border border-outline-light dark:bg-charcoal dark:border-outline-dark p-gutter-lg flex flex-col gap-gutter-md"
    >
      <div className="flex flex-col gap-1.5">
        <div className="flex items-center justify-between gap-2">
          <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted truncate">
            {eyebrow}
          </span>
          <div className="flex items-center gap-1.5 shrink-0">
            <span className={`rounded-full px-2.5 py-0.5 font-label text-label-sm ${badge.badgeClass}`}>
              {badge.label}
            </span>
            {onFechar && (
              <button
                type="button"
                onClick={onFechar}
                aria-label="Fechar detalhes"
                className="inline-flex items-center justify-center w-7 h-7 rounded-full bg-offwhite dark:bg-charcoal-elevated text-offwhite-muted dark:text-on-canvas-muted hover:text-navy dark:hover:text-on-canvas transition-colors duration-state-change ease-state-change"
              >
                <MaterialIcon name="close" className="text-[16px]" />
              </button>
            )}
          </div>
        </div>

        <h3 className="font-title text-title-lg text-on-offwhite dark:text-on-canvas">
          {item.nome} ·{' '}
          <span className="font-metric tabular-nums">{formatarHoras(item.cargaHoraria)}</span>
        </h3>

        {resolvido.materiaConcluida?.notaFinal !== undefined &&
          resolvido.materiaConcluida?.notaFinal !== null && (
            <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
              nota final{' '}
              <strong className="font-metric tabular-nums text-navy dark:text-blue-tint font-medium">
                {formatarNotaPtBr(resolvido.materiaConcluida.notaFinal)}
              </strong>
            </span>
          )}

        {mediaAtual !== null && (
          <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
            média atual{' '}
            <strong className="font-metric tabular-nums text-navy dark:text-blue-tint font-medium">
              {formatarNotaPtBr(mediaAtual)}
            </strong>
          </span>
        )}
      </div>

      <div className="border-t border-outline-light dark:border-outline-dark pt-gutter-md flex flex-col gap-gutter-md">
        <div className="flex flex-col gap-1">
          <span className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted">
            pré-requisitos
          </span>
          {resolvido.preRequisitos.length === 0 ? (
            <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
              Nenhum pré-requisito
            </p>
          ) : (
            <p className="font-body text-body-md text-on-offwhite dark:text-on-charcoal">
              {resolvido.preRequisitos.map((p) => p.nome).join(', ')}
            </p>
          )}
        </div>

        <div className="flex flex-col gap-1.5">
          <span className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted">
            desbloqueia
          </span>
          {resolvido.dependentes.length === 0 ? (
            <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
              Nenhuma matéria depende desta
            </p>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5">
              {resolvido.dependentes.map((dep) => (
                <button
                  key={dep.id}
                  type="button"
                  onClick={() => onSelecionarItem?.(dep.id)}
                  className="rounded-full bg-offwhite border border-outline-light dark:bg-canvas dark:border-outline-dark px-3 py-1 font-label text-label-sm text-on-offwhite dark:text-on-charcoal hover:border-navy dark:hover:border-blue-light transition-colors duration-state-change ease-state-change"
                >
                  {dep.nome}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {(onPlanejarItem || onMarcarConcluido || onEditarItem || onExcluirItem) && (
        <div className="border-t border-outline-light dark:border-outline-dark pt-gutter-md flex flex-col gap-2">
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
                  className="inline-flex items-center gap-1.5 rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-3.5 py-1.5 font-label text-label-sm hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change"
                >
                  <MaterialIcon
                    name={resolvido.status === 'planejada' ? 'edit_calendar' : 'event_upcoming'}
                    className="text-[15px]"
                  />
                  <span>{resolvido.status === 'planejada' ? 'Editar plano' : 'Planejar'}</span>
                </button>
              )}

            {resolvido.status !== 'concluida' && onMarcarConcluido && (
              <button
                type="button"
                aria-label={`Já cursada / Dispensada: ${item.nome}`}
                onClick={() => onMarcarConcluido(item)}
                className="inline-flex items-center gap-1.5 rounded-full bg-offwhite dark:bg-charcoal-elevated px-3.5 py-1.5 font-label text-label-sm text-navy dark:text-blue-tint hover:bg-bar-inactive dark:hover:bg-blue-mid transition-colors duration-state-change ease-state-change"
              >
                <MaterialIcon name="check_circle" className="text-[15px]" />
                <span>Já cursada / Dispensada</span>
              </button>
            )}
          </div>

          {(onEditarItem || onExcluirItem) && (
            <div className="flex items-center gap-2 pt-0.5">
              {onEditarItem && (
                <button
                  type="button"
                  aria-label={`Editar ${item.nome}`}
                  onClick={() => onEditarItem(item)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-outline-light dark:border-outline-dark px-3 py-1 font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted hover:text-navy dark:hover:text-on-canvas hover:border-navy dark:hover:border-blue-light transition-colors duration-state-change ease-state-change"
                >
                  <MaterialIcon name="edit" className="text-[14px]" />
                  <span>editar</span>
                </button>
              )}
              {onExcluirItem && (
                <button
                  type="button"
                  aria-label={`Excluir ${item.nome}`}
                  onClick={() => onExcluirItem(item)}
                  className="inline-flex items-center gap-1.5 rounded-full border border-outline-light dark:border-outline-dark px-3 py-1 font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted hover:bg-light-error-container dark:hover:bg-dark-error-container hover:text-light-on-error-container dark:hover:text-dark-on-error-container hover:border-transparent transition-colors duration-state-change ease-state-change"
                >
                  <MaterialIcon name="delete_outline" className="text-[14px]" />
                  <span>excluir</span>
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
