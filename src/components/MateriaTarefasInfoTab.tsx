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

const SURFACE_TRANSITION = {
  duration: 0.18,
  ease: [0.2, 0, 0, 1] as const,
};

export function MateriaTarefasInfoTab({ materia }: MateriaTarefasInfoTabProps) {
  const { adicionarTarefa, alternarTarefa, excluirTarefa } = useSemestra();
  const [titulo, setTitulo] = useState('');
  const [data, setData] = useState('');
  const [salvando, setSalvando] = useState(false);
  const [expandidaId, setExpandidaId] = useState<string | null>(null);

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
    <div className="flex flex-col gap-gutter-xl">
      {/* Checklist da Matéria — Lista Editorial Aberta no Canvas */}
      <section aria-label="Checklist da Matéria" className="flex flex-col gap-gutter-md">
        <header className="flex items-baseline justify-between gap-gutter-sm">
          <div className="flex flex-col gap-0.5">
            <h2 className="font-title text-title-md text-on-offwhite dark:text-on-canvas">
              checklist da matéria
            </h2>
            <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
              Tarefas de estudo, listas e revisões (não alteram o CR).
            </p>
          </div>
          <span className="font-body text-body-sm text-navy dark:text-blue-light shrink-0">
            {pendentes} {pendentes === 1 ? 'pendente' : 'pendentes'}
          </span>
        </header>

        <form onSubmit={handleAdicionarTarefa} className="grid grid-cols-1 sm:grid-cols-12 gap-gutter-sm">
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
              className="rounded-xl border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal px-gutter-md py-2.5 font-body text-body-md text-on-offwhite dark:text-on-charcoal focus:border-navy dark:focus:border-blue-light focus:outline-none transition-colors duration-state-change ease-state-change"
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
              className="rounded-xl border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal px-gutter-sm py-2.5 font-metric tabular-nums text-body-md text-on-offwhite dark:text-on-charcoal focus:border-navy dark:focus:border-blue-light focus:outline-none transition-colors duration-state-change ease-state-change"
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
          <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted py-gutter-sm border-t border-outline-light dark:border-outline-dark">
            Nenhuma tarefa cadastrada para esta matéria ainda.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-outline-light dark:divide-outline-dark border-t border-b border-outline-light dark:border-outline-dark">
            {tarefasOrdenadas.map((tarefa) => {
              const estaExpandida = expandidaId === tarefa.id;

              return (
                <motion.li
                  key={tarefa.id}
                  initial={false}
                  animate={{ opacity: tarefa.concluida ? 0.65 : 1 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  className="flex flex-col"
                >
                  <div className="flex items-center gap-gutter-md py-3.5">
                    <input
                      type="checkbox"
                      aria-label={tarefa.titulo}
                      checked={tarefa.concluida}
                      onChange={() => alternarTarefa(materia.id, tarefa.id)}
                      className="w-4 h-4 rounded-sm accent-navy shrink-0 cursor-pointer"
                    />
                    <button
                      type="button"
                      aria-expanded={estaExpandida}
                      onClick={() => setExpandidaId(estaExpandida ? null : tarefa.id)}
                      className="flex items-center justify-between gap-gutter-md min-w-0 flex-1 text-left"
                    >
                      <span
                        className={`font-body text-body-md truncate ${
                          tarefa.concluida
                            ? 'line-through text-offwhite-muted dark:text-on-canvas-muted'
                            : 'text-on-offwhite dark:text-on-canvas'
                        }`}
                      >
                        {tarefa.titulo}
                      </span>
                      {tarefa.data && (
                        <span className="font-metric text-metric-sm tabular-nums text-offwhite-muted dark:text-blue-light shrink-0">
                          {formatarDataDDMM(tarefa.data)}
                        </span>
                      )}
                    </button>
                  </div>

                  {estaExpandida && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={SURFACE_TRANSITION}
                      className="pb-3.5 pl-7 flex items-center gap-gutter-sm"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setExpandidaId(null);
                          void excluirTarefa(materia.id, tarefa.id);
                        }}
                        aria-label={`Excluir tarefa ${tarefa.titulo}`}
                        className="rounded-full border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal-elevated px-3 py-1 font-label text-label-sm text-danger-light dark:text-danger hover:border-danger-light dark:hover:border-danger transition-colors duration-state-change ease-state-change"
                      >
                        Excluir
                      </button>
                    </motion.div>
                  )}
                </motion.li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Encontros Semanais & Informações da Matéria — Lista Editorial Aberta */}
      <section aria-label="Informações e Encontros" className="flex flex-col gap-gutter-md">
        <header className="flex items-baseline justify-between gap-gutter-sm">
          <h2 className="font-title text-title-md text-on-offwhite dark:text-on-canvas">
            Encontros semanais
          </h2>
          <span className="font-body text-body-sm text-navy dark:text-blue-light">
            {encontrosOrdenados.length}{' '}
            {encontrosOrdenados.length === 1 ? 'encontro' : 'encontros'}
          </span>
        </header>

        {encontrosOrdenados.length === 0 ? (
          <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted py-gutter-sm border-t border-outline-light dark:border-outline-dark">
            Nenhum encontro semanal cadastrado para esta matéria.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-outline-light dark:divide-outline-dark border-t border-b border-outline-light dark:border-outline-dark">
            {encontrosOrdenados.map((enc) => (
              <li
                key={enc.id}
                className="py-3.5 flex items-center justify-between gap-gutter-md"
              >
                <div className="flex flex-col gap-0.5 min-w-0">
                  <span className="font-body text-body-md text-on-offwhite dark:text-on-canvas">
                    {nomeDiaSemana(enc.diaSemana)}
                  </span>
                  <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted truncate">
                    {enc.local || materia.sala || 'Local não definido'}
                  </span>
                </div>
                <span className="font-metric text-metric-sm tabular-nums text-navy dark:text-blue-light shrink-0">
                  {enc.horarioInicio} · {formatarHoras(enc.duracaoHoras)}
                </span>
              </li>
            ))}
          </ul>
        )}

        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-md pt-gutter-xs">
          <div className="flex flex-col gap-0.5">
            <dt className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted">
              Modo de média
            </dt>
            <dd className="font-body text-body-md text-on-offwhite dark:text-on-canvas capitalize">
              {materia.modoMedia}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted">
              Carga horária
            </dt>
            <dd className="font-metric text-metric-sm tabular-nums text-on-offwhite dark:text-on-canvas">
              {formatarHoras(materia.cargaHoraria)}
            </dd>
          </div>
          <div className="flex flex-col gap-0.5">
            <dt className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted">
              Limite de faltas
            </dt>
            <dd className="font-metric text-metric-sm tabular-nums text-on-offwhite dark:text-on-canvas">
              {materia.limiteFaltasPercentual}%
            </dd>
          </div>
          {materia.professor && (
            <div className="flex flex-col gap-0.5 col-span-2 sm:col-span-3">
              <dt className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted">
                Professor
              </dt>
              <dd className="font-body text-body-md text-on-offwhite dark:text-on-canvas">
                {materia.professor}
              </dd>
            </div>
          )}
        </dl>
      </section>
    </div>
  );
}
