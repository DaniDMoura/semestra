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
  const possuiAlertaErro = alertasFoco.some((a) => a.severidade === 'error');

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, delay: 0.08, ease: [0.2, 0, 0, 1] }}
      className="rounded-2xl bg-navy text-on-navy p-gutter-lg lg:p-gutter-xl flex flex-col gap-gutter-lg"
    >
      {/* Aulas de Hoje */}
      <section aria-label="Aulas de Hoje" className="flex flex-col gap-gutter-md">
        <header className="flex flex-wrap items-center justify-between gap-gutter-sm">
          <div className="inline-flex items-center gap-1.5 rounded-full bg-midnight-elevated text-on-navy px-3.5 py-1.5">
            <MaterialIcon name="flare" className="text-[15px] text-midnight-ice" />
            <h2 className="font-label text-label-sm">
              Aulas de Hoje ·{' '}
              <span className="font-metric tabular-nums">
                {aulasDeHoje.length} {aulasDeHoje.length === 1 ? 'encontro' : 'encontros'}
              </span>
            </h2>
          </div>

          {aulasDeHoje.length > 0 && (
            <button
              type="button"
              disabled={ocupado || encontrosPendentesHoje.length === 0}
              onClick={onFalteiDiaTodo}
              className="inline-flex items-center gap-1.5 rounded-full bg-midnight-surface text-midnight-accent px-3 py-1.5 font-label text-label-sm hover:bg-midnight-elevated hover:text-on-navy disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-state-change"
            >
              <MaterialIcon name="event_busy" className="text-[15px]" />
              <span>
                {encontrosPendentesHoje.length === 0 ? 'Dia registrado' : 'Faltei o dia todo'}
              </span>
            </button>
          )}
        </header>

        {aulasDeHoje.length === 0 ? (
          <div className="rounded-xl bg-midnight-surface p-gutter-lg flex flex-col items-center text-center gap-gutter-xs">
            <MaterialIcon name="event_available" className="text-[26px] text-midnight-accent" />
            <p className="font-title text-title-md text-on-navy">
              Nenhuma aula agendada para hoje.
            </p>
            <p className="font-body text-body-sm text-midnight-accent">
              Aproveite para revisar conteúdos, adiantar trabalhos ou organizar sua agenda.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col divide-y divide-midnight-elevated">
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
                    className="flex items-center gap-gutter-md min-w-0 flex-1 hover:opacity-85 transition-opacity duration-state-change"
                  >
                    <div className="w-10 h-10 shrink-0 rounded-full bg-midnight-surface flex items-center justify-center text-midnight-ice">
                      <MaterialIcon name={aula.materia.icone} className="text-[20px]" />
                    </div>
                    <div className="flex flex-col min-w-0">
                      <span className="font-title text-title-md text-on-navy truncate">
                        {aula.materia.nome}
                      </span>
                      <span className="font-body text-body-sm text-midnight-accent truncate">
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
                      className="shrink-0 inline-flex items-center gap-1 rounded-full bg-midnight-ice text-navy px-3 py-1.5 font-label text-label-sm"
                    >
                      <MaterialIcon name="check" className="text-[15px]" />
                      <span>Registrada</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => onRegistrarFalta(aula)}
                      className="shrink-0 rounded-full bg-midnight-elevated hover:bg-navy-muted text-on-navy px-3.5 py-1.5 font-label text-label-sm disabled:opacity-50 transition-colors duration-state-change"
                    >
                      + Falta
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
        className="rounded-xl bg-midnight-surface p-gutter-md lg:p-gutter-lg flex flex-col gap-gutter-sm"
      >
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-label text-label-sm text-midnight-subtle">Onde focar agora</h2>
          {alertasFoco.length === 0 ? (
            <span className="font-label text-label-sm text-midnight-ice shrink-0">Tudo em dia</span>
          ) : (
            <span
              className={`font-metric tabular-nums text-label-sm shrink-0 rounded-full px-2.5 py-0.5 ${
                possuiAlertaErro
                  ? 'bg-dark-error-container text-dark-on-error-container'
                  : 'bg-midnight-elevated text-midnight-ice'
              }`}
            >
              {alertasFoco.length} {alertasFoco.length === 1 ? 'alerta' : 'alertas'}
            </span>
          )}
        </div>

        {alertasFoco.length === 0 ? (
          <div className="flex items-start gap-gutter-sm pt-1">
            <MaterialIcon name="check_circle" className="text-[18px] text-midnight-ice shrink-0 mt-0.5" />
            <div className="flex flex-col gap-0.5 min-w-0">
              <p className="font-title text-title-md text-on-navy">Tudo sob controle por aqui.</p>
              <p className="font-body text-body-sm text-midnight-accent">
                Nenhuma matéria com faltas críticas, média em risco ou avaliação nos próximos 7
                dias.
              </p>
            </div>
          </div>
        ) : (
          <ul className="flex flex-col divide-y divide-midnight-elevated/70">
            {alertasFoco.map((alerta) => {
              const ehErro = alerta.severidade === 'error';
              return (
                <li key={alerta.id} data-testid="alerta-foco-item" className="py-2 first:pt-0 last:pb-0">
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
                            : 'bg-midnight-elevated text-midnight-ice'
                        }`}
                      >
                        <MaterialIcon
                          name={ehErro ? 'priority_high' : 'warning'}
                          className="text-[15px]"
                        />
                      </span>
                      <div className="flex flex-col min-w-0">
                        <span className="font-title text-title-md text-on-navy group-hover:text-midnight-ice truncate transition-colors duration-state-change">
                          {alerta.materiaNome}
                        </span>
                        <span
                          className={`font-body text-body-sm ${
                            ehErro ? 'text-dark-error font-semibold' : 'text-midnight-accent'
                          }`}
                        >
                          {alerta.descricao}
                        </span>
                      </div>
                    </div>
                    <MaterialIcon
                      name="arrow_forward"
                      className="text-[18px] text-midnight-accent group-hover:text-midnight-ice shrink-0 transition-colors duration-state-change"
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
