'use client';

import React, { useMemo, useState } from 'react';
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
      {/* Checklist da Matéria */}
      <section
        aria-label="Checklist da Matéria"
        className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="flex items-baseline justify-between gap-gutter-sm">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Checklist da Matéria
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Tarefas de estudo, listas e revisões (não alteram o CR).
            </p>
          </div>
          <span className="font-metric text-metric-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
            {pendentes} {pendentes === 1 ? 'pendente' : 'pendentes'}
          </span>
        </div>

        <form
          onSubmit={handleAdicionarTarefa}
          className="grid grid-cols-1 sm:grid-cols-12 gap-gutter-sm border-b border-light-outline-variant/60 dark:border-dark-outline-variant/60 pb-gutter-md"
        >
          <div className="sm:col-span-6 flex flex-col gap-gutter-xs">
            <label
              htmlFor="materia-nova-tarefa-titulo"
              className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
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
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
          </div>

          <div className="sm:col-span-3 flex flex-col gap-gutter-xs">
            <label
              htmlFor="materia-nova-tarefa-data"
              className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              Data opcional
            </label>
            <input
              id="materia-nova-tarefa-data"
              type="date"
              value={data}
              onChange={(e) => setData(e.target.value)}
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-sm py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
          </div>

          <div className="sm:col-span-3 flex items-end">
            <button
              type="submit"
              disabled={salvando || !titulo.trim()}
              className="w-full inline-flex items-center justify-center gap-gutter-xs rounded bg-navy text-on-navy px-gutter-md py-gutter-sm font-label text-label-lg hover:bg-light-primary disabled:opacity-50 transition-colors duration-state-change"
            >
              <MaterialIcon name="add_task" className="text-[18px]" />
              <span>Adicionar tarefa</span>
            </button>
          </div>
        </form>

        {tarefasOrdenadas.length === 0 ? (
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant py-gutter-sm">
            Nenhuma tarefa cadastrada para esta matéria ainda.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-light-outline-variant/60 dark:divide-dark-outline-variant/60">
            {tarefasOrdenadas.map((tarefa) => (
              <li
                key={tarefa.id}
                className="flex items-center justify-between gap-gutter-md py-gutter-sm"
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
                        ? 'line-through text-light-on-surface-variant dark:text-dark-on-surface-variant'
                        : 'text-light-on-surface dark:text-dark-on-surface'
                    }`}
                  >
                    {tarefa.titulo}
                  </span>
                </label>

                <div className="flex items-center gap-gutter-sm shrink-0">
                  {tarefa.data && (
                    <span className="font-metric text-metric-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {formatarDataDDMM(tarefa.data)}
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => excluirTarefa(materia.id, tarefa.id)}
                    aria-label={`Excluir tarefa ${tarefa.titulo}`}
                    className="w-8 h-8 rounded-full border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error hover:border-light-error dark:hover:text-dark-error dark:hover:border-dark-error transition-colors duration-state-change"
                  >
                    <MaterialIcon name="delete" className="text-[16px]" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Encontros Semanais & Informações da Matéria */}
      <section
        aria-label="Informações e Encontros"
        className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="flex items-baseline justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Encontros semanais
          </h2>
          <span className="font-metric text-metric-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {encontrosOrdenados.length}{' '}
            {encontrosOrdenados.length === 1 ? 'encontro' : 'encontros'}
          </span>
        </div>

        {encontrosOrdenados.length === 0 ? (
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Nenhum encontro semanal cadastrado para esta matéria.
          </p>
        ) : (
          <ul className="flex flex-col gap-gutter-sm">
            {encontrosOrdenados.map((enc) => (
              <li
                key={enc.id}
                className="flex items-center justify-between gap-gutter-md rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm"
              >
                <div className="flex flex-col">
                  <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                    {nomeDiaSemana(enc.diaSemana)}
                  </span>
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {enc.local || materia.sala || 'Local não definido'}
                  </span>
                </div>
                <span className="font-metric text-metric-sm tabular-nums text-navy dark:text-dark-primary">
                  {enc.horarioInicio} · {formatarHoras(enc.duracaoHoras)}
                </span>
              </li>
            ))}
          </ul>
        )}

        <dl className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-md border-t border-light-outline-variant/60 dark:border-dark-outline-variant/60 pt-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <dt className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Modo de média
            </dt>
            <dd className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface capitalize">
              {materia.modoMedia}
            </dd>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <dt className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Carga horária
            </dt>
            <dd className="font-metric text-metric-sm tabular-nums text-light-on-surface dark:text-dark-on-surface">
              {formatarHoras(materia.cargaHoraria)}
            </dd>
          </div>
          <div className="flex flex-col gap-gutter-xs">
            <dt className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Limite de faltas
            </dt>
            <dd className="font-metric text-metric-sm tabular-nums text-light-on-surface dark:text-dark-on-surface">
              {materia.limiteFaltasPercentual}%
            </dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
