'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { useSemestra } from '@/context/SemestraProvider';
import {
  Materia,
  SITUACOES_HISTORICO,
  SituacaoHistorico,
} from '@/domain/types';
import {
  calcularResumoHistorico,
  situacaoAceitaNotaFinal,
} from '@/domain/historico';
import {
  classesBadgeSituacao,
  formatarDataDDMM,
  formatarHoras,
  formatarNotaPtBr,
} from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';
import { GraficoEvolucaoCR } from './GraficoEvolucaoCR';
import {
  EditarHistoricoModal,
  LancarHistoricoRapidoModal,
} from './HistoricoModals';

function parseNotaInput(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return null;
  const valor = Number(normalized);
  if (!Number.isFinite(valor)) return null;
  return Math.min(10, Math.max(0, valor));
}

function formatarVariacaoCr(variacao: number): string {
  const sinal = variacao >= 0 ? '+' : '-';
  return `${sinal}${formatarNotaPtBr(Math.abs(variacao), 2)}`;
}

function corNotaHistorico(materia: Materia): string {
  if (materia.situacao === 'Reprovado por nota' || materia.situacao === 'Reprovado por falta') {
    return 'text-light-error dark:text-dark-error';
  }
  if (materia.situacao === 'Aprovado' || materia.situacao === 'Aprovado via VS') {
    return 'text-navy dark:text-[#D8E2FF]';
  }
  return 'text-light-on-surface-variant dark:text-[#A1A1A6]';
}

export function HistoricoView() {
  const {
    state,
    semestreAtivo,
    lancarHistoricoRapido,
    atualizarRegistroHistorico,
    excluirMateria,
  } = useSemestra();

  const resumo = useMemo(
    () => calcularResumoHistorico(state.curso, state.semestres, state.materias),
    [state.curso, state.semestres, state.materias],
  );

  const materiasSemestreAtivo = useMemo(
    () =>
      semestreAtivo
        ? state.materias.filter((m) => m.semestreId === semestreAtivo.id)
        : [],
    [state.materias, semestreAtivo],
  );

  const horasSemestreAtivo = useMemo(
    () => materiasSemestreAtivo.reduce((acc, m) => acc + m.cargaHoraria, 0),
    [materiasSemestreAtivo],
  );

  // Acordeão: semestre arquivado mais recente expandido por padrão
  const [expandidos, setExpandidos] = useState<Record<string, boolean>>({});
  const primeiroArquivadoId = resumo.semestresArquivados[0]?.semestre.id ?? null;

  function estaExpandido(semestreId: string): boolean {
    if (semestreId in expandidos) {
      return expandidos[semestreId];
    }
    return semestreId === primeiroArquivadoId;
  }

  function alternarAcordeao(semestreId: string) {
    setExpandidos((prev) => ({
      ...prev,
      [semestreId]: !estaExpandido(semestreId),
    }));
  }

  // Modal Lançar histórico rápido
  const [rapidoAberto, setRapidoAberto] = useState(false);
  const [rapidoNome, setRapidoNome] = useState('');
  const [rapidoSemestre, setRapidoSemestre] = useState('');
  const [rapidoCarga, setRapidoCarga] = useState('60');
  const [rapidoSituacao, setRapidoSituacao] = useState<SituacaoHistorico>('Aprovado');
  const [rapidoNota, setRapidoNota] = useState('');
  const [rapidoErro, setRapidoErro] = useState<string | null>(null);
  const [salvandoRapido, setSalvandoRapido] = useState(false);

  // Modal Editar registro histórico
  const [editandoMateria, setEditandoMateria] = useState<Materia | null>(null);
  const [editNome, setEditNome] = useState('');
  const [editCarga, setEditCarga] = useState('60');
  const [editSituacao, setEditSituacao] = useState<SituacaoHistorico>('Aprovado');
  const [editNota, setEditNota] = useState('');
  const [salvandoEdicao, setSalvandoEdicao] = useState(false);

  function abrirRapido() {
    setRapidoErro(null);
    setRapidoNome('');
    setRapidoSemestre('');
    setRapidoCarga('60');
    setRapidoSituacao('Aprovado');
    setRapidoNota('');
    setRapidoAberto(true);
  }

  async function handleSalvarRapido(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setRapidoErro(null);
    const cargaNum = Number(rapidoCarga);
    if (!rapidoNome.trim() || !rapidoSemestre.trim() || !Number.isFinite(cargaNum) || cargaNum <= 0) {
      setRapidoErro('Preencha nome da matéria, semestre e carga horária válida.');
      return;
    }

    const aceitaNota = situacaoAceitaNotaFinal(rapidoSituacao);
    const notaNum = aceitaNota ? parseNotaInput(rapidoNota) : null;

    setSalvandoRapido(true);
    try {
      const { semestre } = await lancarHistoricoRapido({
        nome: rapidoNome.trim(),
        semestreNome: rapidoSemestre.trim(),
        cargaHoraria: cargaNum,
        situacao: rapidoSituacao,
        notaFinal: notaNum,
      });
      setExpandidos((prev) => ({ ...prev, [semestre.id]: true }));
      setRapidoAberto(false);
    } catch (err) {
      setRapidoErro(err instanceof Error ? err.message : 'Erro ao salvar no histórico.');
    } finally {
      setSalvandoRapido(false);
    }
  }

  function abrirEdicao(materia: Materia) {
    setEditandoMateria(materia);
    setEditNome(materia.nome);
    setEditCarga(String(materia.cargaHoraria));
    const sitValida: SituacaoHistorico = SITUACOES_HISTORICO.includes(
      materia.situacao as SituacaoHistorico,
    )
      ? (materia.situacao as SituacaoHistorico)
      : 'Aprovado';
    setEditSituacao(sitValida);
    setEditNota(
      materia.notaFinal !== undefined && materia.notaFinal !== null
        ? String(materia.notaFinal)
        : '',
    );
  }

  async function handleSalvarEdicao(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!editandoMateria) return;
    const cargaNum = Number(editCarga);
    const aceitaNota = situacaoAceitaNotaFinal(editSituacao);
    const notaNum = aceitaNota ? parseNotaInput(editNota) : null;

    setSalvandoEdicao(true);
    try {
      await atualizarRegistroHistorico(editandoMateria.id, {
        nome: editNome.trim(),
        cargaHoraria:
          Number.isFinite(cargaNum) && cargaNum > 0 ? cargaNum : editandoMateria.cargaHoraria,
        situacao: editSituacao,
        notaFinal: notaNum,
      });
      setEditandoMateria(null);
    } finally {
      setSalvandoEdicao(false);
    }
  }

  const nomesSemestresArquivados = resumo.semestresArquivados.map((s) => s.semestre.nome);
  const subtituloHeader = [
    semestreAtivo?.nome,
    state.curso?.faculdade,
    state.curso?.nome,
  ]
    .filter(Boolean)
    .join(' · ');

  const percentualBarra = Math.max(0, Math.min(100, resumo.progressoCurso.percentualConcluido));

  return (
    <div className="flex flex-col gap-gutter-lg">
      {/* Page Header */}
      <header className="flex items-end justify-between gap-gutter-md border-b border-light-outline-variant/60 dark:border-[#2C2E33] pb-gutter-md">
        <div className="flex flex-col gap-0.5">
          {subtituloHeader && (
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-[#A1A1A6]">
              {subtituloHeader}
            </span>
          )}
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-light-on-surface dark:text-[#F2F1EE]">
            Histórico &amp; CR
          </h1>
          <span className="font-metric tabular-nums text-metric-sm text-light-on-surface-variant dark:text-[#A1A1A6]">
            {formatarHoras(resumo.progressoCurso.horasConcluidas)} /{' '}
            {formatarHoras(resumo.progressoCurso.cargaHorariaTotal)} (
            {resumo.progressoCurso.percentualConcluido}%)
          </span>
        </div>

        <button
          type="button"
          onClick={abrirRapido}
          className="hidden lg:inline-flex items-center gap-gutter-xs rounded-full bg-[#EEEDE9] dark:bg-[#18191C] border border-light-outline-variant/60 dark:border-[#2C2E33] px-gutter-lg py-gutter-sm font-label text-label-lg text-navy dark:text-[#D8E2FF] hover:bg-white dark:hover:bg-[#23252A] transition-colors duration-state-change"
        >
          <MaterialIcon name="history_edu" className="text-[18px]" />
          <span>Lançar histórico rápido</span>
        </button>
      </header>

      {/* Top 12-col Bento Summary Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-sm items-stretch">
        {/* CR Geral Acumulado + Evolução por Período (8 cols desktop) */}
        <section
          aria-label="CR Geral Acumulado"
          className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-12 gap-gutter-sm items-stretch"
        >
          {/* Bento Metric 1: CR Acumulado */}
          <article className="sm:col-span-5 rounded-2xl bg-[#EEEDE9] text-[#0B0B0D] dark:bg-[#18191C] dark:text-[#F2F1EE] border border-light-outline-variant/40 dark:border-[#2C2E33] p-gutter-lg flex flex-col justify-between gap-gutter-md">
            <div className="flex items-center justify-between gap-gutter-xs">
              <span className="font-body text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
                CR acumulado
              </span>
              {resumo.variacaoCrAnterior !== null && resumo.semestreAnteriorNome && (
                <span className="inline-flex items-center rounded-full bg-[#D8E2FF] text-navy dark:bg-[#22304C] dark:text-[#D8E2FF] px-2.5 py-0.5 font-metric tabular-nums text-label-sm">
                  {formatarVariacaoCr(resumo.variacaoCrAnterior)} vs {resumo.semestreAnteriorNome}
                </span>
              )}
            </div>

            <div className="flex flex-col gap-1 py-gutter-xs">
              <span
                data-testid="cr-geral-valor"
                className="font-metric tabular-nums text-[38px] leading-[42px] font-medium text-[#0B0B0D] dark:text-[#F2F1EE]"
              >
                {resumo.crGeral !== null ? formatarNotaPtBr(resumo.crGeral, 2) : '—'}
              </span>
              <span className="font-metric tabular-nums text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
                {resumo.totalMateriasConcluidas}{' '}
                {resumo.totalMateriasConcluidas === 1 ? 'matéria concluída' : 'matérias concluídas'}{' '}
                · {resumo.progressoCurso.percentualConcluido}% do curso
              </span>
            </div>
          </article>

          {/* Bento Metric 2: Evolução por Período (Pill-Bar SVG Chart) */}
          <div className="sm:col-span-7 flex flex-col">
            <GraficoEvolucaoCR pontos={resumo.evolucaoCr} />
          </div>
        </section>

        {/* Semestre Ativo Card (Deep Midnight Blue Featured Bento — 4 cols desktop) */}
        <section
          aria-label="Semestre Ativo"
          className="lg:col-span-4 rounded-2xl bg-navy text-on-navy p-gutter-lg flex flex-col justify-between gap-gutter-md"
        >
          <div className="flex items-start justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#22304C] text-on-navy px-3 py-1 self-start">
                <MaterialIcon name="flare" className="text-[14px] text-[#D8E2FF]" />
                <span className="font-label text-label-sm">Semestre Ativo</span>
              </span>
              <h2 className="font-metric tabular-nums text-metric-lg text-on-navy pt-1">
                {semestreAtivo ? semestreAtivo.nome : 'Nenhum'}
              </h2>
            </div>
            {semestreAtivo && (
              <span className="rounded-full px-3 py-1 font-label text-label-sm bg-[#0B1B36] text-[#D8E2FF]">
                Em andamento
              </span>
            )}
          </div>

          {semestreAtivo ? (
            <>
              <p className="font-body text-body-sm text-[#B8C6EA]">
                {materiasSemestreAtivo.length}{' '}
                {materiasSemestreAtivo.length === 1 ? 'matéria' : 'matérias'} ·{' '}
                {formatarHoras(horasSemestreAtivo)} · Termina em{' '}
                {formatarDataDDMM(semestreAtivo.dataFim)}
              </p>

              <Link
                href="/semestres/fechar"
                className="w-full inline-flex items-center justify-center gap-gutter-xs rounded-full bg-[#EEEDE9] text-[#0B0B0D] px-gutter-lg py-gutter-md font-label text-label-lg hover:bg-white transition-colors duration-state-change"
              >
                <MaterialIcon name="task_alt" className="text-[18px]" />
                <span>Fechar Semestre / Iniciar Novo</span>
              </Link>
            </>
          ) : (
            <p className="font-body text-body-sm text-[#B8C6EA]">
              Nenhum semestre ativo encontrado.
            </p>
          )}
        </section>
      </div>

      {/* Mobile Quick History Button */}
      <div className="lg:hidden">
        <button
          type="button"
          onClick={abrirRapido}
          className="w-full flex items-center justify-center gap-gutter-xs rounded-full border border-light-outline-variant/60 dark:border-[#2C2E33] bg-[#EEEDE9] dark:bg-[#18191C] px-gutter-lg py-gutter-md font-label text-label-lg text-navy dark:text-[#D8E2FF] hover:bg-white dark:hover:bg-[#23252A] transition-colors duration-state-change"
        >
          <MaterialIcon name="history_edu" className="text-[20px]" />
          <span>+ Lançar histórico rápido</span>
        </button>
      </div>

      {/* Bottom 12-col Split: 8 cols Archived Semesters + 4 cols Integralização */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* Left 8 cols: Semestres Anteriores (Acordeão expansível) */}
        <section
          aria-label="Semestres Anteriores"
          className="lg:col-span-8 flex flex-col gap-gutter-md"
        >
          <div className="flex items-baseline justify-between px-1">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-[#F2F1EE]">
              Semestres Anteriores
            </h2>
            <span className="font-metric tabular-nums text-metric-sm text-light-on-surface-variant dark:text-[#A1A1A6]">
              {resumo.semestresArquivados.length}{' '}
              {resumo.semestresArquivados.length === 1 ? 'arquivado' : 'arquivados'}
            </span>
          </div>

          {resumo.semestresArquivados.length === 0 ? (
            <div className="rounded-2xl border border-light-outline-variant/60 dark:border-[#2C2E33] bg-[#EEEDE9] dark:bg-[#18191C] p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
              <MaterialIcon
                name="school"
                className="text-[32px] text-light-on-surface-variant dark:text-[#A1A1A6]"
              />
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-[#A1A1A6]">
                Nenhum semestre arquivado ainda. Use <strong>Lançar histórico rápido</strong> para
                registrar matérias cursadas anteriormente.
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-sm">
              {resumo.semestresArquivados.map((item) => {
                const aberto = estaExpandido(item.semestre.id);
                return (
                  <article
                    key={item.semestre.id}
                    className="rounded-2xl border border-light-outline-variant/50 dark:border-[#2C2E33] bg-light-surface-container-lowest dark:bg-[#18191C] overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={aberto}
                      onClick={() => alternarAcordeao(item.semestre.id)}
                      className="w-full flex items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md bg-[#EEEDE9]/70 dark:bg-[#18191C] text-left hover:bg-[#EEEDE9] dark:hover:bg-[#23252A] transition-colors duration-state-change"
                    >
                      <div className="flex flex-col sm:flex-row sm:items-baseline gap-gutter-xs sm:gap-gutter-md min-w-0">
                        <span className="font-metric tabular-nums text-title-lg text-navy dark:text-[#F2F1EE]">
                          {item.semestre.nome}
                        </span>
                        <span className="font-metric tabular-nums text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
                          {item.totalMaterias}{' '}
                          {item.totalMaterias === 1 ? 'matéria' : 'matérias'} ·{' '}
                          {formatarHoras(item.horasConcluidas)} · CR{' '}
                          {item.crSemestre !== null ? formatarNotaPtBr(item.crSemestre, 2) : '—'}
                        </span>
                      </div>
                      <motion.span
                        animate={{ rotate: aberto ? 180 : 0 }}
                        transition={{ duration: 0.16, ease: 'easeOut' }}
                        className="shrink-0 flex items-center text-[#59595E] dark:text-[#A1A1A6]"
                      >
                        <MaterialIcon name="expand_more" className="text-[22px]" />
                      </motion.span>
                    </button>

                    <AnimatePresence initial={false}>
                      {aberto && (
                        <motion.div
                          key={`semestre-body-${item.semestre.id}`}
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
                          className="overflow-hidden border-t border-light-outline-variant/50 dark:border-[#2C2E33]"
                        >
                          <div className="divide-y divide-light-outline-variant/50 dark:divide-[#2C2E33]">
                            {item.materias.length === 0 ? (
                              <p className="px-gutter-lg py-gutter-md font-body text-body-sm text-light-on-surface-variant dark:text-[#A1A1A6]">
                                Nenhuma matéria registrada neste semestre.
                              </p>
                            ) : (
                              item.materias.map((materia) => (
                                <div
                                  key={materia.id}
                                  className="px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md"
                                >
                                  <div className="flex flex-col gap-gutter-xs min-w-0">
                                    <span className="font-title text-title-md text-light-on-surface dark:text-[#F2F1EE] truncate">
                                      {materia.nome}
                                    </span>
                                    <div className="flex items-center gap-gutter-sm flex-wrap">
                                      <span className="font-metric tabular-nums text-body-sm text-light-on-surface-variant dark:text-[#A1A1A6]">
                                        {formatarHoras(materia.cargaHoraria)}
                                      </span>
                                      <span
                                        className={`rounded-full px-gutter-sm py-0.5 font-label text-label-sm ${classesBadgeSituacao(
                                          materia.situacao,
                                        )}`}
                                      >
                                        {materia.situacao}
                                      </span>
                                    </div>
                                  </div>

                                  <div className="flex items-center gap-gutter-sm shrink-0">
                                    <span
                                      className={`font-metric tabular-nums text-title-md ${corNotaHistorico(
                                        materia,
                                      )}`}
                                    >
                                      {materia.notaFinal !== undefined && materia.notaFinal !== null
                                        ? formatarNotaPtBr(materia.notaFinal, 1)
                                        : '—'}
                                    </span>
                                    <button
                                      type="button"
                                      aria-label={`Editar ${materia.nome}`}
                                      onClick={() => abrirEdicao(materia)}
                                      className="w-8 h-8 rounded-full border border-light-outline-variant dark:border-[#2C2E33] flex items-center justify-center text-light-on-surface-variant dark:text-[#A1A1A6] hover:text-navy dark:hover:text-[#D8E2FF] transition-colors duration-state-change"
                                    >
                                      <MaterialIcon name="edit" className="text-[16px]" />
                                    </button>
                                    <button
                                      type="button"
                                      aria-label={`Excluir ${materia.nome}`}
                                      onClick={() => void excluirMateria(materia.id)}
                                      className="w-8 h-8 rounded-full border border-light-outline-variant dark:border-[#2C2E33] flex items-center justify-center text-light-on-surface-variant dark:text-[#A1A1A6] hover:text-light-error dark:hover:text-dark-error transition-colors duration-state-change"
                                    >
                                      <MaterialIcon name="delete" className="text-[16px]" />
                                    </button>
                                  </div>
                                </div>
                              ))
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </article>
                );
              })}
            </div>
          )}
        </section>

        {/* Right 4 cols: Integralização Breakdown (Stitch v1.1 Bento Card) */}
        <section
          aria-label="Integralização"
          className="lg:col-span-4 rounded-2xl bg-[#EEEDE9] text-[#0B0B0D] dark:bg-[#18191C] dark:text-[#F2F1EE] border border-light-outline-variant/40 dark:border-[#2C2E33] p-gutter-lg flex flex-col gap-gutter-md"
        >
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-title text-title-md text-[#0B0B0D] dark:text-[#F2F1EE]">
              Integralização
            </h2>
            <span className="font-label text-label-sm font-metric tabular-nums bg-[#D8E2FF] text-navy dark:bg-[#22304C] dark:text-[#D8E2FF] px-2.5 py-0.5 rounded-full">
              {resumo.progressoCurso.percentualConcluido}%
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-metric tabular-nums text-metric-lg text-[#0B0B0D] dark:text-[#F2F1EE]">
                {formatarHoras(resumo.progressoCurso.horasConcluidas)}
              </span>
              <span className="font-body text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
                de {formatarHoras(resumo.progressoCurso.cargaHorariaTotal)}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#D5D4D0] dark:bg-[#0B0B0D] overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-navy dark:bg-[#B8C6EA]"
                initial={{ width: 0 }}
                animate={{ width: `${percentualBarra}%` }}
                transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
              />
            </div>
          </div>

          <div className="flex flex-col divide-y divide-light-outline-variant/60 dark:divide-[#2C2E33] pt-1">
            <div className="py-2.5 flex items-center justify-between">
              <span className="font-body text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
                Matérias concluídas
              </span>
              <span className="font-metric tabular-nums text-metric-sm text-[#0B0B0D] dark:text-[#F2F1EE]">
                {resumo.totalMateriasConcluidas}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="font-body text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
                Horas faltantes
              </span>
              <span className="font-metric tabular-nums text-metric-sm text-[#0B0B0D] dark:text-[#F2F1EE]">
                {formatarHoras(resumo.progressoCurso.horasFaltantes)}
              </span>
            </div>
            <div className="py-2.5 flex items-center justify-between">
              <span className="font-body text-body-sm text-[#59595E] dark:text-[#A1A1A6]">
                Carga horária total
              </span>
              <span className="font-metric tabular-nums text-metric-sm text-[#0B0B0D] dark:text-[#F2F1EE]">
                {formatarHoras(resumo.progressoCurso.cargaHorariaTotal)}
              </span>
            </div>
          </div>
        </section>
      </div>

      {/* Modals: Lançar histórico rápido & Editar registro */}
      <LancarHistoricoRapidoModal
        aberto={rapidoAberto}
        nome={rapidoNome}
        semestre={rapidoSemestre}
        carga={rapidoCarga}
        situacao={rapidoSituacao}
        nota={rapidoNota}
        erro={rapidoErro}
        salvando={salvandoRapido}
        nomesSemestresArquivados={nomesSemestresArquivados}
        onFechar={() => setRapidoAberto(false)}
        onChangeNome={setRapidoNome}
        onChangeSemestre={setRapidoSemestre}
        onChangeCarga={setRapidoCarga}
        onChangeSituacao={(nova) => {
          setRapidoSituacao(nova);
          if (!situacaoAceitaNotaFinal(nova)) {
            setRapidoNota('');
          }
        }}
        onChangeNota={setRapidoNota}
        onSubmit={handleSalvarRapido}
      />

      <EditarHistoricoModal
        materia={editandoMateria}
        nome={editNome}
        carga={editCarga}
        situacao={editSituacao}
        nota={editNota}
        salvando={salvandoEdicao}
        onFechar={() => setEditandoMateria(null)}
        onChangeNome={setEditNome}
        onChangeCarga={setEditCarga}
        onChangeSituacao={(nova) => {
          setEditSituacao(nova);
          if (!situacaoAceitaNotaFinal(nova)) {
            setEditNota('');
          }
        }}
        onChangeNota={setEditNota}
        onSubmit={handleSalvarEdicao}
      />
    </div>
  );
}
