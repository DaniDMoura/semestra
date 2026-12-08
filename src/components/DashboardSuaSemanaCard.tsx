'use client';

import React from 'react';
import { motion } from 'motion/react';
import { DiaGradeSemanal } from '@/domain/agenda';

interface DashboardSuaSemanaCardProps {
  gradeSemanal: DiaGradeSemanal[];
}

const INICIAIS_DIAS: Record<number, string> = {
  1: 'S',
  2: 'T',
  3: 'Q',
  4: 'Q',
  5: 'S',
  6: 'S',
};

export function DashboardSuaSemanaCard({ gradeSemanal }: DashboardSuaSemanaCardProps) {
  const totalEncontros = gradeSemanal.reduce((acc, dia) => acc + dia.blocos.length, 0);
  const maxHorasDia = Math.max(1, ...gradeSemanal.map((dia) => dia.totalHoras));

  return (
    <section
      aria-label="Sua semana"
      className="rounded-2xl bg-[#EEEDE9] text-[#0B0B0D] dark:bg-[#18191C] dark:text-[#F2F1EE] border border-light-outline-variant/40 dark:border-[#2C2E33] p-gutter-lg flex flex-col justify-between gap-gutter-md h-full"
    >
      <header className="flex items-center justify-between gap-2">
        <h2 className="font-body text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
          Sua semana
        </h2>
        <span className="font-metric tabular-nums text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
          {totalEncontros} {totalEncontros === 1 ? 'encontro' : 'encontros'}
        </span>
      </header>

      <div
        className="grid grid-cols-6 gap-2 items-end pt-gutter-sm h-24"
        aria-label="Carga de aulas de segunda a sábado"
      >
        {gradeSemanal.map((dia, index) => {
          const horasDia = dia.totalHoras;
          const alturaPx =
            horasDia === 0 ? 12 : Math.max(20, Math.round((horasDia / maxHorasDia) * 60));

          const barTone = dia.ehHoje
            ? 'bg-navy dark:bg-[#D8E2FF]'
            : horasDia === 0
              ? 'bg-[#D5D4D0] dark:bg-[#2C2E33]'
              : horasDia >= maxHorasDia * 0.7
                ? 'bg-[#22304C] dark:bg-[#9DABCD]'
                : 'bg-[#9DABCD] dark:bg-[#505E7D]';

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
                  dia.ehHoje
                    ? 'text-navy dark:text-[#D8E2FF] font-bold'
                    : 'text-[#59595E] dark:text-[#A1A1A6]'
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
