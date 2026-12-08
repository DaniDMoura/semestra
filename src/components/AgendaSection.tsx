'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import {
  construirCalendarioMensal,
  GruposAgenda,
  ItemAgenda,
  NOMES_MESES_PT_BR,
} from '@/domain/agenda';
import { formatarDataDDMM, formatarDataDDMMYYYY, formatarHoras } from '@/domain/formatters';
import { Materia, Semestre } from '@/domain/types';
import { MaterialIcon } from './MaterialIcon';

type TipoNovoItemAgenda = 'tarefa' | 'avaliacao';

const CABECALHO_CALENDARIO = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'] as const;

const SURFACE_TRANSITION = {
  duration: 0.2,
  ease: [0.2, 0, 0, 1] as const,
};

interface AgendaSectionProps {
  hoje: Date;
  semestreAtivo: Semestre | null;
  materias: Materia[];
  materiasAtivas: Materia[];
  itensAgenda: ItemAgenda[];
  gruposAgenda: GruposAgenda;
  abrirNovaTarefaInicial: boolean;
  onAdicionarTarefa: (
    materiaId: string,
    input: { titulo: string; data?: string },
  ) => Promise<unknown>;
  onAlternarTarefa: (materiaId: string, tarefaId: string) => Promise<unknown>;
  onExcluirTarefa: (materiaId: string, tarefaId: string) => Promise<unknown>;
  onSalvarAvaliacao: (
    materiaId: string,
    input: {
      titulo: string;
      data?: string;
      peso?: number;
      notaMax: number;
      nota: number | null;
    },
  ) => Promise<unknown>;
}

export function AgendaSection({
  hoje,
  semestreAtivo,
  materias,
  materiasAtivas,
  itensAgenda,
  gruposAgenda,
  abrirNovaTarefaInicial,
  onAdicionarTarefa,
  onAlternarTarefa,
  onExcluirTarefa,
  onSalvarAvaliacao,
}: AgendaSectionProps) {
  const [anoCalendario, setAnoCalendario] = useState(hoje.getFullYear());
  const [mesCalendario, setMesCalendario] = useState(hoje.getMonth());
  const [dataSelecionada, setDataSelecionada] = useState<string | null>(null);

  const [formTarefaAberto, setFormTarefaAberto] = useState(abrirNovaTarefaInicial);
  const [tipoNovoItem, setTipoNovoItem] = useState<TipoNovoItemAgenda>('tarefa');
  const [tituloTarefa, setTituloTarefa] = useState('');
  const [materiaTarefaId, setMateriaTarefaId] = useState('');
  const [dataTarefa, setDataTarefa] = useState('');
  const [pesoAvaliacao, setPesoAvaliacao] = useState('');
  const [notaMaxAvaliacao, setNotaMaxAvaliacao] = useState('10');
  const [salvandoTarefa, setSalvandoTarefa] = useState(false);

  const celulasCalendario = useMemo(
    () =>
      construirCalendarioMensal(
        anoCalendario,
        mesCalendario,
        materias,
        semestreAtivo,
        hoje,
      ),
    [anoCalendario, mesCalendario, materias, semestreAtivo, hoje],
  );

  const celulaSelecionada = useMemo(
    () =>
      dataSelecionada
        ? celulasCalendario.find((c) => c.dataISO === dataSelecionada) ?? null
        : null,
    [celulasCalendario, dataSelecionada],
  );

  const itensDoDiaSelecionado = useMemo(() => {
    if (!dataSelecionada) return [];
    return itensAgenda.filter((item) => item.data === dataSelecionada);
  }, [itensAgenda, dataSelecionada]);

  function navegarMes(delta: number) {
    const novaData = new Date(anoCalendario, mesCalendario + delta, 1);
    setAnoCalendario(novaData.getFullYear());
    setMesCalendario(novaData.getMonth());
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

        await onSalvarAvaliacao(matId, {
          titulo: tituloTarefa.trim(),
          data: dataTarefa.trim() || undefined,
          ...(pesoNum !== undefined && Number.isFinite(pesoNum) && pesoNum > 0
            ? { peso: pesoNum }
            : {}),
          notaMax: Number.isFinite(notaMaxNum) && notaMaxNum > 0 ? notaMaxNum : 10,
          nota: null,
        });
      } else {
        await onAdicionarTarefa(matId, {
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
              onChange={() => void onAlternarTarefa(item.materiaId, item.entidadeId)}
              className="mt-1 w-4 h-4 rounded-sm accent-navy shrink-0 cursor-pointer"
            />
            <span className="flex flex-col min-w-0">
              <span
                className={`font-body text-body-md truncate ${
                  item.concluida
                    ? 'line-through text-light-on-surface-variant dark:text-nocturne-muted'
                    : 'text-light-on-surface dark:text-nocturne-ink'
                }`}
              >
                {item.titulo}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted truncate">
                {item.materiaNome}
              </span>
            </span>
          </label>

          <div className="flex items-center gap-gutter-xs shrink-0">
            {item.data && (
              <span className="font-metric text-metric-sm tabular-nums text-light-on-surface-variant dark:text-midnight-accent">
                {formatarDataDDMM(item.data)}
              </span>
            )}
            <button
              type="button"
              onClick={() => void onExcluirTarefa(item.materiaId, item.entidadeId)}
              aria-label={`Excluir tarefa ${item.titulo}`}
              className="w-7 h-7 rounded-full border border-light-outline-variant dark:border-nocturne-border flex items-center justify-center text-light-on-surface-variant dark:text-nocturne-muted hover:text-light-error hover:border-light-error transition-colors duration-state-change"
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
            <div className="w-8 h-8 shrink-0 rounded-full bg-midnight-ice/70 dark:bg-midnight-elevated flex items-center justify-center text-navy dark:text-midnight-ice">
              <MaterialIcon name={item.materiaIcone} className="text-[17px]" />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-title text-title-md text-light-on-surface dark:text-nocturne-ink truncate">
                {item.titulo} · {item.materiaNome}
              </span>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted truncate">
                {item.detalhe}
              </span>
            </div>
          </div>
          {item.data && (
            <span className="font-metric text-metric-sm tabular-nums text-navy dark:text-midnight-accent shrink-0">
              {formatarDataDDMM(item.data)}
            </span>
          )}
        </Link>
      </li>
    );
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Ação rápida + Nova tarefa / avaliação */}
      <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted">
          Toque em um dia do calendário para filtrar Encontros, Avaliações, Trabalhos e Tarefas.
        </p>
        <button
          type="button"
          onClick={abrirFormNovaTarefa}
          disabled={materiasAtivas.length === 0}
          className="inline-flex items-center gap-gutter-xs rounded-full bg-navy text-on-navy dark:bg-bento-surface dark:text-bento-ink px-gutter-lg py-gutter-sm font-label text-label-lg hover:opacity-90 disabled:opacity-50 transition-opacity duration-state-change"
        >
          <MaterialIcon name="add_task" className="text-[18px]" />
          <span>Nova tarefa / avaliação</span>
        </button>
      </div>

      {/* Formulário rápido (colapsável com motion) */}
      <AnimatePresence initial={false}>
        {formTarefaAberto && (
          <motion.form
            key="form-novo-item-agenda"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={SURFACE_TRANSITION}
            onSubmit={handleCriarItemAgenda}
            aria-label={
              tipoNovoItem === 'avaliacao' ? 'Criar nova avaliação' : 'Criar nova tarefa'
            }
            className="rounded-2xl border border-light-outline-variant/60 dark:border-nocturne-border bg-bento-surface dark:bg-nocturne-surface p-gutter-lg grid grid-cols-1 lg:grid-cols-12 gap-gutter-md"
          >
            <div className="lg:col-span-12 flex items-center justify-between gap-gutter-sm border-b border-light-outline-variant/60 dark:border-nocturne-border pb-gutter-sm">
              <span className="font-label text-label-sm uppercase text-bento-muted dark:text-nocturne-muted">
                Tipo de registro
              </span>
              <div
                role="group"
                aria-label="Escolher tipo de item da Agenda"
                className="inline-grid grid-cols-2 p-1 rounded-full bg-light-surface-container-lowest dark:bg-nocturne-canvas border border-light-outline-variant/60 dark:border-nocturne-border"
              >
                <button
                  type="button"
                  aria-pressed={tipoNovoItem === 'tarefa'}
                  onClick={() => setTipoNovoItem('tarefa')}
                  className={`rounded-full px-gutter-md py-1 font-label text-label-sm uppercase transition-colors duration-state-change ${
                    tipoNovoItem === 'tarefa'
                      ? 'bg-navy text-on-navy dark:bg-bento-surface dark:text-bento-ink'
                      : 'text-light-on-surface-variant dark:text-nocturne-muted'
                  }`}
                >
                  Tarefa
                </button>
                <button
                  type="button"
                  aria-pressed={tipoNovoItem === 'avaliacao'}
                  onClick={() => setTipoNovoItem('avaliacao')}
                  className={`rounded-full px-gutter-md py-1 font-label text-label-sm uppercase transition-colors duration-state-change ${
                    tipoNovoItem === 'avaliacao'
                      ? 'bg-navy text-on-navy dark:bg-bento-surface dark:text-bento-ink'
                      : 'text-light-on-surface-variant dark:text-nocturne-muted'
                  }`}
                >
                  Avaliação
                </button>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-gutter-xs">
              <label
                htmlFor="agenda-tarefa-titulo"
                className="font-label text-label-sm uppercase text-bento-muted dark:text-nocturne-muted"
              >
                {tipoNovoItem === 'avaliacao' ? 'Nome da avaliação' : 'Título da tarefa'}
              </label>
              <input
                id="agenda-tarefa-titulo"
                type="text"
                required
                placeholder={
                  tipoNovoItem === 'avaliacao'
                    ? 'Ex.: P2, VS'
                    : 'Ex.: Revisar slides da aula'
                }
                value={tituloTarefa}
                onChange={(e) => setTituloTarefa(e.target.value)}
                className="rounded-xl border border-light-outline-variant dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-canvas px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-nocturne-ink"
              />
            </div>

            <div className="lg:col-span-4 flex flex-col gap-gutter-xs">
              <label
                htmlFor="agenda-tarefa-materia"
                className="font-label text-label-sm uppercase text-bento-muted dark:text-nocturne-muted"
              >
                Matéria
              </label>
              <select
                id="agenda-tarefa-materia"
                value={materiaTarefaId || materiasAtivas[0]?.id || ''}
                onChange={(e) => setMateriaTarefaId(e.target.value)}
                className="rounded-xl border border-light-outline-variant dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-canvas px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-nocturne-ink"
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
                className="font-label text-label-sm uppercase text-bento-muted dark:text-nocturne-muted"
              >
                Data (opcional)
              </label>
              <input
                id="agenda-tarefa-data"
                type="date"
                value={dataTarefa}
                onChange={(e) => setDataTarefa(e.target.value)}
                className="rounded-xl border border-light-outline-variant dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-canvas px-gutter-sm py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-nocturne-ink"
              />
            </div>

            {tipoNovoItem === 'avaliacao' && (
              <>
                <div className="lg:col-span-6 flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="agenda-avaliacao-peso"
                    className="font-label text-label-sm uppercase text-bento-muted dark:text-nocturne-muted"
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
                    className="rounded-xl border border-light-outline-variant dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-canvas px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-nocturne-ink"
                  />
                </div>
                <div className="lg:col-span-6 flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="agenda-avaliacao-notamax"
                    className="font-label text-label-sm uppercase text-bento-muted dark:text-nocturne-muted"
                  >
                    Nota máxima
                  </label>
                  <input
                    id="agenda-avaliacao-notamax"
                    type="text"
                    inputMode="decimal"
                    value={notaMaxAvaliacao}
                    onChange={(e) => setNotaMaxAvaliacao(e.target.value)}
                    className="rounded-xl border border-light-outline-variant dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-canvas px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-nocturne-ink"
                  />
                </div>
              </>
            )}

            <div className="lg:col-span-12 flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setFormTarefaAberto(false)}
                className="rounded-full border border-light-outline-variant dark:border-nocturne-border px-gutter-lg py-gutter-sm font-label text-label-lg text-light-on-surface dark:text-nocturne-ink"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={salvandoTarefa || !tituloTarefa.trim()}
                className="rounded-full bg-navy text-on-navy dark:bg-bento-surface dark:text-bento-ink px-gutter-lg py-gutter-sm font-label text-label-lg hover:opacity-90 disabled:opacity-50 transition-opacity duration-state-change"
              >
                {tipoNovoItem === 'avaliacao' ? 'Salvar avaliação' : 'Salvar tarefa'}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Calendário Mensal Interativo */}
      <section
        aria-label="Calendário Mensal"
        className="rounded-2xl border border-light-outline-variant/50 dark:border-nocturne-border bg-bento-surface dark:bg-nocturne-surface p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-md text-bento-ink dark:text-nocturne-ink">
            {NOMES_MESES_PT_BR[mesCalendario]} {anoCalendario}
          </h2>
          <div className="flex items-center gap-gutter-xs">
            <button
              type="button"
              aria-label="Mês anterior"
              onClick={() => navegarMes(-1)}
              className="w-9 h-9 rounded-full bg-light-surface-container-lowest dark:bg-nocturne-surface-elevated border border-light-outline-variant/50 dark:border-nocturne-border flex items-center justify-center text-bento-ink dark:text-nocturne-ink hover:opacity-80 transition-opacity duration-state-change"
            >
              <MaterialIcon name="chevron_left" className="text-[20px]" />
            </button>
            <button
              type="button"
              aria-label="Próximo mês"
              onClick={() => navegarMes(1)}
              className="w-9 h-9 rounded-full bg-light-surface-container-lowest dark:bg-nocturne-surface-elevated border border-light-outline-variant/50 dark:border-nocturne-border flex items-center justify-center text-bento-ink dark:text-nocturne-ink hover:opacity-80 transition-opacity duration-state-change"
            >
              <MaterialIcon name="chevron_right" className="text-[20px]" />
            </button>
          </div>
        </div>

        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={`${anoCalendario}-${mesCalendario}`}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.14 }}
            className="grid grid-cols-7 gap-1 text-center"
          >
            {CABECALHO_CALENDARIO.map((diaNome) => (
              <span
                key={diaNome}
                className="font-label text-label-sm uppercase text-bento-muted dark:text-nocturne-muted py-gutter-xs"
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
                  className={`flex flex-col items-center justify-center gap-1 rounded-xl py-gutter-sm border transition-colors duration-state-change ${
                    selecionada
                      ? 'bg-navy text-on-navy border-navy dark:bg-midnight-ice dark:text-navy dark:border-midnight-ice'
                      : celula.ehHoje
                        ? 'border-navy text-navy dark:border-midnight-accent dark:text-midnight-ice bg-light-surface-container-lowest dark:bg-midnight-elevated'
                        : 'border-transparent text-bento-ink dark:text-nocturne-ink hover:bg-light-surface-container-lowest/70 dark:hover:bg-nocturne-surface-elevated'
                  } ${!celula.pertenceAoMes && !selecionada ? 'opacity-40' : ''}`}
                >
                  <span className="font-metric text-metric-sm tabular-nums">{celula.dia}</span>
                  <span className="flex items-center justify-center gap-0.5 h-1.5">
                    {celula.temEncontro && (
                      <span
                        title="Encontro"
                        className={`w-1.5 h-1.5 rounded-full ${
                          selecionada
                            ? 'bg-on-navy dark:bg-navy'
                            : 'bg-navy dark:bg-midnight-ice'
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
          </motion.div>
        </AnimatePresence>

        <div className="flex flex-wrap items-center gap-gutter-md border-t border-light-outline-variant/60 dark:border-nocturne-border pt-gutter-sm text-body-sm text-bento-muted dark:text-nocturne-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2 h-2 rounded-full bg-navy dark:bg-midnight-ice" />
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
      <AnimatePresence mode="wait" initial={false}>
        {dataSelecionada ? (
          <motion.section
            key={`dia-${dataSelecionada}`}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={SURFACE_TRANSITION}
            aria-label={`Itens de ${formatarDataDDMM(dataSelecionada)}`}
            className="rounded-2xl border border-navy dark:border-midnight-accent bg-light-surface-container-lowest dark:bg-nocturne-surface p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between gap-gutter-sm border-b border-light-outline-variant/60 dark:border-nocturne-border pb-gutter-sm">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-nocturne-ink">
                Itens de {formatarDataDDMM(dataSelecionada)}
              </h2>
              <button
                type="button"
                onClick={() => setDataSelecionada(null)}
                className="inline-flex items-center gap-gutter-xs rounded-full border border-light-outline-variant dark:border-nocturne-border px-gutter-md py-gutter-xs font-label text-label-sm uppercase text-navy dark:text-midnight-ice hover:bg-light-surface-container-low dark:hover:bg-nocturne-surface-elevated transition-colors duration-state-change"
              >
                <MaterialIcon name="close" className="text-[16px]" />
                <span>Limpar filtro</span>
              </button>
            </div>

            {celulaSelecionada && celulaSelecionada.encontrosDoDia.length > 0 && (
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-nocturne-muted">
                  Encontros do dia
                </span>
                <ul className="flex flex-col gap-gutter-xs">
                  {celulaSelecionada.encontrosDoDia.map((bloco) => (
                    <li key={bloco.encontro.id}>
                      <Link
                        href={`/materias/${bloco.materia.id}`}
                        className="flex items-center justify-between gap-gutter-sm rounded-xl border border-light-outline-variant/60 dark:border-nocturne-border bg-bento-surface/70 dark:bg-nocturne-canvas px-gutter-md py-gutter-sm hover:opacity-85 transition-opacity duration-state-change"
                      >
                        <span className="font-title text-title-md text-light-on-surface dark:text-nocturne-ink truncate">
                          {bloco.materia.nome}
                        </span>
                        <span className="font-metric text-metric-sm tabular-nums text-navy dark:text-midnight-accent shrink-0">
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
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted">
                Nenhum encontro, avaliação, trabalho ou tarefa nesta data.
              </p>
            ) : (
              itensDoDiaSelecionado.length > 0 && (
                <ul className="flex flex-col divide-y divide-light-outline-variant/60 dark:divide-nocturne-border">
                  {itensDoDiaSelecionado.map(renderItemAgenda)}
                </ul>
              )
            )}
          </motion.section>
        ) : (
          <motion.div
            key="grupos-agenda"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={SURFACE_TRANSITION}
            className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-md"
          >
            {(
              [
                { titulo: 'Esta semana', itens: gruposAgenda.estaSemana },
                { titulo: 'Próxima semana', itens: gruposAgenda.proximaSemana },
                { titulo: 'Depois', itens: gruposAgenda.depois },
              ] as const
            ).map((grupo, idx) => (
              <section
                key={grupo.titulo}
                aria-label={grupo.titulo}
                className={`rounded-2xl p-gutter-lg flex flex-col gap-gutter-sm border ${
                  idx === 0
                    ? 'bg-bento-surface dark:bg-nocturne-surface border-light-outline-variant/60 dark:border-nocturne-border'
                    : 'bg-light-surface-container-lowest dark:bg-nocturne-surface border-light-outline-variant/60 dark:border-nocturne-border'
                }`}
              >
                <div className="flex items-baseline justify-between gap-gutter-sm border-b border-light-outline-variant/60 dark:border-nocturne-border pb-gutter-sm">
                  <h2 className="font-headline text-headline-md text-light-on-surface dark:text-nocturne-ink">
                    {grupo.titulo}
                  </h2>
                  <span className="font-metric text-metric-sm tabular-nums rounded-full bg-light-surface-container-high dark:bg-nocturne-surface-elevated px-2.5 py-0.5 text-navy dark:text-midnight-accent">
                    {grupo.itens.length}
                  </span>
                </div>

                {grupo.itens.length === 0 ? (
                  <p className="font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted py-gutter-sm">
                    Nenhum item previsto.
                  </p>
                ) : (
                  <ul className="flex flex-col divide-y divide-light-outline-variant/60 dark:divide-nocturne-border">
                    {grupo.itens.map(renderItemAgenda)}
                  </ul>
                )}
              </section>
            ))}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
