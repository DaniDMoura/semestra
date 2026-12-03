'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { useSemestra } from '@/context/SemestraProvider';
import { calcularMediaAtual, calcularResumoFaltas } from '@/domain/calculations';
import {
  classesBadgeSituacao,
  formatarHoras,
  formatarNotaPtBr,
  nomeDiaSemana,
} from '@/domain/formatters';
import { MaterialIcon } from '@/components/MaterialIcon';
import { MateriaFaltasTab } from '@/components/MateriaFaltasTab';

type SubAbaMateria = 'notas' | 'faltas' | 'tarefas';

export default function DetalheMateriaPage() {
  const params = useParams<{ id: string }>();
  const materiaId = typeof params?.id === 'string' ? params.id : '';
  const { state, loading } = useSemestra();
  const [abaAtiva, setAbaAtiva] = useState<SubAbaMateria>('faltas');

  if (loading) {
    return null;
  }

  const materia = state.materias.find((m) => m.id === materiaId);

  if (!materia) {
    return (
      <div className="flex flex-col gap-gutter-md rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl">
        <h1 className="font-headline text-headline-md">Matéria não encontrada</h1>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          A matéria solicitada não existe ou foi removida.
        </p>
        <Link
          href="/"
          className="self-start rounded bg-navy text-on-navy px-gutter-lg py-gutter-sm font-label text-label-lg"
        >
          Voltar ao Início
        </Link>
      </div>
    );
  }

  const resumoFaltas = calcularResumoFaltas(materia);
  const mediaAtual = calcularMediaAtual(materia);
  const encontrosOrdenados = [...materia.encontros].sort((a, b) => {
    if (a.diaSemana !== b.diaSemana) return a.diaSemana - b.diaSemana;
    return a.horarioInicio.localeCompare(b.horarioInicio);
  });

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Contextual Header */}
      <header className="flex items-center justify-between gap-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
        <div className="flex items-center gap-gutter-md min-w-0">
          <Link
            href="/"
            aria-label="Voltar ao Início"
            className="w-9 h-9 shrink-0 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change"
          >
            <MaterialIcon name="arrow_back" className="text-[20px]" />
          </Link>
          <div className="flex flex-col min-w-0">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Detalhe da Matéria
            </span>
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {state.curso?.faculdade ?? 'Minha Faculdade'}
            </span>
          </div>
        </div>

        <Link
          href={`/materias/${materia.id}/editar`}
          aria-label="Editar matéria"
          className="inline-flex items-center gap-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-gutter-md py-gutter-sm font-label text-label-lg text-navy dark:text-dark-primary hover:bg-light-surface-container-low transition-colors duration-state-change"
        >
          <MaterialIcon name="edit" className="text-[18px]" />
          <span>Editar</span>
        </Link>
      </header>

      {/* Subject Hero Card */}
      <section className="rounded-md bg-navy text-on-navy p-gutter-xl flex flex-col gap-gutter-lg">
        <div className="flex items-start justify-between gap-gutter-md">
          <div className="flex items-center gap-gutter-md min-w-0">
            <div className="w-11 h-11 shrink-0 rounded border border-navy-muted bg-on-navy/10 flex items-center justify-center text-on-navy">
              <MaterialIcon name={materia.icone} className="text-[24px]" />
            </div>
            <div className="flex flex-col gap-gutter-xs min-w-0">
              <h1 className="font-headline text-headline-md lg:text-headline-lg text-on-navy truncate">
                {materia.nome}
              </h1>
              <p className="font-body text-body-sm text-light-on-primary-container flex flex-wrap items-center gap-x-2 gap-y-1">
                <span>{formatarHoras(materia.cargaHoraria)}</span>
                {materia.professor && <span>· {materia.professor}</span>}
                {materia.sala && <span>· {materia.sala}</span>}
                {materia.linkRapido && (
                  <>
                    <span>·</span>
                    <a
                      href={materia.linkRapido}
                      target="_blank"
                      rel="noreferrer"
                      className="underline text-on-navy hover:opacity-80"
                    >
                      Link rápido
                    </a>
                  </>
                )}
              </p>
            </div>
          </div>

          <span
            className={`shrink-0 rounded-full px-gutter-sm py-gutter-xs font-label text-label-sm ${classesBadgeSituacao(materia.situacao)}`}
          >
            {materia.situacao}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-gutter-md border-t border-navy-muted pt-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-primary-container">
              Média Atual
            </span>
            <span className="font-metric text-metric-lg tabular-nums text-on-navy">
              {mediaAtual !== null ? formatarNotaPtBr(mediaAtual) : '—'}
            </span>
          </div>

          <div className="flex flex-col gap-gutter-xs border-l border-navy-muted pl-gutter-md">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-primary-container">
              Saldo de Faltas
            </span>
            <span className="font-metric text-metric-sm tabular-nums text-on-navy">
              {resumoFaltas.estourado
                ? `Limite estourado (${formatarHoras(resumoFaltas.horasFaltadas)} / ${formatarHoras(resumoFaltas.limiteHoras)})`
                : `Restam ${formatarHoras(resumoFaltas.horasRestantes)} (${resumoFaltas.encontrosRestantes} ${resumoFaltas.encontrosRestantes === 1 ? 'encontro' : 'encontros'})`}
            </span>
          </div>
        </div>
      </section>

      {/* Sub-abas do Detalhe da Matéria */}
      <div
        role="tablist"
        aria-label="Seções da Matéria"
        className="grid grid-cols-3 p-gutter-xs rounded bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant"
      >
        {(
          [
            { id: 'notas', label: 'Notas' },
            { id: 'faltas', label: 'Faltas' },
            { id: 'tarefas', label: 'Tarefas & Info' },
          ] as { id: SubAbaMateria; label: string }[]
        ).map((aba) => {
          const selecionada = abaAtiva === aba.id;
          return (
            <button
              key={aba.id}
              type="button"
              role="tab"
              aria-selected={selecionada}
              onClick={() => setAbaAtiva(aba.id)}
              className={`rounded-sm px-gutter-md py-gutter-sm font-label text-label-lg transition-colors duration-state-change ${
                selecionada
                  ? 'bg-navy text-on-navy'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
              }`}
            >
              {aba.label}
            </button>
          );
        })}
      </div>

      {/* Conteúdo da sub-aba ativa */}
      <div role="tabpanel">
        {abaAtiva === 'faltas' && <MateriaFaltasTab materia={materia} />}

        {abaAtiva === 'notas' && (
          <section className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-sm">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Avaliações & Notas
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Acompanhe suas avaliações, trabalhos, VR e VS nesta aba.
            </p>
          </section>
        )}

        {abaAtiva === 'tarefas' && (
          <section className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-md">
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
          </section>
        )}
      </div>
    </div>
  );
}
