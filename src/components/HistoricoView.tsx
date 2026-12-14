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
  EditarSemestreAtivoModal,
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
    return 'text-danger-light dark:text-danger';
  }
  if (materia.situacao === 'Aprovado' || materia.situacao === 'Aprovado via VS') {
    return 'text-navy dark:text-blue-light';
  }
  return 'text-offwhite-muted dark:text-on-canvas-muted';
}

export function HistoricoView() {
  const {
    state,
    semestreAtivo,
    atualizarSemestre,
    lancarHistoricoRapido,
    atualizarRegistroHistorico,
    excluirMateria,
  } = useSemestra();

  const resumo = useMemo(
    () =>
      calcularResumoHistorico(
        state.curso,
        state.semestres,
        state.materias,
        undefined,
        state.atividadesComplementares,
        state.matrizCurricular,
      ),
    [
      state.curso,
      state.semestres,
      state.materias,
      state.atividadesComplementares,
      state.matrizCurricular,
    ],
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

  // Modal Editar Semestre ativo
  const [editSemestreAberto, setEditSemestreAberto] = useState(false);
  const [editSemestreNome, setEditSemestreNome] = useState('');
  const [editSemestreInicio, setEditSemestreInicio] = useState('');
  const [editSemestreFim, setEditSemestreFim] = useState('');
  const [editSemestreErro, setEditSemestreErro] = useState<string | null>(null);
  const [salvandoSemestre, setSalvandoSemestre] = useState(false);

  function abrirEdicaoSemestreAtivo() {
    if (!semestreAtivo) return;
    setEditSemestreErro(null);
    setEditSemestreNome(semestreAtivo.nome);
    setEditSemestreInicio(semestreAtivo.dataInicio);
    setEditSemestreFim(semestreAtivo.dataFim);
    setEditSemestreAberto(true);
  }

  async function handleSalvarSemestreAtivo(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!semestreAtivo) return;
    setEditSemestreErro(null);

    const nomeLimpo = editSemestreNome.trim();
    if (!nomeLimpo || !editSemestreInicio || !editSemestreFim) {
      setEditSemestreErro('Preencha nome, data de início e data de término.');
      return;
    }
    if (editSemestreFim < editSemestreInicio) {
      setEditSemestreErro('A data de término deve ser igual ou posterior à data de início.');
      return;
    }

    setSalvandoSemestre(true);
    try {
      await atualizarSemestre(semestreAtivo.id, {
        nome: nomeLimpo,
        dataInicio: editSemestreInicio,
        dataFim: editSemestreFim,
      });
      setEditSemestreAberto(false);
    } catch (err) {
      setEditSemestreErro(
        err instanceof Error ? err.message : 'Erro ao atualizar o semestre ativo.',
      );
    } finally {
      setSalvandoSemestre(false);
    }
  }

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
  const percentualBarra = Math.max(0, Math.min(100, resumo.progressoCurso.percentualConcluido));

  return (
    <div className="flex flex-col gap-gutter-md lg:gap-gutter-lg">
      {/* Top Bento Row: Mobile (CR + Concluídas -> Evolução -> Semestre Ativo) | Desktop (CR + Evolução + Semestre Ativo) */}
      <section
        aria-label="CR Geral Acumulado"
        className="grid grid-cols-12 gap-gutter-sm lg:gap-gutter-md items-stretch"
      >
        {/* Bento Metric 1: CR Acumulado */}
        <article className="col-span-6 lg:col-span-3 rounded-2xl bg-white border border-outline-light dark:border-transparent dark:bg-offwhite text-on-offwhite p-gutter-lg flex flex-col justify-between h-full">
          <span className="font-body text-body-sm text-offwhite-muted">cr acumulado</span>
          <div className="flex flex-col items-center lg:items-start py-gutter-sm lg:pb-0 lg:pt-gutter-lg">
            <span
              data-testid="cr-geral-valor"
              className="font-metric text-metric-xl-mobile lg:text-metric-xl tabular-nums text-on-offwhite"
            >
              {resumo.crGeral !== null ? formatarNotaPtBr(resumo.crGeral, 2) : '—'}
            </span>
            {resumo.variacaoCrAnterior !== null && resumo.semestreAnteriorNome ? (
              <span className="font-metric tabular-nums text-body-sm text-navy mt-1">
                {formatarVariacaoCr(resumo.variacaoCrAnterior)} vs {resumo.semestreAnteriorNome}
              </span>
            ) : (
              <span className="font-body text-body-sm text-offwhite-muted mt-1">
                {resumo.progressoCurso.percentualConcluido}% do curso
              </span>
            )}
          </div>
        </article>

        {/* Bento Metric 2: Concluídas (Mobile only — Desktop uses Integralização card) */}
        <article
          data-testid="card-concluidas-mobile"
          className="col-span-6 lg:hidden rounded-2xl bg-white border border-outline-light dark:border-transparent dark:bg-offwhite text-on-offwhite p-gutter-lg flex flex-col justify-between h-full"
        >
          <span className="font-body text-body-sm text-offwhite-muted">concluídas</span>
          <div className="flex flex-col items-center py-gutter-sm">
            <span className="font-metric text-metric-xl-mobile tabular-nums text-on-offwhite">
              {formatarHoras(resumo.progressoCurso.horasConcluidas)}
            </span>
            <span className="font-body text-body-sm text-offwhite-muted mt-1 text-center">
              {resumo.totalMateriasConcluidas}{' '}
              {resumo.totalMateriasConcluidas === 1 ? 'matéria' : 'matérias'} ·{' '}
              {resumo.progressoCurso.percentualConcluido}%
            </span>
          </div>
        </article>

        {/* Bento Metric 3: Evolução por Semestre (Offwhite Pill-Bar Chart) */}
        <div className="col-span-12 lg:col-span-5 flex flex-col">
          <GraficoEvolucaoCR
            pontos={resumo.evolucaoCr}
            onLancarHistorico={abrirRapido}
            possuiSemestreAtivo={Boolean(semestreAtivo)}
          />
        </div>

        {/* Bento Metric 4: Semestre Ativo (Forest Green Compact Card) */}
        <section
          aria-label="Semestre Ativo"
          className="col-span-12 lg:col-span-4 rounded-2xl bg-navy text-on-navy p-gutter-lg flex flex-col justify-between gap-gutter-md h-full"
        >
          {semestreAtivo ? (
            <>
              <header className="flex items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-title text-title-md lg:font-body lg:text-body-sm text-on-navy lg:text-blue-light truncate">
                    semestre ativo
                  </span>
                  <span className="lg:hidden font-title text-title-md font-metric tabular-nums text-on-navy shrink-0">
                    · {semestreAtivo.nome}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="lg:hidden font-body text-body-sm text-blue-light">
                    {materiasSemestreAtivo.length}{' '}
                    {materiasSemestreAtivo.length === 1 ? 'matéria' : 'matérias'} ·{' '}
                    {formatarHoras(horasSemestreAtivo)}
                  </span>
                  <span className="hidden lg:inline font-body text-body-sm text-blue-light">
                    termina em {formatarDataDDMM(semestreAtivo.dataFim)}
                  </span>
                  <button
                    type="button"
                    aria-label="Editar semestre ativo"
                    onClick={abrirEdicaoSemestreAtivo}
                    className="w-7 h-7 rounded-full bg-blue-deep text-blue-tint hover:bg-blue-mid flex items-center justify-center transition-colors duration-state-change ease-state-change shrink-0"
                  >
                    <MaterialIcon name="edit" className="text-[14px]" />
                  </button>
                </div>
              </header>

              <div className="hidden lg:flex flex-col gap-0.5">
                <span className="font-metric tabular-nums text-headline-md text-on-navy">
                  {semestreAtivo.nome}
                </span>
                <span className="font-body text-body-sm text-blue-light">
                  {materiasSemestreAtivo.length}{' '}
                  {materiasSemestreAtivo.length === 1 ? 'matéria' : 'matérias'} ·{' '}
                  {formatarHoras(horasSemestreAtivo)}
                </span>
              </div>

              <div className="flex items-center justify-between gap-gutter-md lg:block">
                <span className="lg:hidden font-body text-body-md text-blue-tint">
                  Termina em {formatarDataDDMM(semestreAtivo.dataFim)}
                </span>
                <Link
                  href="/semestres/fechar"
                  aria-label="Fechar Semestre / Iniciar Novo"
                  className="inline-flex lg:flex lg:w-full items-center justify-center rounded-full bg-offwhite text-on-offwhite px-5 py-2.5 font-label text-label-sm hover:bg-white transition-colors duration-state-change ease-state-change shrink-0"
                >
                  fechar semestre
                </Link>
              </div>
            </>
          ) : (
            <div className="flex flex-col justify-between gap-gutter-md h-full">
              <span className="font-title text-title-md lg:font-body lg:text-body-sm text-on-navy lg:text-blue-light">
                semestre ativo
              </span>
              <p className="font-body text-body-sm text-blue-light">
                Nenhum semestre ativo encontrado.
              </p>
            </div>
          )}
        </section>
      </section>

      {/* Bottom 12-col Split: 8 cols Archived Semesters + 4 cols Integralização */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-sm lg:gap-gutter-lg items-start">
        {/* Left 8 cols: Semestres Anteriores (Acordeão expansível) */}
        <section
          aria-label="Semestres Anteriores"
          className="lg:col-span-8 flex flex-col gap-gutter-sm"
        >
          <div className="flex items-baseline justify-between px-1">
            <h2 className="font-title text-title-md text-on-offwhite dark:text-on-canvas">
              semestres anteriores
            </h2>
            <span className="font-metric tabular-nums text-metric-sm text-offwhite-muted dark:text-on-canvas-muted">
              {resumo.semestresArquivados.length}{' '}
              {resumo.semestresArquivados.length === 1 ? 'arquivado' : 'arquivados'}
            </span>
          </div>

          {resumo.semestresArquivados.length === 0 ? (
            <div className="rounded-2xl bg-white border border-outline-light dark:border-transparent dark:bg-charcoal p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
              <MaterialIcon
                name="school"
                className="text-[32px] text-offwhite-muted dark:text-on-canvas-muted"
              />
              <p className="font-body text-body-md text-offwhite-muted dark:text-on-canvas-muted">
                Nenhum semestre arquivado ainda. Use <strong>Lançar histórico</strong> para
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
                    className="rounded-2xl bg-white border border-outline-light dark:border-transparent dark:bg-charcoal text-on-offwhite dark:text-on-charcoal overflow-hidden"
                  >
                    <button
                      type="button"
                      aria-expanded={aberto}
                      onClick={() => alternarAcordeao(item.semestre.id)}
                      className="w-full flex items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md text-left hover:bg-offwhite/60 dark:hover:bg-charcoal-elevated/70 transition-colors duration-state-change ease-state-change"
                    >
                      <div className="flex flex-col gap-0.5 min-w-0">
                        <div className="flex items-baseline gap-2 min-w-0">
                          <span className="font-title text-title-md font-metric tabular-nums text-on-offwhite dark:text-on-charcoal">
                            {item.semestre.nome}
                          </span>
                          {aberto && (
                            <span className="font-metric tabular-nums text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                              · {formatarHoras(item.horasConcluidas)}
                            </span>
                          )}
                        </div>
                        {!aberto && (
                          <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                            {item.totalMaterias}{' '}
                            {item.totalMaterias === 1 ? 'matéria' : 'matérias'} ·{' '}
                            {formatarHoras(item.horasConcluidas)}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-gutter-xs shrink-0">
                        <span className="font-metric tabular-nums text-metric-sm text-navy dark:text-blue-light">
                          CR {item.crSemestre !== null ? formatarNotaPtBr(item.crSemestre, 2) : '—'}
                        </span>
                        <motion.span
                          animate={{ rotate: aberto ? 180 : 0 }}
                          transition={{ duration: 0.16, ease: 'easeOut' }}
                          className="shrink-0 flex items-center text-offwhite-muted dark:text-on-canvas-muted"
                        >
                          <MaterialIcon name="expand_more" className="text-[18px]" />
                        </motion.span>
                      </div>
                    </button>

                    <AnimatePresence initial={false}>
                      {aberto && (
                        <motion.div
                          key={`semestre-body-${item.semestre.id}`}
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
                          className="overflow-hidden border-t border-outline-light dark:border-outline-dark/70"
                        >
                          <div className="divide-y divide-outline-light dark:divide-outline-dark/70">
                            {item.materias.length === 0 ? (
                              <p className="px-gutter-lg py-gutter-md font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                                Nenhuma matéria registrada neste semestre.
                              </p>
                            ) : (
                              item.materias.map((materia) => (
                                <button
                                  key={materia.id}
                                  type="button"
                                  onClick={() => abrirEdicao(materia)}
                                  className="w-full px-gutter-lg py-3.5 flex items-center justify-between gap-gutter-md text-left hover:bg-offwhite/60 dark:hover:bg-charcoal-elevated/60 transition-colors duration-state-change ease-state-change"
                                >
                                  <span className="font-body text-body-md text-on-offwhite dark:text-on-charcoal truncate min-w-0">
                                    {materia.nome}
                                  </span>

                                  <div className="flex items-center gap-gutter-md shrink-0">
                                    <span className="hidden sm:inline font-metric tabular-nums text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                                      {formatarHoras(materia.cargaHoraria)}
                                    </span>
                                    <span
                                      className={`font-metric tabular-nums text-metric-sm ${corNotaHistorico(
                                        materia,
                                      )}`}
                                    >
                                      {materia.notaFinal !== undefined && materia.notaFinal !== null
                                        ? formatarNotaPtBr(materia.notaFinal, 1)
                                        : '—'}
                                    </span>
                                    <span
                                      className={`hidden sm:inline-flex rounded-full px-2.5 py-0.5 font-label text-label-sm ${classesBadgeSituacao(
                                        materia.situacao,
                                      )}`}
                                    >
                                      {materia.situacao}
                                    </span>
                                  </div>
                                </button>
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

          <button
            type="button"
            onClick={abrirRapido}
            className="self-start inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted hover:text-on-offwhite dark:hover:text-on-canvas hover:bg-offwhite dark:hover:bg-charcoal transition-colors duration-state-change ease-state-change"
          >
            <MaterialIcon name="add" className="text-[16px]" />
            <span>lançar histórico</span>
          </button>
        </section>

        {/* Right 4 cols: Integralização Breakdown (Desktop only — Mobile uses Concluídas card) */}
        <section
          aria-label="Integralização"
          className="hidden lg:flex lg:col-span-4 rounded-2xl bg-white border border-outline-light dark:border-transparent dark:bg-charcoal text-on-offwhite dark:text-on-charcoal p-gutter-lg flex-col gap-gutter-md"
        >
          <div className="flex items-center justify-between gap-gutter-sm">
            <h2 className="font-title text-title-md text-on-offwhite dark:text-on-charcoal">
              integralização
            </h2>
            <span className="font-label text-label-sm font-metric tabular-nums bg-blue-tint text-navy px-2.5 py-0.5 rounded-full">
              {resumo.progressoCurso.percentualConcluido}%
            </span>
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-metric tabular-nums text-metric-lg text-on-offwhite dark:text-on-charcoal">
                {formatarHoras(resumo.progressoCurso.horasConcluidas)}
              </span>
              <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                de {formatarHoras(resumo.progressoCurso.cargaHorariaTotal)}
              </span>
            </div>
            <div className="w-full h-2 rounded-full bg-bar-inactive dark:bg-canvas overflow-hidden">
              <motion.div
                className="h-full rounded-full bg-navy dark:bg-blue-light"
                initial={{ width: 0 }}
                animate={{ width: `${percentualBarra}%` }}
                transition={{ duration: 0.4, ease: [0.2, 0, 0, 1] }}
              />
            </div>
          </div>

          <div className="flex flex-col divide-y divide-outline-light dark:divide-outline-dark pt-1">
            {resumo.integralizacao.modo === 'detalhada' ? (
              <>
                {resumo.integralizacao.obrigatorias && (
                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                      obrigatórias
                    </span>
                    <span className="font-metric tabular-nums text-metric-sm text-on-offwhite dark:text-on-charcoal">
                      {formatarHoras(resumo.integralizacao.obrigatorias.concluidas)} /{' '}
                      {formatarHoras(resumo.integralizacao.obrigatorias.meta)}
                    </span>
                  </div>
                )}
                {resumo.integralizacao.optativas && (
                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                      optativas
                    </span>
                    <span className="font-metric tabular-nums text-metric-sm text-on-offwhite dark:text-on-charcoal">
                      {formatarHoras(resumo.integralizacao.optativas.concluidas)} /{' '}
                      {formatarHoras(resumo.integralizacao.optativas.meta)}
                    </span>
                  </div>
                )}
                {resumo.integralizacao.complementares && (
                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                      complementares
                    </span>
                    <span className="font-metric tabular-nums text-metric-sm text-on-offwhite dark:text-on-charcoal">
                      {formatarHoras(resumo.integralizacao.complementares.concluidas)} /{' '}
                      {formatarHoras(resumo.integralizacao.complementares.meta)}
                    </span>
                  </div>
                )}
              </>
            ) : (
              <>
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                    matérias
                  </span>
                  <span className="font-metric tabular-nums text-metric-sm text-on-offwhite dark:text-on-charcoal">
                    {formatarHoras(resumo.integralizacao.horasMaterias)}
                  </span>
                </div>
                {resumo.integralizacao.complementares && (
                  <div className="py-2.5 flex items-center justify-between gap-2">
                    <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                      complementares
                    </span>
                    <span className="font-metric tabular-nums text-metric-sm text-on-offwhite dark:text-on-charcoal">
                      {formatarHoras(resumo.integralizacao.complementares.concluidas)} /{' '}
                      {formatarHoras(resumo.integralizacao.complementares.meta)}
                    </span>
                  </div>
                )}
                <div className="py-2.5 flex items-center justify-between gap-2">
                  <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                    horas faltantes
                  </span>
                  <span className="font-metric tabular-nums text-metric-sm text-on-offwhite dark:text-on-charcoal">
                    {formatarHoras(resumo.integralizacao.horasFaltantes)}
                  </span>
                </div>
              </>
            )}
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
        onExcluir={
          editandoMateria
            ? () => {
                const id = editandoMateria.id;
                setEditandoMateria(null);
                void excluirMateria(id);
              }
            : undefined
        }
      />

      <EditarSemestreAtivoModal
        aberto={editSemestreAberto}
        nome={editSemestreNome}
        dataInicio={editSemestreInicio}
        dataFim={editSemestreFim}
        erro={editSemestreErro}
        salvando={salvandoSemestre}
        onFechar={() => setEditSemestreAberto(false)}
        onChangeNome={setEditSemestreNome}
        onChangeDataInicio={setEditSemestreInicio}
        onChangeDataFim={setEditSemestreFim}
        onSubmit={handleSalvarSemestreAtivo}
      />
    </div>
  );
}
