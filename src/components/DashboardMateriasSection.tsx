'use client';

import React from 'react';
import Link from 'next/link';
import { Materia, RegrasAprovacao } from '@/domain/types';
import { calcularMediaAtual, calcularResumoFaltas } from '@/domain/calculations';
import { classesBadgeSituacao, formatarHoras, formatarNotaPtBr } from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';

interface DashboardMateriasSectionProps {
  materiasAtivas: Materia[];
  regrasAprovacao?: RegrasAprovacao;
  variant: 'overview' | 'expanded';
  onExpandir?: () => void;
}

const ICON_BADGE_TONES = [
  'bg-navy text-on-navy',
  'bg-[#22304C] text-on-navy',
  'bg-[#394764] text-on-navy',
];

export function DashboardMateriasSection({
  materiasAtivas,
  regrasAprovacao,
  variant,
  onExpandir,
}: DashboardMateriasSectionProps) {
  if (materiasAtivas.length === 0) {
    return (
      <section aria-label="Minhas Matérias" className="flex flex-col gap-gutter-sm">
        <div className="rounded-2xl bg-[#EEEDE9] text-[#0B0B0D] dark:bg-[#18191C] dark:text-[#F2F1EE] border border-light-outline-variant/40 dark:border-[#2C2E33] p-gutter-xl flex flex-col items-center text-center gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <p className="font-title text-title-md text-[#0B0B0D] dark:text-[#F2F1EE]">
              Nenhuma matéria neste semestre
            </p>
            <p className="font-body text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
              Cadastre suas matérias para acompanhar encontros, faltas e notas em um só lugar.
            </p>
          </div>
          <Link
            href="/materias/nova"
            className="inline-flex items-center gap-gutter-xs rounded-full bg-navy text-on-navy dark:bg-[#EEEDE9] dark:text-[#0B0B0D] px-gutter-lg py-gutter-sm font-label text-label-lg hover:opacity-90 transition-opacity duration-state-change"
          >
            <MaterialIcon name="add" className="text-[18px]" />
            <span>Cadastrar primeira matéria</span>
          </Link>
        </div>
      </section>
    );
  }

  if (variant === 'expanded') {
    return (
      <section aria-label="Minhas Matérias" className="flex flex-col gap-gutter-md">
        <div className="flex items-baseline justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-[#F2F1EE]">
            Minhas Matérias
          </h2>
          <span className="font-metric tabular-nums text-metric-sm text-light-on-surface-variant dark:text-[#A1A1A6]">
            {materiasAtivas.length} {materiasAtivas.length === 1 ? 'ativa' : 'ativas'}
          </span>
        </div>

        <ul className="grid grid-cols-1 md:grid-cols-2 gap-gutter-sm">
          {materiasAtivas.map((materia, index) => {
            const resumoFaltas = calcularResumoFaltas(materia);
            const mediaAtual = calcularMediaAtual(materia, regrasAprovacao);
            const faltasCriticas =
              resumoFaltas.estourado ||
              resumoFaltas.percentualConsumido >= 75 ||
              resumoFaltas.encontrosRestantes <= 1;

            return (
              <li key={materia.id}>
                <Link
                  href={`/materias/${materia.id}`}
                  className="flex flex-col gap-gutter-sm rounded-2xl bg-[#EEEDE9] text-[#0B0B0D] dark:bg-[#18191C] dark:text-[#F2F1EE] border border-light-outline-variant/40 dark:border-[#2C2E33] p-gutter-lg hover:bg-white dark:hover:bg-[#23252A] transition-colors duration-state-change h-full justify-between"
                >
                  <div className="flex items-center justify-between gap-gutter-md">
                    <div className="flex items-center gap-gutter-md min-w-0">
                      <span
                        className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                          ICON_BADGE_TONES[index % ICON_BADGE_TONES.length]
                        }`}
                      >
                        <MaterialIcon name={materia.icone} className="text-[20px]" />
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="font-title text-title-md text-[#0B0B0D] dark:text-[#F2F1EE] truncate">
                          {materia.nome}
                        </span>
                        <span className="font-body text-body-sm text-[#59595E] dark:text-[#A1A1A6] truncate">
                          {formatarHoras(materia.cargaHoraria)}
                          {materia.professor ? ` · ${materia.professor}` : ''}
                        </span>
                      </div>
                    </div>

                    <span className="font-metric tabular-nums text-metric-lg text-navy dark:text-[#D8E2FF] shrink-0">
                      {mediaAtual !== null ? formatarNotaPtBr(mediaAtual) : '—'}
                    </span>
                  </div>

                  <div className="flex items-center justify-between gap-gutter-sm border-t border-light-outline-variant/50 dark:border-[#2C2E33] pt-gutter-sm">
                    <span
                      className={`font-body text-body-sm ${
                        resumoFaltas.estourado
                          ? 'text-light-error dark:text-dark-error font-bold'
                          : faltasCriticas
                            ? 'text-light-warning dark:text-dark-warning font-bold'
                            : 'text-[#59595E] dark:text-[#A1A1A6]'
                      }`}
                    >
                      {resumoFaltas.estourado
                        ? `Limite estourado (${formatarHoras(resumoFaltas.horasFaltadas)} / ${formatarHoras(resumoFaltas.limiteHoras)})`
                        : `Faltas: ${formatarHoras(resumoFaltas.horasFaltadas)} / ${formatarHoras(resumoFaltas.limiteHoras)} · Restam ${formatarHoras(resumoFaltas.horasRestantes)}`}
                    </span>

                    <span
                      className={`shrink-0 rounded-full px-gutter-sm py-gutter-xs font-label text-label-sm ${classesBadgeSituacao(materia.situacao)}`}
                    >
                      {materia.situacao}
                    </span>
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    );
  }

  // Overview compact bento list
  return (
    <section
      aria-label="Minhas Matérias"
      className="rounded-2xl bg-[#EEEDE9] text-[#0B0B0D] dark:bg-[#18191C] dark:text-[#F2F1EE] border border-light-outline-variant/40 dark:border-[#2C2E33] p-gutter-lg flex flex-col gap-gutter-sm"
    >
      <header className="flex items-center justify-between gap-gutter-sm">
        <div className="flex items-baseline gap-2">
          <h2 className="font-body text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
            Minhas Matérias
          </h2>
          <span className="font-metric tabular-nums text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
            · {materiasAtivas.length} {materiasAtivas.length === 1 ? 'ativa' : 'ativas'}
          </span>
        </div>

        {onExpandir && (
          <button
            type="button"
            onClick={onExpandir}
            className="font-label text-label-sm text-navy dark:text-[#B8C6EA] hover:underline shrink-0"
          >
            Expandir
          </button>
        )}
      </header>

      <ul className="flex flex-col divide-y divide-light-outline-variant/50 dark:divide-[#2C2E33]">
        {materiasAtivas.map((materia, index) => {
          const resumoFaltas = calcularResumoFaltas(materia);
          const mediaAtual = calcularMediaAtual(materia, regrasAprovacao);
          const faltasCriticas =
            resumoFaltas.estourado ||
            resumoFaltas.percentualConsumido >= 75 ||
            resumoFaltas.encontrosRestantes <= 1;

          return (
            <li key={materia.id}>
              <Link
                href={`/materias/${materia.id}`}
                className="py-gutter-md first:pt-1 last:pb-0 flex flex-col gap-gutter-xs hover:opacity-85 transition-opacity duration-state-change"
              >
                <div className="flex items-center justify-between gap-gutter-sm">
                  <div className="flex items-center gap-gutter-md min-w-0">
                    <span
                      className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                        ICON_BADGE_TONES[index % ICON_BADGE_TONES.length]
                      }`}
                    >
                      <MaterialIcon name={materia.icone} className="text-[18px]" />
                    </span>
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-title-md text-[#0B0B0D] dark:text-[#F2F1EE] truncate">
                        {materia.nome}
                      </span>
                      <span className="font-body text-body-sm text-[#59595E] dark:text-[#A1A1A6] truncate">
                        {formatarHoras(materia.cargaHoraria)}
                        {materia.professor ? ` · ${materia.professor}` : ''}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`rounded-full px-gutter-sm py-0.5 font-label text-label-sm ${classesBadgeSituacao(materia.situacao)}`}
                    >
                      {materia.situacao}
                    </span>
                    <span className="font-metric tabular-nums text-metric-sm text-navy dark:text-[#D8E2FF]">
                      {mediaAtual !== null ? `Média ${formatarNotaPtBr(mediaAtual)}` : 'Sem notas'}
                    </span>
                  </div>
                </div>

                <div className="pl-12">
                  <span
                    className={`font-body text-body-sm ${
                      resumoFaltas.estourado
                        ? 'text-light-error dark:text-dark-error font-bold'
                        : faltasCriticas
                          ? 'text-light-warning dark:text-dark-warning font-bold'
                          : 'text-[#59595E] dark:text-[#A1A1A6]'
                    }`}
                  >
                    {resumoFaltas.estourado
                      ? `Limite estourado (${formatarHoras(resumoFaltas.horasFaltadas)} / ${formatarHoras(resumoFaltas.limiteHoras)})`
                      : `Faltas: ${formatarHoras(resumoFaltas.horasFaltadas)} / ${formatarHoras(resumoFaltas.limiteHoras)} · Restam ${formatarHoras(resumoFaltas.horasRestantes)}`}
                  </span>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
