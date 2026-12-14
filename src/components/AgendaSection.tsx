'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { AgendaBento, ItemAgenda } from '@/domain/agenda';
import { formatarDataDDMM } from '@/domain/formatters';
import { Materia } from '@/domain/types';
import { MaterialIcon } from './MaterialIcon';

type TipoNovoItemAgenda = 'tarefa' | 'avaliacao';

const SURFACE_TRANSITION = {
  duration: 0.2,
  ease: [0.2, 0, 0, 1] as const,
};

interface AgendaSectionProps {
  agendaBento: AgendaBento;
  materiasAtivas: Materia[];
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
  agendaBento,
  materiasAtivas,
  abrirNovaTarefaInicial,
  onAdicionarTarefa,
  onAlternarTarefa,
  onExcluirTarefa,
  onSalvarAvaliacao,
}: AgendaSectionProps) {
  const [formTarefaAberto, setFormTarefaAberto] = useState(abrirNovaTarefaInicial);
  const [tipoNovoItem, setTipoNovoItem] = useState<TipoNovoItemAgenda>('tarefa');
  const [tituloTarefa, setTituloTarefa] = useState('');
  const [materiaTarefaId, setMateriaTarefaId] = useState('');
  const [dataTarefa, setDataTarefa] = useState('');
  const [pesoAvaliacao, setPesoAvaliacao] = useState('');
  const [notaMaxAvaliacao, setNotaMaxAvaliacao] = useState('10');
  const [salvandoTarefa, setSalvandoTarefa] = useState(false);

  const { proximaAvaliacao, proximosItens, totalEventos } = agendaBento;
  const parBento = proximosItens.length >= 2 ? proximosItens.slice(0, 2) : [];
  const listaRestante = proximosItens.length >= 2 ? proximosItens.slice(2) : proximosItens;

  function abrirFormNovaTarefa() {
    setMateriaTarefaId((atual) => atual || materiasAtivas[0]?.id || '');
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

  function renderCompactBentoCard(item: ItemAgenda) {
    if (item.tipo === 'tarefa') {
      return (
        <article
          key={item.id}
          className="rounded-xl bg-white border border-outline-light dark:border-transparent dark:bg-offwhite text-on-offwhite p-gutter-md flex flex-col gap-2 h-full"
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-metric text-metric-sm tabular-nums text-navy">
              {item.data ? formatarDataDDMM(item.data) : 'Sem data'}
            </span>
            <button
              type="button"
              onClick={() => void onExcluirTarefa(item.materiaId, item.entidadeId)}
              aria-label={`Excluir tarefa ${item.titulo}`}
              className="w-6 h-6 rounded-full border border-outline-light flex items-center justify-center text-offwhite-muted hover:text-danger-light hover:border-danger-light transition-colors duration-state-change ease-state-change"
            >
              <MaterialIcon name="delete" className="text-[14px]" />
            </button>
          </div>
          <label className="flex items-start gap-2 min-w-0 cursor-pointer">
            <input
              type="checkbox"
              aria-label={item.titulo}
              checked={Boolean(item.concluida)}
              onChange={() => void onAlternarTarefa(item.materiaId, item.entidadeId)}
              className="mt-1 w-4 h-4 rounded-sm accent-navy shrink-0 cursor-pointer"
            />
            <span className="flex flex-col min-w-0">
              <span
                className={`font-title text-title-md leading-snug ${
                  item.concluida ? 'line-through text-offwhite-muted' : 'text-on-offwhite'
                }`}
              >
                {item.titulo}
              </span>
              <span className="font-body text-body-sm text-offwhite-muted truncate">
                {item.materiaNome} · {item.detalhe}
              </span>
            </span>
          </label>
        </article>
      );
    }

    return (
      <Link
        key={item.id}
        href={`/materias/${item.materiaId}`}
        className="rounded-xl bg-white border border-outline-light dark:border-transparent dark:bg-offwhite text-on-offwhite p-gutter-md flex flex-col gap-2 h-full hover:bg-offwhite dark:hover:bg-white transition-colors duration-state-change ease-state-change"
      >
        <span className="font-metric text-metric-sm tabular-nums text-navy">
          {item.data ? formatarDataDDMM(item.data) : 'Sem data'}
        </span>
        <div className="flex flex-col min-w-0">
          <span className="font-title text-title-md text-on-offwhite leading-snug">
            {item.titulo}
          </span>
          <span className="font-body text-body-sm text-offwhite-muted truncate">
            {item.materiaNome} · {item.detalhe}
          </span>
        </div>
      </Link>
    );
  }

  function renderFullRowCard(item: ItemAgenda) {
    if (item.tipo === 'tarefa') {
      return (
        <article
          key={item.id}
          className="rounded-xl bg-offwhite border border-outline-light dark:border-transparent dark:bg-charcoal text-on-offwhite dark:text-on-charcoal p-gutter-lg flex items-center justify-between gap-gutter-md"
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
                className={`font-title text-title-md truncate ${
                  item.concluida
                    ? 'line-through text-offwhite-muted dark:text-on-canvas-muted'
                    : 'text-on-offwhite dark:text-on-charcoal'
                }`}
              >
                {item.titulo}
              </span>
              <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted truncate">
                {item.materiaNome} · {item.detalhe}
              </span>
            </span>
          </label>
          <div className="flex items-center gap-gutter-xs shrink-0">
            {item.data && (
              <span className="font-metric text-metric-sm tabular-nums text-navy dark:text-blue-light">
                {formatarDataDDMM(item.data)}
              </span>
            )}
            <button
              type="button"
              onClick={() => void onExcluirTarefa(item.materiaId, item.entidadeId)}
              aria-label={`Excluir tarefa ${item.titulo}`}
              className="w-7 h-7 rounded-full border border-outline-light dark:border-outline-dark flex items-center justify-center text-offwhite-muted dark:text-on-canvas-muted hover:text-danger-light dark:hover:text-danger hover:border-danger-light dark:hover:border-danger transition-colors duration-state-change ease-state-change"
            >
              <MaterialIcon name="delete" className="text-[15px]" />
            </button>
          </div>
        </article>
      );
    }

    return (
      <Link
        key={item.id}
        href={`/materias/${item.materiaId}`}
        className="rounded-xl bg-offwhite border border-outline-light dark:border-transparent dark:bg-charcoal text-on-offwhite dark:text-on-charcoal p-gutter-lg flex items-center justify-between gap-gutter-md hover:opacity-85 transition-opacity duration-state-change ease-state-change"
      >
        <div className="flex flex-col min-w-0">
          <span className="font-title text-title-md text-on-offwhite dark:text-on-charcoal truncate">
            {item.titulo} · {item.materiaNome}
          </span>
          <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted truncate">
            {item.detalhe}
          </span>
        </div>
        {item.data && (
          <span className="font-metric text-metric-sm tabular-nums text-navy dark:text-blue-light shrink-0">
            {formatarDataDDMM(item.data)}
          </span>
        )}
      </Link>
    );
  }

  return (
    <section aria-label="Agenda" className="flex flex-col gap-gutter-sm">
      {/* Desktop Column Header (mirrors Grade Semanal header, single line without button) */}
      <header className="hidden lg:flex items-center justify-between gap-2 px-1">
        <h2 className="font-title text-title-md text-on-offwhite dark:text-on-canvas whitespace-nowrap">
          agenda
        </h2>
        <span className="font-body text-body-sm tabular-nums text-offwhite-muted dark:text-on-canvas-muted whitespace-nowrap">
          {totalEventos} {totalEventos === 1 ? 'evento' : 'eventos'}
        </span>
      </header>

      {/* Formulário rápido Nocturne Bento (colapsável com motion) */}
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
            className="rounded-2xl border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal text-on-offwhite dark:text-on-charcoal p-gutter-lg flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between gap-gutter-sm border-b border-outline-light dark:border-outline-dark pb-gutter-sm">
              <span className="font-label text-label-sm uppercase text-offwhite-muted dark:text-on-canvas-muted">
                Tipo de registro
              </span>
              <div
                role="group"
                aria-label="Escolher tipo de item da Agenda"
                className="inline-grid grid-cols-2 p-1 rounded-full bg-offwhite dark:bg-canvas border border-outline-light dark:border-outline-dark"
              >
                <button
                  type="button"
                  aria-pressed={tipoNovoItem === 'tarefa'}
                  onClick={() => setTipoNovoItem('tarefa')}
                  className={`rounded-full px-gutter-md py-1 font-label text-label-sm uppercase transition-colors duration-state-change ease-state-change ${
                    tipoNovoItem === 'tarefa'
                      ? 'bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite'
                      : 'text-offwhite-muted dark:text-on-canvas-muted'
                  }`}
                >
                  Tarefa
                </button>
                <button
                  type="button"
                  aria-pressed={tipoNovoItem === 'avaliacao'}
                  onClick={() => setTipoNovoItem('avaliacao')}
                  className={`rounded-full px-gutter-md py-1 font-label text-label-sm uppercase transition-colors duration-state-change ease-state-change ${
                    tipoNovoItem === 'avaliacao'
                      ? 'bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite'
                      : 'text-offwhite-muted dark:text-on-canvas-muted'
                  }`}
                >
                  Avaliação
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="agenda-tarefa-titulo"
                className="font-label text-label-sm uppercase text-offwhite-muted dark:text-on-canvas-muted"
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
                className="rounded-xl border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-body text-body-md text-on-offwhite dark:text-on-charcoal-elevated"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-gutter-sm">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="agenda-tarefa-materia"
                  className="font-label text-label-sm uppercase text-offwhite-muted dark:text-on-canvas-muted"
                >
                  Matéria
                </label>
                <select
                  id="agenda-tarefa-materia"
                  value={materiaTarefaId || materiasAtivas[0]?.id || ''}
                  onChange={(e) => setMateriaTarefaId(e.target.value)}
                  className="rounded-xl border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-body text-body-md text-on-offwhite dark:text-on-charcoal-elevated"
                >
                  {materiasAtivas.map((mat) => (
                    <option key={mat.id} value={mat.id}>
                      {mat.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="agenda-tarefa-data"
                  className="font-label text-label-sm uppercase text-offwhite-muted dark:text-on-canvas-muted"
                >
                  Data (opcional)
                </label>
                <input
                  id="agenda-tarefa-data"
                  type="date"
                  value={dataTarefa}
                  onChange={(e) => setDataTarefa(e.target.value)}
                  className="rounded-xl border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-sm py-gutter-sm font-metric tabular-nums text-body-md text-on-offwhite dark:text-on-charcoal-elevated"
                />
              </div>
            </div>

            {tipoNovoItem === 'avaliacao' && (
              <div className="grid grid-cols-2 gap-gutter-sm">
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="agenda-avaliacao-peso"
                    className="font-label text-label-sm uppercase text-offwhite-muted dark:text-on-canvas-muted"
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
                    className="rounded-xl border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-on-offwhite dark:text-on-charcoal-elevated"
                  />
                </div>
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="agenda-avaliacao-notamax"
                    className="font-label text-label-sm uppercase text-offwhite-muted dark:text-on-canvas-muted"
                  >
                    Nota máxima
                  </label>
                  <input
                    id="agenda-avaliacao-notamax"
                    type="text"
                    inputMode="decimal"
                    value={notaMaxAvaliacao}
                    onChange={(e) => setNotaMaxAvaliacao(e.target.value)}
                    className="rounded-xl border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-on-offwhite dark:text-on-charcoal-elevated"
                  />
                </div>
              </div>
            )}

            <div className="flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setFormTarefaAberto(false)}
                className="rounded-full border border-outline-light dark:border-outline-dark px-gutter-lg py-gutter-sm font-label text-label-lg text-on-offwhite dark:text-on-charcoal"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={salvandoTarefa || !tituloTarefa.trim()}
                className="rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-gutter-lg py-gutter-sm font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white disabled:opacity-50 transition-colors duration-state-change ease-state-change"
              >
                {tipoNovoItem === 'avaliacao' ? 'Salvar avaliação' : 'Salvar tarefa'}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Empty state OR Chronological Bento Feed */}
      {totalEventos === 0 ? (
        <div
          data-testid="agenda-empty-state"
          className="rounded-2xl bg-white border border-outline-light dark:border-transparent dark:bg-charcoal text-on-offwhite dark:text-on-charcoal p-gutter-xl flex flex-col gap-gutter-md"
        >
          <div className="flex items-start gap-gutter-md">
            <div className="w-10 h-10 shrink-0 rounded-full bg-blue-tint dark:bg-navy flex items-center justify-center text-navy dark:text-blue-tint">
              <MaterialIcon name="event_available" className="text-[20px]" />
            </div>
            <div className="flex flex-col gap-1">
              <h3 className="font-title text-title-md text-on-offwhite dark:text-on-charcoal">
                nenhum evento futuro na agenda
              </h3>
              <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                {materiasAtivas.length === 0
                  ? 'Adicione suas matérias para registrar datas de avaliações, trabalhos e tarefas.'
                  : 'Registre datas de avaliações, trabalhos ou tarefas para acompanhar tudo em ordem cronológica.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-gutter-sm">
            {materiasAtivas.length === 0 ? (
              <Link
                href="/materias/nova"
                className="inline-flex items-center gap-gutter-xs rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-gutter-lg py-gutter-sm font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change"
              >
                <MaterialIcon name="add" className="text-[18px]" />
                <span>Adicionar matéria</span>
              </Link>
            ) : (
              <button
                type="button"
                onClick={abrirFormNovaTarefa}
                className="inline-flex items-center gap-gutter-xs rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-gutter-lg py-gutter-sm font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change"
              >
                <span>+ nova tarefa</span>
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="flex flex-col gap-gutter-xs">
          {/* Forest Green Hero: Próxima Avaliação (ou Próximo Trabalho) */}
          {proximaAvaliacao && (
            <Link
              href={`/materias/${proximaAvaliacao.materiaId}`}
              data-testid="agenda-proxima-avaliacao"
              className="rounded-2xl bg-navy text-on-navy p-gutter-lg flex flex-col gap-gutter-sm hover:bg-blue-deep transition-colors duration-state-change ease-state-change"
            >
              <header className="flex items-center justify-between gap-2">
                <span className="font-label text-label-sm text-blue-tint">
                  {proximaAvaliacao.tipo === 'avaliacao'
                    ? 'próxima avaliação'
                    : 'próximo trabalho'}
                </span>
                {proximaAvaliacao.data && (
                  <span className="font-metric text-metric-sm tabular-nums text-danger">
                    {formatarDataDDMM(proximaAvaliacao.data)}
                  </span>
                )}
              </header>
              <span className="font-title text-title-lg text-on-navy">
                {proximaAvaliacao.titulo} · {proximaAvaliacao.materiaNome}
              </span>
              <span className="font-body text-body-sm text-blue-light">
                {proximaAvaliacao.detalhe}
              </span>
            </Link>
          )}

          {/* 2-Column Bento Pair for next 2 items */}
          {parBento.length > 0 && (
            <div className="grid grid-cols-2 gap-gutter-xs items-stretch">
              {parBento.map((item) => renderCompactBentoCard(item))}
            </div>
          )}

          {/* Remaining chronological bento rows */}
          {listaRestante.map((item) => renderFullRowCard(item))}

          {/* Discreet footer action to create Tarefa/Avaliação */}
          {materiasAtivas.length > 0 && !formTarefaAberto && (
            <div className="pt-1 flex justify-start">
              <button
                type="button"
                onClick={abrirFormNovaTarefa}
                className="inline-flex items-center gap-1 rounded-full bg-white border border-outline-light dark:border-transparent dark:bg-charcoal text-offwhite-muted dark:text-on-canvas-muted hover:text-navy dark:hover:text-on-charcoal px-3.5 py-1.5 font-label text-label-sm transition-colors duration-state-change ease-state-change"
              >
                <span>+ nova tarefa</span>
              </button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
