'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { useSemestra } from '@/context/SemestraProvider';
import { construirAgendaBento, construirGradeSemanal } from '@/domain/agenda';
import { formatarDataDDMM, formatarHoras } from '@/domain/formatters';
import {
  BlocoSelecionado,
  GradeSemanalSection,
  ToastFalta,
} from './GradeSemanalSection';
import { AgendaSection } from './AgendaSection';

type AbaGradeAgenda = 'grade' | 'agenda';

interface GradeAgendaViewProps {
  dataReferencia?: Date;
  abaInicial?: AbaGradeAgenda;
  abrirNovaTarefaInicial?: boolean;
}

export function GradeAgendaView({
  dataReferencia,
  abaInicial = 'grade',
  abrirNovaTarefaInicial = false,
}: GradeAgendaViewProps) {
  const {
    state,
    loading,
    semestreAtivo,
    adicionarTarefa,
    alternarTarefa,
    excluirTarefa,
    salvarAvaliacao,
    registrarFalta,
    removerFalta,
  } = useSemestra();

  const hoje = useMemo(() => dataReferencia ?? new Date(), [dataReferencia]);
  const [abaAtiva, setAbaAtiva] = useState<AbaGradeAgenda>(abaInicial);
  const [blocoSelecionado, setBlocoSelecionado] = useState<BlocoSelecionado | null>(null);
  const [toastFalta, setToastFalta] = useState<ToastFalta | null>(null);

  const materiasAtivas = useMemo(
    () => state.materias.filter((m) => m.semestreId === semestreAtivo?.id),
    [state.materias, semestreAtivo?.id],
  );

  const gradeSemanal = useMemo(
    () => construirGradeSemanal(state.materias, semestreAtivo?.id, hoje),
    [state.materias, semestreAtivo?.id, hoje],
  );

  const totalEncontrosSemana = useMemo(
    () => gradeSemanal.reduce((acc, dia) => acc + dia.blocos.length, 0),
    [gradeSemanal],
  );

  const agendaBento = useMemo(
    () => construirAgendaBento(state.materias, semestreAtivo?.id, hoje),
    [state.materias, semestreAtivo?.id, hoje],
  );

  if (loading) {
    return null;
  }

  async function handleMarcarFaltaNoBloco() {
    if (!blocoSelecionado) return;
    const { dia, bloco } = blocoSelecionado;
    const { falta } = await registrarFalta(bloco.materia.id, {
      data: dia.dataISO,
      horas: bloco.encontro.duracaoHoras,
      encontroId: bloco.encontro.id,
    });
    setBlocoSelecionado(null);
    setToastFalta({
      materiaId: bloco.materia.id,
      faltaId: falta.id,
      mensagem: `Falta de ${formatarHoras(bloco.encontro.duracaoHoras)} registrada em ${bloco.materia.nome} (${formatarDataDDMM(dia.dataISO)}).`,
    });
  }

  async function handleDesfazerFalta() {
    if (!toastFalta) return;
    const alvo = toastFalta;
    setToastFalta(null);
    await removerFalta(alvo.materiaId, alvo.faltaId);
  }

  return (
    <div className="flex flex-col gap-gutter-sm">
      {/* Mobile Segmented Pill Switcher + Desktop Weekly Summary Pill */}
      <div className="flex items-center justify-between gap-gutter-sm">
        <div
          role="tablist"
          aria-label="Visualização de Grade e Agenda"
          className="grid grid-cols-2 w-full lg:hidden p-1 rounded-full bg-offwhite border border-outline-light dark:border-transparent dark:bg-charcoal"
        >
          {(
            [
              { id: 'grade', label: 'grade semanal' },
              { id: 'agenda', label: 'agenda' },
            ] as const
          ).map((tab) => {
            const ativa = abaAtiva === tab.id;
            return (
              <button
                key={tab.id}
                id={`tab-${tab.id}`}
                type="button"
                role="tab"
                aria-selected={ativa}
                aria-controls={`panel-${tab.id}`}
                onClick={() => setAbaAtiva(tab.id)}
                className={`relative rounded-full py-2.5 px-4 font-label text-label-lg text-center transition-colors duration-state-change ease-state-change ${
                  ativa
                    ? 'text-on-navy dark:text-on-offwhite'
                    : 'text-offwhite-muted dark:text-on-charcoal hover:text-navy dark:hover:text-blue-light'
                }`}
              >
                {ativa && (
                  <motion.span
                    layoutId="grade-agenda-tab-indicator"
                    transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                    className="absolute inset-0 rounded-full bg-navy dark:bg-offwhite"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>

        <span className="hidden lg:inline-flex lg:ml-auto items-center rounded-full bg-white border border-outline-light dark:border-transparent dark:bg-charcoal text-navy dark:text-blue-light px-4 py-2 font-label text-label-sm font-metric tabular-nums">
          {totalEncontrosSemana}{' '}
          {totalEncontrosSemana === 1 ? 'encontro semanal' : 'encontros semanais'} ·{' '}
          {materiasAtivas.length}{' '}
          {materiasAtivas.length === 1 ? 'matéria' : 'matérias'}
        </span>
      </div>

      {/* Responsive Bento Split: Tabbed on Mobile, 8/4 Side-by-Side on Desktop */}
      <div className="lg:grid lg:grid-cols-12 lg:gap-gutter-xl lg:items-start">
        <div
          id="panel-grade"
          role="tabpanel"
          aria-labelledby="tab-grade"
          className={`lg:col-span-8 ${abaAtiva === 'grade' ? 'block' : 'hidden lg:block'}`}
        >
          <GradeSemanalSection
            gradeSemanal={gradeSemanal}
            materiasAtivas={materiasAtivas}
            totalEncontrosSemana={totalEncontrosSemana}
            blocoSelecionado={blocoSelecionado}
            toastFalta={toastFalta}
            onSelecionarBloco={setBlocoSelecionado}
            onMarcarFaltaNoBloco={handleMarcarFaltaNoBloco}
            onDesfazerFalta={handleDesfazerFalta}
          />
        </div>

        <div
          id="panel-agenda"
          role="tabpanel"
          aria-labelledby="tab-agenda"
          className={`lg:col-span-4 ${abaAtiva === 'agenda' ? 'block' : 'hidden lg:block'}`}
        >
          <AgendaSection
            agendaBento={agendaBento}
            materiasAtivas={materiasAtivas}
            abrirNovaTarefaInicial={abrirNovaTarefaInicial}
            onAdicionarTarefa={adicionarTarefa}
            onAlternarTarefa={alternarTarefa}
            onExcluirTarefa={excluirTarefa}
            onSalvarAvaliacao={salvarAvaliacao}
          />
        </div>
      </div>
    </div>
  );
}
