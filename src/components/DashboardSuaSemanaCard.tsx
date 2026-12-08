'use client';

import React from 'react';
import { motion } from 'motion/react';
import { DiaGradeSemanal } from '@/domain/agenda';

interface DashboardSuaSemanaCardProps {
  gradeSemanal: DiaGradeSemanal[];
  className?: string;
}

const INICIAIS_DIAS: Record<number, string> = {
  1: 'S',
  2: 'T',
  3: 'Q',
  4: 'Q',
  5: 'S',
  6: 'S',
};

export function DashboardSuaSemanaCard({
  gradeSemanal,
  className = '',
}: DashboardSuaSemanaCardProps) {
  const totalEncontros = gradeSemanal.reduce((acc, dia) => acc + dia.blocos.length, 0);
  const maxHorasDia = Math.max(1, ...gradeSemanal.map((dia) => dia.totalHoras));

  return (
    <section
      aria-label="Sua semana"
      className={`rounded-xl bg-white border border-outline-light dark:border-transparent dark:bg-offwhite text-on-offwhite p-gutter-lg flex flex-col justify-between h-full ${className}`}
    >
      <header className="flex items-center justify-between gap-2">
        <h2 className="font-body text-body-sm text-offwhite-muted">sua semana</h2>
        <span className="font-body text-body-sm text-offwhite-muted font-metric tabular-nums">
          {totalEncontros} {totalEncontros === 1 ? 'encontro' : 'encontros'}
        </span>
      </header>

      <div
        className="grid grid-cols-6 gap-1.5 lg:gap-2 items-end pt-gutter-md h-24"
        aria-label="Carga de aulas de segunda a sábado"
      >
        {gradeSemanal.map((dia, index) => {
          const horasDia = dia.totalHoras;
          const alturaPx =
            horasDia === 0 ? 16 : Math.max(24, Math.round((horasDia / maxHorasDia) * 56));

          const barTone = dia.ehHoje
            ? 'bg-navy'
            : horasDia === 0
              ? 'bg-bar-inactive'
              : horasDia >= maxHorasDia * 0.7
                ? 'bg-blue-slate'
                : 'bg-blue-soft';

          return (
            <div
              key={dia.diaSemana}
              data-testid="barra-dia-semana"
              className="flex flex-col items-center justify-end gap-1.5 h-full"
              title={`${dia.nomeDia}: ${dia.blocos.length} ${
                dia.blocos.length === 1 ? 'encontro' : 'encontros'
              }${dia.ehHoje ? ' (hoje)' : ''}`}
            >
              <motion.div
                initial={{ scaleY: 0 }}
                animate={{ scaleY: 1 }}
                transition={{
                  duration: 0.35,
                  delay: index * 0.04,
                  ease: [0.2, 0, 0, 1],
                }}
                style={{ height: `${alturaPx}px`, transformOrigin: 'bottom' }}
                className={`w-full rounded-full ${barTone}`}
              />
              <span
                className={`font-label text-label-sm ${
                  dia.ehHoje ? 'text-navy font-semibold' : 'text-offwhite-muted'
                }`}
              >
                {INICIAIS_DIAS[dia.diaSemana] ?? dia.nomeDia.charAt(0)}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}
