'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSemestra } from '@/context/SemestraProvider';
import {
  agruparItensAgenda,
  BlocoGrade,
  construirCalendarioMensal,
  construirGradeSemanal,
  construirItensAgenda,
  DiaGradeSemanal,
  ItemAgenda,
  NOMES_MESES_PT_BR,
} from '@/domain/agenda';
import { formatarDataDDMM, formatarDataDDMMYYYY, formatarHoras } from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';

type AbaGradeAgenda = 'grade' | 'agenda';

interface GradeAgendaViewProps {
  dataReferencia?: Date;
  abaInicial?: AbaGradeAgenda;
  abrirNovaTarefaInicial?: boolean;
}

interface BlocoSelecionado {
  dia: DiaGradeSemanal;
  bloco: BlocoGrade;
}

interface ToastFalta {
  materiaId: string;
  faltaId: string;
  mensagem: string;
}

const CABECALHO_CALENDARIO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

type TipoNovoItemAgenda = 'tarefa' | 'avaliacao';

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

  // Estado do calendário mensal
  const [anoCalendario, setAnoCalendario] = useState(hoje.getFullYear());
  const [mesCalendario, setMesCalendario] = useState(hoje.getMonth());
  const [dataSelecionada, setDataSelecionada] = useState<string | null>(null);

  // Estado do formulário rápido de nova Tarefa ou Avaliação na Agenda
  const [formTarefaAberto, setFormTarefaAberto] = useState(abrirNovaTarefaInicial);
  const [tipoNovoItem, setTipoNovoItem] = useState<TipoNovoItemAgenda>('tarefa');
  const [tituloTarefa, setTituloTarefa] = useState('');
  const [materiaTarefaId, setMateriaTarefaId] = useState('');
  const [dataTarefa, setDataTarefa] = useState('');
  const [pesoAvaliacao, setPesoAvaliacao] = useState('');
  const [notaMaxAvaliacao, setNotaMaxAvaliacao] = useState('10');
  const [salvandoTarefa, setSalvandoTarefa] = useState(false);

  const materiasAtivas = useMemo(
    () => state.materias.filter((m) => m.semestreId === semestreAtivo?.id),
    [state.materias, semestreAtivo?.id],
  );

  const gradeSemanal = useMemo(
    () => construirGradeSemanal(state.materias, semestreAtivo?.id, hoje),
    [state.materias, semestreAtivo?.id, hoje],
  );

  const itensAgenda = useMemo(
    () => construirItensAgenda(state.materias, semestreAtivo?.id),
    [state.materias, semestreAtivo?.id],
  );

  const gruposAgenda = useMemo(
    () => agruparItensAgenda(itensAgenda, hoje),
    [itensAgenda, hoje],
  );

  const celulasCalendario = useMemo(
    () =>
      construirCalendarioMensal(
        anoCalendario,
        mesCalendario,
        state.materias,
        semestreAtivo,
        hoje,
      ),
    [anoCalendario, mesCalendario, state.materias, semestreAtivo, hoje],
  );

  const celulaSelecionada = useMemo(
    () => (dataSelecionada ? celulasCalendario.find((c) => c.dataISO === dataSelecionada) ?? null : null),
    [celulasCalendario, dataSelecionada],
  );

  const itensDoDiaSelecionado = useMemo(() => {
    if (!dataSelecionada) return [];
    return itensAgenda.filter((item) => item.data === dataSelecionada);
  }, [itensAgenda, dataSelecionada]);

  if (loading) {
    return null;
  }

  function navegarMes(delta: number) {
    const novaData = new Date(anoCalendario, mesCalendario + delta, 1);
    setAnoCalendario(novaData.getFullYear());
    setMesCalendario(novaData.getMonth());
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

  function abrirFormNovaTarefa() {
    setMateriaTarefaId((atual) => atual || materiasAtivas[0]?.id || '');
    if (dataSelecionada && !dataTarefa) {
      setDataTarefa(dataSelecionada);
    }
    setFormTarefaAberto(true);
  }

  async function handleCriarItemAgenda(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const matId = materiaTarefaId || materiasAtivas[0]?.id;
    if (!matId || !tituloTarefa.trim() || salvandoTarefa) return;

    setSalvandoTarefa(true);
    try {
      if (tipoNovoItem === 'avaliacao') {
        const pesoNum = pesoAvaliacao.trim()
          ? Number(pesoAvaliacao.replace(',', '.'))
          : undefined;
        const notaMaxNum = notaMaxAvaliacao.trim()
          ? Number(notaMaxAvaliacao.replace(',', '.'))
          : 10;

        await salvarAvaliacao(matId, {
          titulo: tituloTarefa.trim(),
          data: dataTarefa.trim() || undefined,
          ...(pesoNum !== undefined && Number.isFinite(pesoNum) && pesoNum > 0
            ? { peso: pesoNum }
            : {}),
          notaMax: Number.isFinite(notaMaxNum) && notaMaxNum > 0 ? notaMaxNum : 10,
          nota: null,
        });
      } else {
        await adicionarTarefa(matId, {
          titulo: tituloTarefa.trim(),
          data: dataTarefa.trim() || undefined,
        });
      }
      setTituloTarefa('');
      setDataTarefa('');
      setPesoAvaliacao('');
      setNotaMaxAvaliacao('10');
      setFormTarefaAberto(false);
    } finally {
      setSalvandoTarefa(false);
    }
  }

  function renderItemAgenda(item: ItemAgenda) {
    if (item.tipo === 'tarefa') {
      return (
        <li
          key={item.id}
          className="flex items-center justify-between gap-gutter-sm py-gutter-sm"
        >
          <label className="flex items-start gap-gutter-sm min-w-0 flex-1 cursor-pointer">
            <input
              type="checkbox"
              aria-label={item.titulo}
              checked={Boolean(item.concluida)}
              onChange={() => alternarTarefa(item.materiaId, item.entidadeId)}
              className="mt-1 w-4 h-4 rounded-sm accent-navy shrink-0 cursor-pointer"
            />
            <span className="flex flex-col min-w-0">
              <span
                className={`font-body text-body-md truncate ${
                  item.concluida
                    ? 'line-through text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    : 'text-light-on-surface dark:text-dark-on-surface'
                }`}
              >
                {item.titulo}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {item.materiaNome}
              </span>
            </span>
          </label>

          <div className="flex items-center gap-gutter-xs shrink-0">
            {item.data && (
              <span className="font-metric text-metric-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {formatarDataDDMM(item.data)}
              </span>
            )}
            <button
              type="button"
              onClick={() => excluirTarefa(item.materiaId, item.entidadeId)}
              aria-label={`Excluir tarefa ${item.titulo}`}
              className="w-7 h-7 rounded-full border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error hover:border-light-error transition-colors duration-state-change"
            >
              <MaterialIcon name="delete" className="text-[15px]" />
            </button>
          </div>
        </li>
      );
    }

    return (
      <li key={item.id} className="py-gutter-sm">
        <Link
          href={`/materias/${item.materiaId}`}
          className="flex items-center justify-between gap-gutter-sm hover:opacity-80 transition-opacity duration-state-change"
        >
          <div className="flex items-center gap-gutter-sm min-w-0">
            <div className="w-8 h-8 shrink-0 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface flex items-center justify-center text-navy dark:text-dark-primary">
              <MaterialIcon name={item.materiaIcone} className="text-[18px]" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                {item.titulo} · {item.materiaNome}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                {item.detalhe}
              </span>
            </div>
          </div>
          {item.data && (
            <span className="font-metric text-metric-sm tabular-nums text-navy dark:text-dark-primary shrink-0">
              {formatarDataDDMM(item.data)}
            </span>
          )}
        </Link>
      </li>
    );
  }

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Header + Segmented Switcher */}
      <header className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
        <div className="flex items-baseline justify-between lg:justify-start lg:gap-gutter-md">
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-light-on-surface dark:text-dark-on-surface">
            Grade & Agenda
          </h1>
          <span className="font-metric text-metric-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {abaAtiva === 'grade' ? 'Seg – Sáb' : semestreAtivo?.nome ?? ''}
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Visualização de Grade e Agenda"
          className="grid grid-cols-2 lg:w-72 p-gutter-xs rounded bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant"
        >
          <button
            type="button"
            role="tab"
            aria-selected={abaAtiva === 'grade'}
            onClick={() => setAbaAtiva('grade')}
            className={`rounded-sm px-gutter-md py-gutter-sm font-label text-label-lg transition-colors duration-state-change ${
              abaAtiva === 'grade'
                ? 'bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            Grade Semanal
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={abaAtiva === 'agenda'}
            onClick={() => setAbaAtiva('agenda')}
            className={`rounded-sm px-gutter-md py-gutter-sm font-label text-label-lg transition-colors duration-state-change ${
              abaAtiva === 'agenda'
                ? 'bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            Agenda
          </button>
        </div>
      </header>

      {/* TAB 1: Grade Semanal */}
      {abaAtiva === 'grade' && (
        <section aria-label="Grade Semanal" className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-md">
          {gradeSemanal.map((dia) => (
            <div
              key={dia.diaSemana}
              data-testid={`grade-dia-${dia.diaSemana}`}
              className={`rounded-md border bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-md ${
                dia.ehHoje
                  ? 'border-navy dark:border-dark-primary'
                  : 'border-light-outline-variant dark:border-dark-outline-variant'
              }`}
            >
              <div className="flex items-center justify-between gap-gutter-sm border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 pb-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  <h2
                    className={`font-headline text-headline-md ${
                      dia.ehHoje
                        ? 'text-navy dark:text-dark-primary'
                        : 'text-light-on-surface dark:text-dark-on-surface'
                    }`}
                  >
                    {dia.nomeDia}
                  </h2>
                  {dia.ehHoje && (
                    <span className="rounded-full bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary px-gutter-sm py-0.5 font-label text-label-sm uppercase">
                      HOJE
                    </span>
                  )}
                </div>
                <span className="font-metric text-metric-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {dia.totalHoras > 0 ? formatarHoras(dia.totalHoras) : 'Livre'}
                </span>
              </div>

              {dia.blocos.length === 0 ? (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-gutter-sm">
                  Sem encontros neste dia.
                </p>
              ) : (
                <ul className="flex flex-col gap-gutter-sm">
                  {dia.blocos.map((bloco) => (
                    <li key={bloco.encontro.id}>
                      <button
                        type="button"
                        data-testid="grade-bloco"
                        onClick={() => setBlocoSelecionado({ dia, bloco })}
                        className="w-full text-left flex items-center justify-between gap-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
                      >
                        <div className="flex items-center gap-gutter-sm min-w-0">
                          <div className="w-9 h-9 shrink-0 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low flex items-center justify-center text-navy dark:text-dark-primary">
                            <MaterialIcon name={bloco.materia.icone} className="text-[18px]" />
                          </div>
                          <div className="flex flex-col min-w-0">
                            <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                              {bloco.materia.nome}
                            </span>
                            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                              {bloco.localExibicao}
                            </span>
                          </div>
                        </div>
                        <div className="flex flex-col items-end shrink-0">
                          <span className="font-metric text-metric-sm tabular-nums text-navy dark:text-dark-primary">
                            {bloco.encontro.horarioInicio}
                          </span>
                          <span className="font-metric text-body-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {formatarHoras(bloco.encontro.duracaoHoras)}
                          </span>
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}
        </section>
      )}

      {/* TAB 2: Agenda (Calendário Mensal + Lista Cronológica Agrupada) */}
      {abaAtiva === 'agenda' && (
        <div className="flex flex-col gap-gutter-xl">
          {/* Ação rápida + Nova tarefa */}
          <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Toque em um dia do calendário para filtrar Encontros, Avaliações, Trabalhos e Tarefas.
            </p>
            <button
              type="button"
              onClick={abrirFormNovaTarefa}
              disabled={materiasAtivas.length === 0}
              className="inline-flex items-center gap-gutter-xs rounded bg-navy text-on-navy px-gutter-md py-gutter-sm font-label text-label-lg hover:bg-light-primary disabled:opacity-50 transition-colors duration-state-change"
            >
              <MaterialIcon name="add_task" className="text-[18px]" />
              <span>Nova tarefa / avaliação</span>
            </button>
          </div>

          {formTarefaAberto && (
            <form
              onSubmit={handleCriarItemAgenda}
              aria-label={
                tipoNovoItem === 'avaliacao' ? 'Criar nova avaliação' : 'Criar nova tarefa'
              }
              className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-md"
            >
              <div className="lg:col-span-12 flex items-center justify-between gap-gutter-sm border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 pb-gutter-sm">
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Tipo de registro
                </span>
                <div
                  role="group"
                  aria-label="Escolher tipo de item da Agenda"
                  className="inline-grid grid-cols-2 p-gutter-xs rounded bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant"
                >
                  <button
                    type="button"
                    aria-pressed={tipoNovoItem === 'tarefa'}
                    onClick={() => setTipoNovoItem('tarefa')}
                    className={`rounded-sm px-gutter-md py-gutter-xs font-label text-label-sm uppercase transition-colors duration-state-change ${
                      tipoNovoItem === 'tarefa'
                        ? 'bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    Tarefa
                  </button>
                  <button
                    type="button"
                    aria-pressed={tipoNovoItem === 'avaliacao'}
                    onClick={() => setTipoNovoItem('avaliacao')}
                    className={`rounded-sm px-gutter-md py-gutter-xs font-label text-label-sm uppercase transition-colors duration-state-change ${
                      tipoNovoItem === 'avaliacao'
                        ? 'bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                    }`}
                  >
                    Avaliação
                  </button>
                </div>
              </div>

              <div className="lg:col-span-5 flex flex-col gap-gutter-xs">
                <label
                  htmlFor="agenda-tarefa-titulo"
                  className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  {tipoNovoItem === 'avaliacao' ? 'Nome da avaliação' : 'Título da tarefa'}
                </label>
                <input
                  id="agenda-tarefa-titulo"
                  type="text"
                  required
                  placeholder={
                    tipoNovoItem === 'avaliacao'
                      ? 'Ex.: P2, Prova Final'
                      : 'Ex.: Revisar slides da aula'
                  }
                  value={tituloTarefa}
                  onChange={(e) => setTituloTarefa(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md"
                />
              </div>

              <div className="lg:col-span-4 flex flex-col gap-gutter-xs">
                <label
                  htmlFor="agenda-tarefa-materia"
                  className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Matéria
                </label>
                <select
                  id="agenda-tarefa-materia"
                  value={materiaTarefaId || materiasAtivas[0]?.id || ''}
                  onChange={(e) => setMateriaTarefaId(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md"
                >
                  {materiasAtivas.map((mat) => (
                    <option key={mat.id} value={mat.id}>
                      {mat.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-3 flex flex-col gap-gutter-xs">
                <label
                  htmlFor="agenda-tarefa-data"
                  className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Data (opcional)
                </label>
                <input
                  id="agenda-tarefa-data"
                  type="date"
                  value={dataTarefa}
                  onChange={(e) => setDataTarefa(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-sm py-gutter-sm font-metric tabular-nums text-body-md"
                />
              </div>

              {tipoNovoItem === 'avaliacao' && (
                <>
                  <div className="lg:col-span-6 flex flex-col gap-gutter-xs">
                    <label
                      htmlFor="agenda-avaliacao-peso"
                      className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      Peso (opcional)
                    </label>
                    <input
                      id="agenda-avaliacao-peso"
                      type="text"
                      inputMode="decimal"
                      placeholder="Ex.: 40 ou 1"
                      value={pesoAvaliacao}
                      onChange={(e) => setPesoAvaliacao(e.target.value)}
                      className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md"
                    />
                  </div>
                  <div className="lg:col-span-6 flex flex-col gap-gutter-xs">
                    <label
                      htmlFor="agenda-avaliacao-notamax"
                      className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      Nota máxima
                    </label>
                    <input
                      id="agenda-avaliacao-notamax"
                      type="text"
                      inputMode="decimal"
                      value={notaMaxAvaliacao}
                      onChange={(e) => setNotaMaxAvaliacao(e.target.value)}
                      className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md"
                    />
                  </div>
                </>
              )}

              <div className="lg:col-span-12 flex items-center justify-end gap-gutter-sm">
                <button
                  type="button"
                  onClick={() => setFormTarefaAberto(false)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-label text-label-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvandoTarefa || !tituloTarefa.trim()}
                  className="rounded bg-navy text-on-navy px-gutter-lg py-gutter-sm font-label text-label-lg hover:bg-light-primary disabled:opacity-50 transition-colors duration-state-change"
                >
                  {tipoNovoItem === 'avaliacao' ? 'Salvar avaliação' : 'Salvar tarefa'}
                </button>
              </div>
            </form>
          )}

          {/* Calendário Mensal Interativo */}
          <section
            aria-label="Calendário Mensal"
            className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                {NOMES_MESES_PT_BR[mesCalendario]} {anoCalendario}
              </h2>
              <div className="flex items-center gap-gutter-xs">
                <button
                  type="button"
                  aria-label="Mês anterior"
                  onClick={() => navegarMes(-1)}
                  className="w-9 h-9 rounded-full border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change"
                >
                  <MaterialIcon name="chevron_left" className="text-[20px]" />
                </button>
                <button
                  type="button"
                  aria-label="Próximo mês"
                  onClick={() => navegarMes(1)}
                  className="w-9 h-9 rounded-full border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change"
                >
                  <MaterialIcon name="chevron_right" className="text-[20px]" />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1 text-center">
              {CABECALHO_CALENDARIO.map((diaNome) => (
                <span
                  key={diaNome}
                  className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant py-gutter-xs"
                >
                  {diaNome}
                </span>
              ))}

              {celulasCalendario.map((celula) => {
                const selecionada = dataSelecionada === celula.dataISO;
                return (
                  <button
                    key={celula.dataISO}
                    type="button"
                    aria-label={formatarDataDDMMYYYY(celula.dataISO)}
                    aria-pressed={selecionada}
                    onClick={() =>
                      setDataSelecionada((atual) =>
                        atual === celula.dataISO ? null : celula.dataISO,
                      )
                    }
                    className={`flex flex-col items-center justify-center gap-1 rounded py-gutter-sm border transition-colors duration-state-change ${
                      selecionada
                        ? 'bg-navy text-on-navy border-navy dark:bg-dark-primary dark:text-dark-on-primary dark:border-dark-primary'
                        : celula.ehHoje
                          ? 'border-navy text-navy dark:border-dark-primary dark:text-dark-primary bg-light-surface-container-low dark:bg-dark-surface-container'
                          : 'border-transparent hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container'
                    } ${
                      !celula.pertenceAoMes && !selecionada
                        ? 'opacity-40'
                        : ''
                    }`}
                  >
                    <span className="font-metric text-metric-sm tabular-nums">{celula.dia}</span>
                    <span className="flex items-center justify-center gap-0.5 h-1.5">
                      {celula.temEncontro && (
                        <span
                          title="Encontro"
                          className={`w-1.5 h-1.5 rounded-full ${
                            selecionada ? 'bg-on-navy dark:bg-dark-on-primary' : 'bg-navy dark:bg-dark-primary'
                          }`}
                        />
                      )}
                      {celula.temAvaliacao && (
                        <span
                          title="Avaliação"
                          className="w-1.5 h-1.5 rounded-full bg-light-error dark:bg-dark-error"
                        />
                      )}
                      {celula.temTrabalho && (
                        <span
                          title="Trabalho"
                          className="w-1.5 h-1.5 rounded-full bg-light-warning dark:bg-dark-warning"
                        />
                      )}
                      {celula.temTarefa && (
                        <span
                          title="Tarefa"
                          className="w-1.5 h-1.5 rounded-full bg-light-success dark:bg-dark-success"
                        />
                      )}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-gutter-md border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 pt-gutter-sm text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-navy dark:bg-dark-primary" />
                Encontro
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-light-error dark:bg-dark-error" />
                Avaliação
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-light-warning dark:bg-dark-warning" />
                Trabalho
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-light-success dark:bg-dark-success" />
                Tarefa
              </span>
            </div>
          </section>

          {/* Lista Filtrada por Dia OU Lista Cronológica Agrupada */}
          {dataSelecionada ? (
            <section
              aria-label={`Itens de ${formatarDataDDMM(dataSelecionada)}`}
              className="rounded-md border border-navy dark:border-dark-primary bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-md"
            >
              <div className="flex items-center justify-between gap-gutter-sm border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 pb-gutter-sm">
                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Itens de {formatarDataDDMM(dataSelecionada)}
                </h2>
                <button
                  type="button"
                  onClick={() => setDataSelecionada(null)}
                  className="inline-flex items-center gap-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-xs font-label text-label-sm uppercase text-navy dark:text-dark-primary hover:bg-light-surface-container-low transition-colors duration-state-change"
                >
                  <MaterialIcon name="close" className="text-[16px]" />
                  <span>Limpar filtro</span>
                </button>
              </div>

              {celulaSelecionada && celulaSelecionada.encontrosDoDia.length > 0 && (
                <div className="flex flex-col gap-gutter-xs">
                  <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Encontros do dia
                  </span>
                  <ul className="flex flex-col gap-gutter-xs">
                    {celulaSelecionada.encontrosDoDia.map((bloco) => (
                      <li key={bloco.encontro.id}>
                        <Link
                          href={`/materias/${bloco.materia.id}`}
                          className="flex items-center justify-between gap-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm hover:bg-light-surface-container-low transition-colors duration-state-change"
                        >
                          <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                            {bloco.materia.nome}
                          </span>
                          <span className="font-metric text-metric-sm tabular-nums text-navy dark:text-dark-primary shrink-0">
                            {bloco.encontro.horarioInicio} · {formatarHoras(bloco.encontro.duracaoHoras)}
                          </span>
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {itensDoDiaSelecionado.length === 0 &&
              (!celulaSelecionada || celulaSelecionada.encontrosDoDia.length === 0) ? (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Nenhum encontro, avaliação, trabalho ou tarefa nesta data.
                </p>
              ) : (
                itensDoDiaSelecionado.length > 0 && (
                  <ul className="flex flex-col divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
                    {itensDoDiaSelecionado.map(renderItemAgenda)}
                  </ul>
                )
              )}
            </section>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-md">
              {(
                [
                  { titulo: 'Esta semana', itens: gruposAgenda.estaSemana },
                  { titulo: 'Próxima semana', itens: gruposAgenda.proximaSemana },
                  { titulo: 'Depois', itens: gruposAgenda.depois },
                ] as const
              ).map((grupo) => (
                <section
                  key={grupo.titulo}
                  aria-label={grupo.titulo}
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-sm"
                >
                  <div className="flex items-baseline justify-between gap-gutter-sm border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 pb-gutter-sm">
                    <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                      {grupo.titulo}
                    </h2>
                    <span className="font-metric text-metric-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {grupo.itens.length}
                    </span>
                  </div>

                  {grupo.itens.length === 0 ? (
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-gutter-sm">
                      Nenhum item previsto.
                    </p>
                  ) : (
                    <ul className="flex flex-col divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
                      {grupo.itens.map(renderItemAgenda)}
                    </ul>
                  )}
                </section>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Quick Action Bottom Sheet / Dialog para Bloco da Grade Semanal */}
      {blocoSelecionado && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Ações do encontro"
          className="fixed inset-0 z-30 bg-light-primary/40 flex items-end lg:items-center justify-center"
          onClick={() => setBlocoSelecionado(null)}
        >
          <div
            className="w-full max-w-md rounded-t-xl lg:rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-t lg:border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-gutter-md">
              <div className="flex items-center gap-gutter-md min-w-0">
                <div className="w-10 h-10 shrink-0 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface flex items-center justify-center text-navy dark:text-dark-primary">
                  <MaterialIcon name={blocoSelecionado.bloco.materia.icone} className="text-[20px]" />
                </div>
                <div className="flex flex-col min-w-0">
                  <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface truncate">
                    {blocoSelecionado.bloco.materia.nome}
                  </h2>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {blocoSelecionado.dia.nomeDia} ({formatarDataDDMM(blocoSelecionado.dia.dataISO)}) ·{' '}
                    <span className="font-metric tabular-nums">
                      {blocoSelecionado.bloco.encontro.horarioInicio}
                    </span>{' '}
                    ·{' '}
                    <span className="font-metric tabular-nums">
                      {formatarHoras(blocoSelecionado.bloco.encontro.duracaoHoras)}
                    </span>
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {blocoSelecionado.bloco.localExibicao}
                  </span>
                </div>
              </div>

              <button
                type="button"
                aria-label="Fechar painel do encontro"
                onClick={() => setBlocoSelecionado(null)}
                className="w-9 h-9 shrink-0 rounded-full border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                <MaterialIcon name="close" className="text-[20px]" />
              </button>
            </div>

            <div className="flex flex-col gap-gutter-sm">
              <Link
                href={`/materias/${blocoSelecionado.bloco.materia.id}`}
                onClick={() => setBlocoSelecionado(null)}
                className="w-full inline-flex items-center justify-center gap-gutter-sm rounded bg-navy text-on-navy px-gutter-lg py-gutter-md font-label text-label-lg hover:bg-light-primary transition-colors duration-state-change"
              >
                <MaterialIcon name="menu_book" className="text-[20px]" />
                <span>Abrir matéria</span>
              </Link>

              <button
                type="button"
                onClick={handleMarcarFaltaNoBloco}
                className="w-full inline-flex items-center justify-center gap-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-lg py-gutter-md font-label text-label-lg text-light-error dark:text-dark-error hover:bg-light-error-container/30 transition-colors duration-state-change"
              >
                <MaterialIcon name="event_busy" className="text-[20px]" />
                <span>Marcar falta neste dia</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast com Desfazer */}
      {toastFalta && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-2.5rem)] max-w-md rounded bg-light-primary text-light-on-primary px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md"
        >
          <span className="font-body text-body-sm">{toastFalta.mensagem}</span>
          <button
            type="button"
            onClick={handleDesfazerFalta}
            className="shrink-0 font-label text-label-lg underline text-light-on-primary hover:opacity-80"
          >
            Desfazer
          </button>
        </div>
      )}
    </div>
  );
}
