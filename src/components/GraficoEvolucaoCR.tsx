'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { PontoEvolucaoCR } from '@/domain/historico';
import { formatarNotaPtBr } from '@/domain/formatters';

interface GraficoEvolucaoCRProps {
  pontos: PontoEvolucaoCR[];
  onLancarHistorico?: () => void;
  possuiSemestreAtivo?: boolean;
}

const TONAL_BAR_FILL_CLASSES = [
  'fill-bar-inactive',
  'fill-blue-soft',
  'fill-blue-slate',
  'fill-blue-mid',
  'fill-navy',
] as const;

const SLOTS_FUTUROS_1_PERIODO = [0, 1, 2, 3] as const;
const SLOTS_VAZIOS_0_PERIODOS = [0, 1, 2, 3, 4] as const;

function classeBarraTonal(index: number, total: number): string {
  if (total <= 1) return 'fill-navy';
  const ratio = index / (total - 1);
  const bucket = Math.min(
    TONAL_BAR_FILL_CLASSES.length - 1,
    Math.round(ratio * (TONAL_BAR_FILL_CLASSES.length - 1)),
  );
  return TONAL_BAR_FILL_CLASSES[bucket];
}

function sanitizarValorCr(valor: number): number {
  if (!Number.isFinite(valor)) return 0;
  return Math.min(10, Math.max(0, valor));
}

export function GraficoEvolucaoCR({
  pontos,
  onLancarHistorico,
  possuiSemestreAtivo = false,
}: GraficoEvolucaoCRProps) {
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

  const valores = pontos.map((p) => sanitizarValorCr(p.crAcumulado));
  const minVal = valores.length > 0 ? Math.max(0, Math.floor(Math.min(...valores) - 1.5)) : 0;
  const maxVal = 10;
  const span = Math.max(1, maxVal - minVal);

  const count = Math.max(1, pontos.length);
  const slotW = innerW / count;
  const barW = Math.min(64, Math.max(24, slotW * 0.56));

  return (
    <div className="rounded-xl lg:rounded-2xl bg-white border border-outline-light dark:border-transparent dark:bg-offwhite text-on-offwhite p-gutter-lg flex flex-col justify-between gap-gutter-sm h-full">
      <div className="flex items-center justify-between gap-gutter-sm">
        <span className="font-body text-body-sm text-offwhite-muted">
          evolução por período
        </span>
        {periodoIntervalo && (
          <span className="font-metric tabular-nums text-body-sm text-navy">
            {periodoIntervalo}
          </span>
        )}
      </div>

      {pontos.length === 0 ? (
        <div
          data-testid="grafico-evolucao-vazio"
          className="flex flex-col gap-gutter-sm pt-gutter-xs"
        >
          <div
            role="img"
            aria-label="Evolução do CR sem semestres concluídos"
            className="grid grid-cols-5 gap-2 items-end"
          >
            {SLOTS_VAZIOS_0_PERIODOS.map((slot) => (
              <div
                key={slot}
                aria-hidden="true"
                className="w-full h-10 rounded-full border border-dashed border-bar-inactive"
              />
            ))}
          </div>
          <p className="font-body text-body-sm text-offwhite-muted">
            Lance matérias no histórico ou feche seu semestre ativo para acompanhar a evolução do CR.
          </p>
          {(onLancarHistorico || possuiSemestreAtivo) && (
            <div className="flex flex-wrap items-center gap-gutter-xs pt-0.5">
              {onLancarHistorico && (
                <button
                  type="button"
                  onClick={onLancarHistorico}
                  className="inline-flex items-center justify-center rounded-full bg-navy text-on-navy px-3 py-1.5 font-label text-label-sm hover:bg-blue-mid transition-colors duration-state-change ease-state-change"
                >
                  + lançar histórico rápido
                </button>
              )}
              {possuiSemestreAtivo && (
                <Link
                  href="/semestres/fechar"
                  className="inline-flex items-center justify-center rounded-full border border-outline-light bg-white dark:bg-offwhite text-navy px-3 py-1.5 font-label text-label-sm hover:bg-blue-ice transition-colors duration-state-change ease-state-change"
                >
                  fechar semestre
                </Link>
              )}
            </div>
          )}
        </div>
      ) : pontos.length === 1 ? (
        (() => {
          const unico = pontos[0];
          const valorSeguro = sanitizarValorCr(unico.crAcumulado);
          const alturaPx = Math.max(40, Math.min(84, Math.round((valorSeguro / 10) * 84)));
          return (
            <div className="flex flex-col gap-gutter-xs pt-gutter-xs">
              <div
                role="img"
                data-testid="grafico-evolucao-1-periodo"
                aria-label={`Evolução do CR — 1 período concluído (${unico.semestreNome}: ${formatarNotaPtBr(valorSeguro, 2)})`}
                className="grid grid-cols-5 gap-2 lg:gap-2.5 items-end"
              >
                <div className="flex flex-col items-center gap-1">
                  <span className="font-metric tabular-nums text-label-sm font-semibold text-navy">
                    {formatarNotaPtBr(valorSeguro, 2)}
                  </span>
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: alturaPx }}
                    transition={{ duration: 0.35, ease: [0.2, 0, 0, 1] }}
                    className="w-full rounded-full bg-navy"
                  />
                  <span className="font-metric tabular-nums text-label-sm font-semibold text-navy">
                    {unico.semestreNome}
                  </span>
                </div>
                {SLOTS_FUTUROS_1_PERIODO.map((slot) => (
                  <div
                    key={slot}
                    aria-hidden="true"
                    className="flex flex-col items-center gap-1"
                  >
                    <div className="w-full h-12 rounded-full border border-dashed border-bar-inactive" />
                    <span className="h-4" />
                  </div>
                ))}
              </div>
              <p className="font-body text-body-sm text-offwhite-muted">
                Feche o próximo semestre ou lance outro período para comparar a tendência.
              </p>
            </div>
          );
        })()
      ) : (
        <svg
          role="img"
          data-testid="grafico-evolucao-multi"
          aria-label="Evolução do CR acumulado semestre a semestre"
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-32 overflow-visible"
        >
          {pontos.map((ponto, idx) => {
            const valorSeguro = sanitizarValorCr(ponto.crAcumulado);
            const isLatest = idx === pontos.length - 1;
            const normalized = Math.max(0.18, Math.min(1, (valorSeguro - minVal) / span));
            const barH = Math.max(18, normalized * innerH);
            const cx = padX + slotW * idx + slotW / 2;
            const x = cx - barW / 2;
            const y = padTop + (innerH - barH);
            const fillClass = classeBarraTonal(idx, pontos.length);

            return (
              <g key={ponto.semestreId}>
                <text
                  x={cx}
                  y={y - 7}
                  textAnchor="middle"
                  fontSize="11"
                  fontWeight={isLatest ? '600' : '500'}
                  className={`font-metric tabular-nums ${
                    isLatest ? 'fill-navy' : 'fill-offwhite-muted'
                  }`}
                >
                  {formatarNotaPtBr(valorSeguro, 2)}
                </text>

                <motion.rect
                  x={x}
                  width={barW}
                  rx={barW / 2}
                  ry={barW / 2}
                  className={fillClass}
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
                    isLatest ? 'fill-navy' : 'fill-offwhite-muted'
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
