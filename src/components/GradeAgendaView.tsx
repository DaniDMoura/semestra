'use client';

import React, { useMemo, useState } from 'react';
import { useSemestra } from '@/context/SemestraProvider';
import { construirAgendaBento, construirGradeSemanal } from '@/domain/agenda';
import { formatarDataDDMM, formatarHoras } from '@/domain/formatters';
import {
  BlocoSelecionado,
  GradeSemanalSection,
  ToastFalta,
} from './GradeSemanalSection';
import { AgendaSection } from './AgendaSection';
import { DesktopHeaderSlot } from './AppShell';
import { SegmentedTabs } from './SegmentedTabs';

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
      {/* Desktop Inline Summary Pill projected into AppShell header */}
      <DesktopHeaderSlot>
        <span className="inline-flex items-center rounded-full bg-white border border-outline-light dark:border-transparent dark:bg-charcoal text-navy dark:text-on-charcoal px-4 py-2 font-label text-label-sm font-metric tabular-nums whitespace-nowrap">
          {totalEncontrosSemana}{' '}
          {totalEncontrosSemana === 1 ? 'encontro semanal' : 'encontros semanais'} ·{' '}
          {materiasAtivas.length}{' '}
          {materiasAtivas.length === 1 ? 'matéria' : 'matérias'}
        </span>
      </DesktopHeaderSlot>

      {/* Mobile Segmented Pill Switcher */}
      <SegmentedTabs
        ariaLabel="Visualização de Grade e Agenda"
        value={abaAtiva}
        onChange={setAbaAtiva}
        layoutId="grade-agenda-tab-indicator"
        className="w-full lg:hidden"
        tabs={[
          {
            id: 'grade',
            label: 'grade semanal',
            buttonId: 'tab-grade',
            controlsId: 'panel-grade',
          },
          {
            id: 'agenda',
            label: 'agenda',
            buttonId: 'tab-agenda',
            controlsId: 'panel-agenda',
          },
        ]}
      />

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
