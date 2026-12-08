'use client';

import React from 'react';
import { motion } from 'motion/react';
import { PontoEvolucaoCR } from '@/domain/historico';
import { formatarNotaPtBr } from '@/domain/formatters';

interface GraficoEvolucaoCRProps {
  pontos: PontoEvolucaoCR[];
}

const TONAL_BAR_FILLS = ['#D5D4D0', '#9DABCD', '#394764', '#22304C', '#071732'] as const;

function corBarraTonal(index: number, total: number): string {
  if (total <= 1) return '#071732';
  const ratio = index / (total - 1);
  const bucket = Math.min(
    TONAL_BAR_FILLS.length - 1,
    Math.round(ratio * (TONAL_BAR_FILLS.length - 1)),
  );
  return TONAL_BAR_FILLS[bucket];
}

export function GraficoEvolucaoCR({ pontos }: GraficoEvolucaoCRProps) {
  const width = 520;
  const height = 132;
  const padX = 20;
  const padTop = 24;
  const padBottom = 26;
  const innerW = width - padX * 2;
  const innerH = height - padTop - padBottom;

  const periodoIntervalo =
    pontos.length >= 2
      ? `${pontos[0].semestreNome} – ${pontos[pontos.length - 1].semestreNome}`
      : pontos.length === 1
        ? pontos[0].semestreNome
        : null;

  const valores = pontos.map((p) => p.crAcumulado);
  const minVal = valores.length > 0 ? Math.max(0, Math.floor(Math.min(...valores) - 1.5)) : 0;
  const maxVal = 10;
  const span = Math.max(1, maxVal - minVal);

  const count = Math.max(1, pontos.length);
  const slotW = innerW / count;
  const barW = Math.min(64, Math.max(24, slotW * 0.56));

  return (
    <div className="rounded-2xl bg-bento-surface text-bento-ink dark:bg-nocturne-surface dark:text-nocturne-ink border border-light-outline-variant/40 dark:border-nocturne-border p-gutter-lg flex flex-col gap-gutter-sm">
      <div className="flex items-center justify-between gap-gutter-sm">
        <span className="font-body text-body-sm text-bento-muted dark:text-nocturne-muted">
          Evolução por período
        </span>
        {periodoIntervalo && (
          <span className="font-metric tabular-nums text-body-sm text-navy dark:text-midnight-accent">
            {periodoIntervalo}
          </span>
        )}
      </div>

      {pontos.length === 0 ? (
        <div
          role="img"
          aria-label="Evolução do CR sem semestres concluídos"
          className="h-24 rounded-xl border border-dashed border-light-outline-variant dark:border-nocturne-border flex items-center justify-center px-gutter-md text-center"
        >
          <p className="font-body text-body-sm text-bento-muted dark:text-nocturne-muted">
            Lance matérias no histórico ou feche seu semestre para ver a curva de evolução do CR.
          </p>
        </div>
      ) : (
        <svg
          role="img"
          aria-label="Evolução do CR acumulado semestre a semestre"
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-32 overflow-visible"
        >
          {pontos.map((ponto, idx) => {
            const isLatest = idx === pontos.length - 1;
            const normalized = Math.max(0.18, Math.min(1, (ponto.crAcumulado - minVal) / span));
            const barH = Math.max(18, normalized * innerH);
            const cx = padX + slotW * idx + slotW / 2;
            const x = cx - barW / 2;
            const y = padTop + (innerH - barH);
            const fill = corBarraTonal(idx, pontos.length);

            return (
              <g key={ponto.semestreId}>
                <text
                  x={cx}
                  y={y - 7}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight={isLatest ? '600' : '500'}
                  className={`font-metric tabular-nums ${
                    isLatest
                      ? 'fill-navy dark:fill-midnight-ice'
                      : 'fill-bento-muted dark:fill-nocturne-muted'
                  }`}
                >
                  {formatarNotaPtBr(ponto.crAcumulado, 2)}
                </text>

                <motion.rect
                  x={x}
                  width={barW}
                  rx={barW / 2}
                  ry={barW / 2}
                  fill={fill}
                  className={isLatest ? 'dark:fill-midnight-ice' : 'dark:opacity-90'}
                  initial={{ height: 0, y: padTop + innerH }}
                  animate={{ height: barH, y }}
                  transition={{
                    duration: 0.35,
                    delay: idx * 0.04,
                    ease: [0.2, 0, 0, 1],
                  }}
                />

                <text
                  x={cx}
                  y={height - 6}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight={isLatest ? '600' : '500'}
                  className={`font-metric tabular-nums ${
                    isLatest
                      ? 'fill-navy dark:fill-midnight-ice'
                      : 'fill-bento-muted dark:fill-nocturne-muted'
                  }`}
                >
                  {ponto.semestreNome}
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
}
