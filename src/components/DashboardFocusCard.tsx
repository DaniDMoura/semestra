'use client';

import React from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { AulaDeHoje } from '@/domain/calculations';
import { AlertaFoco } from '@/domain/alertas';
import { encontroJaRegistradoNaData } from '@/domain/faltas';
import { formatarHoras } from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';

interface DashboardFocusCardProps {
  aulasDeHoje: AulaDeHoje[];
  encontrosPendentesHoje: AulaDeHoje[];
  alertasFoco: AlertaFoco[];
  dataHojeIso: string;
  ocupado: boolean;
  onRegistrarFalta: (aula: AulaDeHoje) => void;
  onFalteiDiaTodo: () => void;
}

export function DashboardFocusCard({
  aulasDeHoje,
  encontrosPendentesHoje,
  alertasFoco,
  dataHojeIso,
  ocupado,
  onRegistrarFalta,
  onFalteiDiaTodo,
}: DashboardFocusCardProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, delay: 0.08, ease: [0.2, 0, 0, 1] }}
      className="rounded-2xl bg-navy text-on-navy p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-md lg:gap-gutter-lg"
    >
      {/* Aulas de Hoje */}
      <section aria-label="Aulas de Hoje" className="flex flex-col gap-gutter-md">
        <header className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-blue-mid text-on-blue-mid px-3.5 py-1.5">
            <MaterialIcon name="flare" className="text-[15px] text-blue-tint" />
            <h2 className="font-label text-label-sm">
              aulas de hoje ·{' '}
              <span className="font-metric tabular-nums">
                {aulasDeHoje.length} {aulasDeHoje.length === 1 ? 'matéria' : 'matérias'}
              </span>
            </h2>
          </div>

          {aulasDeHoje.length > 0 && (
            <button
              type="button"
              disabled={ocupado || encontrosPendentesHoje.length === 0}
              onClick={onFalteiDiaTodo}
              className="rounded-full bg-blue-deep text-blue-tint px-3 py-1 font-label text-label-sm hover:bg-blue-mid disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change ease-state-change"
            >
              {encontrosPendentesHoje.length === 0 ? 'dia registrado' : 'faltei o dia todo'}
            </button>
          )}
        </header>

        {aulasDeHoje.length === 0 ? (
          <div className="rounded-xl bg-blue-deep p-gutter-lg flex flex-col items-center text-center gap-gutter-xs">
            <MaterialIcon name="event_available" className="text-[26px] text-blue-light" />
            <p className="font-title text-title-md text-on-blue-deep">
              Nenhuma aula agendada para hoje.
            </p>
            <p className="font-body text-body-sm text-blue-light">
              Aproveite para revisar conteúdos, adiantar trabalhos ou organizar sua agenda.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col divide-y divide-blue-mid">
            {aulasDeHoje.map((aula) => {
              const faltaRegistrada = encontroJaRegistradoNaData(
                aula.materia,
                aula.encontro.id,
                dataHojeIso,
              );

              return (
                <li
                  key={aula.encontro.id}
                  data-testid="aula-hoje-item"
                  className="py-gutter-md first:pt-0 last:pb-0 flex items-center justify-between gap-gutter-md"
                >
                  <Link
                    href={`/materias/${aula.materia.id}`}
                    className="flex items-center gap-gutter-md min-w-0 flex-1 hover:opacity-85 transition-opacity duration-state-change ease-state-change"
                  >
                    <div className="w-10 h-10 shrink-0 rounded-full bg-blue-mid flex items-center justify-center text-blue-tint">
                      <MaterialIcon name={aula.materia.icone} className="text-[20px]" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-title-md text-on-navy truncate">
                        {aula.materia.nome}
                      </span>
                      <span className="font-body text-body-sm text-blue-light truncate">
                        <span className="font-metric tabular-nums">
                          {aula.encontro.horarioInicio}
                        </span>{' '}
                        · {aula.localExibicao} ·{' '}
                        <span className="font-metric tabular-nums">
                          {formatarHoras(aula.encontro.duracaoHoras)}
                        </span>
                      </span>
                    </div>
                  </Link>

                  {faltaRegistrada ? (
                    <button
                      type="button"
                      disabled
                      className="shrink-0 inline-flex items-center gap-1 rounded-full bg-blue-tint text-on-blue-tint px-3 py-1.5 font-label text-label-sm"
                    >
                      <MaterialIcon name="check" className="text-[15px]" />
                      <span>registrada</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => onRegistrarFalta(aula)}
                      className="shrink-0 rounded-full bg-blue-mid hover:bg-blue-slate text-on-blue-mid px-3.5 py-1.5 font-label text-label-sm disabled:opacity-50 transition-colors duration-state-change ease-state-change"
                    >
                      + falta
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Onde focar agora — Blue-Toned Focus Radar Strip */}
      <section
        aria-label="Onde focar agora"
        className="rounded-xl bg-blue-deep p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-sm"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-label text-label-sm text-blue-soft">onde focar agora</h2>
          {alertasFoco.length === 0 ? (
            <span className="font-label text-label-sm text-blue-tint shrink-0">tudo em dia</span>
          ) : (
            <span className="font-label text-label-sm font-metric tabular-nums text-blue-tint shrink-0">
              {alertasFoco.length} {alertasFoco.length === 1 ? 'alerta' : 'alertas'}
            </span>
          )}
        </div>

        {alertasFoco.length === 0 ? (
          <div className="flex items-start gap-gutter-sm pt-1">
            <MaterialIcon
              name="check_circle"
              className="text-[18px] text-blue-tint shrink-0 mt-0.5"
            />
            <div className="flex flex-col gap-0.5 min-w-0">
              <p className="font-title text-title-md text-on-blue-deep">
                Tudo sob controle por aqui.
              </p>
              <p className="font-body text-body-sm text-blue-light">
                Nenhuma matéria com faltas críticas, média em risco ou avaliação nos próximos 7
                dias.
              </p>
            </div>
          </div>
        ) : (
          <ul className="flex flex-col divide-y divide-blue-mid/70">
            {alertasFoco.map((alerta) => {
              const ehErro = alerta.severidade === 'error';
              return (
                <li
                  key={alerta.id}
                  data-testid="alerta-foco-item"
                  className="py-2 first:pt-0 last:pb-0"
                >
                  <Link
                    href={`/materias/${alerta.materiaId}?tab=${alerta.abaDestino}`}
                    data-severidade={alerta.severidade}
                    className="flex items-center justify-between gap-gutter-sm group"
                  >
                    <div className="flex items-start gap-gutter-sm min-w-0">
                      <span
                        className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center mt-0.5 ${
                          ehErro
                            ? 'bg-dark-error-container text-dark-error'
                            : 'bg-blue-tint/10 text-blue-tint'
                        }`}
                      >
                        <MaterialIcon
                          name={ehErro ? 'priority_high' : 'warning'}
                          className="text-[15px]"
                        />
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="font-body text-body-md text-on-blue-deep group-hover:text-blue-tint truncate transition-colors duration-state-change ease-state-change">
                          {alerta.materiaNome}
                        </span>
                        <span
                          className={`font-body text-body-sm ${
                            ehErro ? 'text-dark-error font-medium' : 'text-blue-light'
                          }`}
                        >
                          {alerta.descricao}
                        </span>
                      </div>
                    </div>
                    <MaterialIcon
                      name="arrow_forward"
                      className="text-[18px] text-blue-light group-hover:text-blue-tint shrink-0 transition-colors duration-state-change ease-state-change"
                    />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </motion.div>
  );
}
