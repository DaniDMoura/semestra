'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Materia } from '@/domain/types';
import { formatarDataDDMM, formatarHoras, nomeDiaSemana } from '@/domain/formatters';
import { useSemestra } from '@/context/SemestraProvider';
import { MaterialIcon } from './MaterialIcon';

interface MateriaTarefasInfoTabProps {
  materia: Materia;
}

export function MateriaTarefasInfoTab({ materia }: MateriaTarefasInfoTabProps) {
  const { adicionarTarefa, alternarTarefa, excluirTarefa } = useSemestra();
  const [titulo, setTitulo] = useState('');
  const [data, setData] = useState('');
  const [salvando, setSalvando] = useState(false);

  const tarefasOrdenadas = useMemo(() => {
    return [...materia.tarefas].sort((a, b) => {
      if (a.concluida !== b.concluida) return a.concluida ? 1 : -1;
      if (a.data && b.data) return a.data.localeCompare(b.data);
      if (a.data && !b.data) return -1;
      if (!a.data && b.data) return 1;
      return a.titulo.localeCompare(b.titulo, 'pt-BR');
    });
  }, [materia.tarefas]);

  const encontrosOrdenados = useMemo(() => {
    return [...materia.encontros].sort((a, b) => {
      if (a.diaSemana !== b.diaSemana) return a.diaSemana - b.diaSemana;
      return a.horarioInicio.localeCompare(b.horarioInicio);
    });
  }, [materia.encontros]);

  const pendentes = materia.tarefas.filter((t) => !t.concluida).length;

  async function handleAdicionarTarefa(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!titulo.trim() || salvando) return;
    setSalvando(true);
    try {
      await adicionarTarefa(materia.id, {
        titulo: titulo.trim(),
        data: data.trim() || undefined,
      });
      setTitulo('');
      setData('');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Checklist da Matéria (Charcoal Card) */}
      <section
        aria-label="Checklist da Matéria"
        className="rounded-2xl border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal text-on-offwhite dark:text-on-charcoal p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="flex items-baseline justify-between gap-gutter-sm">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-title text-title-lg text-on-offwhite dark:text-on-charcoal">
              Checklist da Matéria
            </h2>
            <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
              Tarefas de estudo, listas e revisões (não alteram o CR).
            </p>
          </div>
          <span className="font-metric text-metric-sm tabular-nums text-navy dark:text-blue-light shrink-0">
            {pendentes} {pendentes === 1 ? 'pendente' : 'pendentes'}
          </span>
        </div>

        <form
          onSubmit={handleAdicionarTarefa}
          className="grid grid-cols-1 sm:grid-cols-12 gap-gutter-sm border-b border-outline-light dark:border-outline-dark pb-gutter-md"
        >
          <div className="sm:col-span-6 flex flex-col gap-1.5">
            <label
              htmlFor="materia-nova-tarefa-titulo"
              className="font-label text-label-sm text-navy dark:text-blue-light"
            >
              Nova tarefa
            </label>
            <input
              id="materia-nova-tarefa-titulo"
              type="text"
              required
              placeholder="Ex.: Resolver lista de exercícios 3"
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              className="rounded-xl border border-outline-light dark:border-outline-dark bg-canvas-light dark:bg-canvas px-gutter-md py-2.5 font-body text-body-md text-on-offwhite dark:text-on-charcoal focus:border-navy dark:focus:border-blue-light focus:outline-none transition-colors duration-state-change ease-state-change"
            />
          </div>

          <div className="sm:col-span-3 flex flex-col gap-1.5">
            <label
              htmlFor="materia-nova-tarefa-data"
              className="font-label text-label-sm text-navy dark:text-blue-light"
            >
              Data opcional
            </label>
            <input
              id="materia-nova-tarefa-data"
              type="date"
              value={data}
              onChange={(e) => setData(e.target.value)}
              className="rounded-xl border border-outline-light dark:border-outline-dark bg-canvas-light dark:bg-canvas px-gutter-sm py-2.5 font-metric tabular-nums text-body-md text-on-offwhite dark:text-on-charcoal focus:border-navy dark:focus:border-blue-light focus:outline-none transition-colors duration-state-change ease-state-change"
            />
          </div>

          <div className="sm:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={salvando || !titulo.trim()}
              className="w-full inline-flex items-center justify-center gap-gutter-xs rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-4 py-2.5 font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white disabled:opacity-50 transition-colors duration-state-change ease-state-change"
            >
              <MaterialIcon name="add_task" className="text-[18px]" />
              <span>Adicionar tarefa</span>
            </button>
          </div>
        </form>

        {tarefasOrdenadas.length === 0 ? (
          <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted py-gutter-sm">
            Nenhuma tarefa cadastrada para esta matéria ainda.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-outline-light dark:divide-outline-dark">
            {tarefasOrdenadas.map((tarefa) => (
              <motion.li
                key={tarefa.id}
                initial={false}
                animate={{ opacity: tarefa.concluida ? 0.65 : 1 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                className="flex items-center justify-between gap-gutter-md py-3 first:pt-0 last:pb-0"
              >
                <label className="flex items-center gap-gutter-md min-w-0 flex-1 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tarefa.concluida}
                    onChange={() => alternarTarefa(materia.id, tarefa.id)}
                    className="w-4 h-4 rounded-sm accent-navy shrink-0 cursor-pointer"
                  />
                  <span
                    className={`font-body text-body-md truncate ${
                      tarefa.concluida
                        ? 'line-through text-offwhite-muted dark:text-on-canvas-muted'
                        : 'text-on-offwhite dark:text-on-charcoal'
                    }`}
                  >
                    {tarefa.titulo}
                  </span>
                </label>

                <div className="flex items-center gap-gutter-sm shrink-0">
                  {tarefa.data && (
                    <span className="font-metric text-metric-sm tabular-nums text-offwhite-muted dark:text-blue-light">
                      {formatarDataDDMM(tarefa.data)}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => excluirTarefa(materia.id, tarefa.id)}
                    aria-label={`Excluir tarefa ${tarefa.titulo}`}
                    className="w-8 h-8 rounded-full border border-outline-light dark:border-outline-dark bg-canvas-light dark:bg-charcoal-elevated flex items-center justify-center text-offwhite-muted dark:text-on-canvas-muted hover:text-light-error hover:border-light-error dark:hover:text-dark-error dark:hover:border-dark-error transition-colors duration-state-change ease-state-change"
                  >
                    <MaterialIcon name="delete" className="text-[16px]" />
                  </button>
                </div>
              </motion.li>
            ))}
          </ul>
        )}
      </section>

      {/* Encontros Semanais & Informações da Matéria (Warm Offwhite Bento Card) */}
      <section
        aria-label="Informações e Encontros"
        className="rounded-2xl bg-white border border-outline-light dark:border-transparent dark:bg-offwhite text-on-offwhite p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="flex items-baseline justify-between gap-gutter-sm">
          <h2 className="font-title text-title-lg text-on-offwhite">
            Encontros semanais
          </h2>
          <span className="font-metric text-metric-sm tabular-nums text-offwhite-muted">
            {encontrosOrdenados.length}{' '}
            {encontrosOrdenados.length === 1 ? 'encontro' : 'encontros'}
          </span>
        </div>

        {encontrosOrdenados.length === 0 ? (
          <p className="font-body text-body-sm text-offwhite-muted">
            Nenhum encontro semanal cadastrado para esta matéria.
          </p>
        ) : (
          <ul className="flex flex-col gap-gutter-sm">
            {encontrosOrdenados.map((enc) => (
              <li
                key={enc.id}
                className="flex items-center justify-between gap-gutter-md rounded-xl border border-outline-light bg-canvas-light dark:bg-white px-gutter-md py-3"
              >
                <div className="flex flex-col">
                  <span className="font-title text-title-md text-on-offwhite">
                    {nomeDiaSemana(enc.diaSemana)}
                  </span>
                  <span className="font-body text-body-sm text-offwhite-muted">
                    {enc.local || materia.sala || 'Local não definido'}
                  </span>
                </div>
                <span className="font-metric text-metric-sm tabular-nums text-navy">
                  {enc.horarioInicio} · {formatarHoras(enc.duracaoHoras)}
                </span>
              </li>
            ))}
          </ul>
        )}

        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-md border-t border-outline-light pt-gutter-md">
          <div className="flex flex-col gap-0.5">
            <dt className="font-label text-label-sm text-navy">
              Modo de média
            </dt>
            <dd className="font-body text-body-md text-on-offwhite capitalize">
              {materia.modoMedia}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="font-label text-label-sm text-navy">
              Carga horária
            </dt>
            <dd className="font-metric text-metric-sm tabular-nums text-on-offwhite">
              {formatarHoras(materia.cargaHoraria)}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="font-label text-label-sm text-navy">
              Limite de faltas
            </dt>
            <dd className="font-metric text-metric-sm tabular-nums text-on-offwhite">
              {materia.limiteFaltasPercentual}%
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
