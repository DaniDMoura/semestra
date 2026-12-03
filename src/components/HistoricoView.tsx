'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSemestra } from '@/context/SemestraProvider';
import {
  Materia,
  SITUACOES_HISTORICO,
  SituacaoHistorico,
} from '@/domain/types';
import {
  calcularResumoHistorico,
  PontoEvolucaoCR,
  situacaoAceitaNotaFinal,
} from '@/domain/historico';
import {
  classesBadgeSituacao,
  formatarDataDDMM,
  formatarHoras,
  formatarNotaPtBr,
} from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';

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
    return 'text-light-success dark:text-dark-success';
  }
  return 'text-light-on-surface-variant dark:text-dark-on-surface-variant';
}

interface GraficoEvolucaoCRProps {
  pontos: PontoEvolucaoCR[];
}

function GraficoEvolucaoCR({ pontos }: GraficoEvolucaoCRProps) {
  const width = 520;
  const height = 112;
  const padLeft = 34;
  const padRight = 24;
  const padTop = 18;
  const padBottom = 26;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const valores = pontos.map((p) => p.crAcumulado);
  const minVal = valores.length > 0 ? Math.max(0, Math.floor(Math.min(...valores) - 1)) : 0;
  const maxVal = valores.length > 0 ? Math.min(10, Math.ceil(Math.max(...valores) + 0.5)) : 10;
  const span = Math.max(1, maxVal - minVal);

  const coords = pontos.map((ponto, index) => {
    const x =
      pontos.length === 1
        ? padLeft + innerW / 2
        : padLeft + (index / (pontos.length - 1)) * innerW;
    const y = padTop + (1 - (ponto.crAcumulado - minVal) / span) * innerH;
    return { ...ponto, x, y };
  });

  const polylinePoints = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(' ');
  const midVal = minVal + span / 2;
  const gridTicks = [maxVal, midVal, minVal];

  return (
    <div className="flex flex-col gap-gutter-xs pt-gutter-md border-t border-navy-muted">
      <div className="flex items-center justify-between">
        <span className="font-label text-label-sm uppercase tracking-wider text-on-navy/70">
          Evolução semestre a semestre
        </span>
        {pontos.length > 0 && (
          <span className="font-metric tabular-nums text-body-sm text-on-navy/70">
            {pontos.length} {pontos.length === 1 ? 'semestre' : 'semestres'}
          </span>
        )}
      </div>

      {pontos.length === 0 ? (
        <div
          role="img"
          aria-label="Evolução do CR sem semestres concluídos"
          className="h-24 rounded border border-navy-muted/70 flex items-center justify-center px-gutter-md text-center"
        >
          <p className="font-body text-body-sm text-on-navy/70">
            Lance matérias no histórico ou feche seu semestre para ver a curva de evolução do CR.
          </p>
        </div>
      ) : (
        <svg
          role="img"
          aria-label="Evolução do CR acumulado semestre a semestre"
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-28 overflow-visible"
        >
          {/* Dashed gridlines */}
          {gridTicks.map((tick, idx) => {
            const y = padTop + (1 - (tick - minVal) / span) * innerH;
            return (
              <g key={idx}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#394764"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <text
                  x={padLeft - 6}
                  y={y + 4}
                  textAnchor="end"
                  fill="#9AA6C1"
                  fontSize="10"
                  className="font-metric tabular-nums"
                >
                  {formatarNotaPtBr(tick, 1)}
                </text>
              </g>
            );
          })}

          {/* Evolution line */}
          {coords.length >= 2 && (
            <polyline
              fill="none"
              stroke="#D8E2FF"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              points={polylinePoints}
            />
          )}

          {/* Data points and labels */}
          {coords.map((c, idx) => {
            const isLatest = idx === coords.length - 1;
            return (
              <g key={c.semestreId}>
                <circle
                  cx={c.x}
                  cy={c.y}
                  r={isLatest ? 5 : 3.5}
                  fill={isLatest ? '#79DB8D' : '#D8E2FF'}
                  stroke="#071732"
                  strokeWidth="1.5"
                />
                <text
                  x={c.x}
                  y={c.y - 9}
                  textAnchor="middle"
                  fill={isLatest ? '#79DB8D' : '#D8E2FF'}
                  fontSize="10"
                  fontWeight={isLatest ? '600' : '500'}
                  className="font-metric tabular-nums"
                >
                  {formatarNotaPtBr(c.crAcumulado, 2)}
                </text>
                <text
                  x={c.x}
                  y={height - 6}
                  textAnchor="middle"
                  fill="#B8C6EA"
                  fontSize="10"
                  className="font-metric tabular-nums"
                >
                  {c.semestreNome}
                </text>
              </g>
            );
          })}
        </svg>
      )}
    </div>
  );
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
        cargaHoraria: Number.isFinite(cargaNum) && cargaNum > 0 ? cargaNum : editandoMateria.cargaHoraria,
        situacao: editSituacao,
        notaFinal: notaNum,
      });
      setEditandoMateria(null);
    } finally {
      setSalvandoEdicao(false);
    }
  }

  const nomesSemestresArquivados = resumo.semestresArquivados.map((s) => s.semestre.nome);

  return (
    <div className="flex flex-col gap-section">
      {/* Page Header */}
      <header className="flex items-baseline justify-between gap-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-light-on-surface dark:text-dark-on-surface">
            Histórico &amp; CR
          </h1>
          <span className="font-metric tabular-nums text-metric-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {formatarHoras(resumo.progressoCurso.horasConcluidas)} /{' '}
            {formatarHoras(resumo.progressoCurso.cargaHorariaTotal)} ({resumo.progressoCurso.percentualConcluido}%)
          </span>
        </div>

        <button
          type="button"
          onClick={abrirRapido}
          className="hidden lg:inline-flex items-center gap-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-gutter-md py-gutter-sm font-label text-label-lg text-navy dark:text-dark-primary hover:bg-light-surface-container-low transition-colors duration-state-change"
        >
          <MaterialIcon name="history_edu" className="text-[18px]" />
          <span>Lançar histórico rápido</span>
        </button>
      </header>

      {/* Top 12-col Grid: 8 cols Navy CR Hero + 4 cols Semestre Ativo */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-lg items-start">
        {/* CR Hero Card (Navy) */}
        <section
          aria-label="CR Geral Acumulado"
          className="lg:col-span-8 rounded-md bg-navy text-on-navy p-gutter-xl flex flex-col gap-gutter-lg"
        >
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase tracking-wider text-on-navy/70">
                CR Geral Acumulado
              </span>
              <div className="flex items-baseline gap-gutter-md flex-wrap">
                <span
                  data-testid="cr-geral-valor"
                  className="font-metric tabular-nums text-[40px] leading-[44px] font-semibold"
                >
                  {resumo.crGeral !== null ? formatarNotaPtBr(resumo.crGeral, 2) : '—'}
                </span>
                {resumo.variacaoCrAnterior !== null && resumo.semestreAnteriorNome && (
                  <span
                    className={`inline-flex items-center gap-gutter-xs rounded-full px-gutter-sm py-gutter-xs font-metric tabular-nums text-label-sm ${
                      resumo.variacaoCrAnterior >= 0
                        ? 'bg-dark-success-container text-dark-on-success-container'
                        : 'bg-dark-error-container text-dark-on-error-container'
                    }`}
                  >
                    {formatarVariacaoCr(resumo.variacaoCrAnterior)} vs {resumo.semestreAnteriorNome}
                  </span>
                )}
              </div>
            </div>

            <div className="flex flex-col sm:items-end gap-0.5">
              <span className="font-metric tabular-nums text-metric-sm text-on-navy">
                {resumo.totalMateriasConcluidas}{' '}
                {resumo.totalMateriasConcluidas === 1 ? 'matéria concluída' : 'matérias concluídas'}
              </span>
              <span className="font-metric tabular-nums text-body-sm text-on-navy/70">
                {formatarHoras(resumo.progressoCurso.horasConcluidas)} concluídas ·{' '}
                {resumo.progressoCurso.percentualConcluido}% do curso
              </span>
            </div>
          </div>

          <GraficoEvolucaoCR pontos={resumo.evolucaoCr} />
        </section>

        {/* Semestre Ativo Card */}
        <section
          aria-label="Semestre Ativo"
          className="lg:col-span-4 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col gap-gutter-lg"
        >
          <div className="flex items-start justify-between gap-gutter-sm">
            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Semestre Ativo
              </span>
              <h2 className="font-metric tabular-nums text-metric-lg text-light-on-surface dark:text-dark-on-surface">
                {semestreAtivo ? semestreAtivo.nome : 'Nenhum'}
              </h2>
            </div>
            {semestreAtivo && (
              <span className="rounded-full px-gutter-sm py-gutter-xs font-label text-label-sm bg-light-secondary-container text-light-on-secondary-container dark:bg-dark-secondary-container dark:text-dark-on-secondary-container">
                Em andamento
              </span>
            )}
          </div>

          {semestreAtivo ? (
            <>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {materiasSemestreAtivo.length}{' '}
                {materiasSemestreAtivo.length === 1 ? 'matéria' : 'matérias'} ·{' '}
                {formatarHoras(horasSemestreAtivo)} · Termina em{' '}
                {formatarDataDDMM(semestreAtivo.dataFim)}
              </p>

              <Link
                href="/semestres/fechar"
                className="w-full inline-flex items-center justify-center gap-gutter-xs rounded bg-navy text-on-navy px-gutter-lg py-gutter-md font-label text-label-lg hover:bg-light-primary transition-colors duration-state-change"
              >
                <MaterialIcon name="task_alt" className="text-[20px]" />
                <span>Fechar Semestre / Iniciar Novo</span>
              </Link>
            </>
          ) : (
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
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
          className="w-full flex items-center justify-center gap-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-lg py-gutter-md font-label text-label-lg text-navy dark:text-dark-primary hover:bg-light-surface-container-low transition-colors duration-state-change"
        >
          <MaterialIcon name="history_edu" className="text-[20px]" />
          <span>+ Lançar histórico rápido</span>
        </button>
      </div>

      {/* Semestres Anteriores (Acordeão expansível) */}
      <section aria-label="Semestres Anteriores" className="flex flex-col gap-gutter-md">
        <div className="flex items-baseline justify-between">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Semestres Anteriores
          </h2>
          <span className="font-metric tabular-nums text-metric-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {resumo.semestresArquivados.length}{' '}
            {resumo.semestresArquivados.length === 1 ? 'arquivado' : 'arquivados'}
          </span>
        </div>

        {resumo.semestresArquivados.length === 0 ? (
          <div className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl text-center flex flex-col items-center gap-gutter-sm">
            <MaterialIcon
              name="school"
              className="text-[32px] text-light-on-surface-variant dark:text-dark-on-surface-variant"
            />
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Nenhum semestre arquivado ainda. Use <strong>Lançar histórico rápido</strong> para
              registrar matérias cursadas anteriormente.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-gutter-md">
            {resumo.semestresArquivados.map((item) => {
              const aberto = estaExpandido(item.semestre.id);
              return (
                <article
                  key={item.semestre.id}
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low overflow-hidden"
                >
                  <button
                    type="button"
                    aria-expanded={aberto}
                    onClick={() => alternarAcordeao(item.semestre.id)}
                    className="w-full flex items-center justify-between gap-gutter-md px-gutter-lg py-gutter-md bg-light-surface-container-low dark:bg-dark-surface-container text-left hover:bg-light-surface-container dark:hover:bg-dark-surface-container-high transition-colors duration-state-change"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-baseline gap-gutter-xs sm:gap-gutter-md min-w-0">
                      <span className="font-metric tabular-nums text-title-lg text-navy dark:text-dark-primary">
                        {item.semestre.nome}
                      </span>
                      <span className="font-metric tabular-nums text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {item.totalMaterias} {item.totalMaterias === 1 ? 'matéria' : 'matérias'} ·{' '}
                        {formatarHoras(item.horasConcluidas)} · CR{' '}
                        {item.crSemestre !== null ? formatarNotaPtBr(item.crSemestre, 2) : '—'}
                      </span>
                    </div>
                    <MaterialIcon
                      name={aberto ? 'expand_less' : 'expand_more'}
                      className="text-[22px] text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0"
                    />
                  </button>

                  {aberto && (
                    <div className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
                      {item.materias.length === 0 ? (
                        <p className="px-gutter-lg py-gutter-md font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          Nenhuma matéria registrada neste semestre.
                        </p>
                      ) : (
                        item.materias.map((materia) => (
                          <div
                            key={materia.id}
                            className="px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md"
                          >
                            <div className="flex flex-col gap-gutter-xs min-w-0">
                              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                                {materia.nome}
                              </span>
                              <div className="flex items-center gap-gutter-sm flex-wrap">
                                <span className="font-metric tabular-nums text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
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
                                className="w-8 h-8 rounded-full border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-navy dark:hover:text-dark-primary transition-colors duration-state-change"
                              >
                                <MaterialIcon name="edit" className="text-[16px]" />
                              </button>
                              <button
                                type="button"
                                aria-label={`Excluir ${materia.nome}`}
                                onClick={() => void excluirMateria(materia.id)}
                                className="w-8 h-8 rounded-full border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-error dark:hover:text-dark-error transition-colors duration-state-change"
                              >
                                <MaterialIcon name="delete" className="text-[16px]" />
                              </button>
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal/Bottom Sheet: Lançar histórico rápido */}
      {rapidoAberto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Lançar histórico rápido"
          className="fixed inset-0 z-30 bg-light-primary/40 flex items-end lg:items-center justify-center"
          onClick={() => setRapidoAberto(false)}
        >
          <div
            className="w-full max-w-md rounded-t-xl lg:rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-t lg:border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Lançar histórico rápido
              </h2>
              <button
                type="button"
                aria-label="Fechar modal de histórico rápido"
                onClick={() => setRapidoAberto(false)}
                className="w-9 h-9 rounded-full border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                <MaterialIcon name="close" className="text-[20px]" />
              </button>
            </div>

            <form onSubmit={handleSalvarRapido} className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="rapido-nome"
                  className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Nome da matéria
                </label>
                <input
                  id="rapido-nome"
                  type="text"
                  required
                  placeholder="Ex.: Cálculo I"
                  value={rapidoNome}
                  onChange={(e) => setRapidoNome(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md"
                />
              </div>

              <div className="grid grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="rapido-semestre"
                    className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    Semestre
                  </label>
                  <input
                    id="rapido-semestre"
                    type="text"
                    required
                    list="semestres-arquivados-datalist"
                    placeholder="Ex.: 2025.2"
                    value={rapidoSemestre}
                    onChange={(e) => setRapidoSemestre(e.target.value)}
                    className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md"
                  />
                  <datalist id="semestres-arquivados-datalist">
                    {nomesSemestresArquivados.map((nome) => (
                      <option key={nome} value={nome} />
                    ))}
                  </datalist>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="rapido-carga"
                    className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    Carga horária (h)
                  </label>
                  <input
                    id="rapido-carga"
                    type="number"
                    min={1}
                    required
                    value={rapidoCarga}
                    onChange={(e) => setRapidoCarga(e.target.value)}
                    className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="rapido-situacao"
                    className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    Situação da Matéria
                  </label>
                  <select
                    id="rapido-situacao"
                    value={rapidoSituacao}
                    onChange={(e) => {
                      const nova = e.target.value as SituacaoHistorico;
                      setRapidoSituacao(nova);
                      if (!situacaoAceitaNotaFinal(nova)) {
                        setRapidoNota('');
                      }
                    }}
                    className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md"
                  >
                    {SITUACOES_HISTORICO.map((sit) => (
                      <option key={sit} value={sit}>
                        {sit}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="rapido-nota"
                    className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    Nota final
                  </label>
                  <input
                    id="rapido-nota"
                    type="number"
                    step="0.1"
                    min={0}
                    max={10}
                    disabled={!situacaoAceitaNotaFinal(rapidoSituacao)}
                    placeholder={situacaoAceitaNotaFinal(rapidoSituacao) ? '0,0 – 10,0' : 'Sem nota'}
                    value={rapidoNota}
                    onChange={(e) => setRapidoNota(e.target.value)}
                    className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md disabled:opacity-50"
                  />
                </div>
              </div>

              {rapidoErro && (
                <p className="font-body text-body-sm text-light-error dark:text-dark-error">
                  {rapidoErro}
                </p>
              )}

              <button
                type="submit"
                disabled={salvandoRapido}
                className="w-full rounded bg-navy text-on-navy px-gutter-lg py-gutter-md font-label text-label-lg hover:bg-light-primary transition-colors duration-state-change disabled:opacity-60"
              >
                {salvandoRapido ? 'Salvando...' : 'Salvar no histórico'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Editar registro do histórico */}
      {editandoMateria && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Editar registro do histórico"
          className="fixed inset-0 z-30 bg-light-primary/40 flex items-end lg:items-center justify-center"
          onClick={() => setEditandoMateria(null)}
        >
          <div
            className="w-full max-w-md rounded-t-xl lg:rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-t lg:border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Editar registro do histórico
              </h2>
              <button
                type="button"
                aria-label="Fechar edição"
                onClick={() => setEditandoMateria(null)}
                className="w-9 h-9 rounded-full border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                <MaterialIcon name="close" className="text-[20px]" />
              </button>
            </div>

            <form onSubmit={handleSalvarEdicao} className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="edit-hist-nome"
                  className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Nome da matéria
                </label>
                <input
                  id="edit-hist-nome"
                  type="text"
                  required
                  value={editNome}
                  onChange={(e) => setEditNome(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md"
                />
              </div>

              <div className="grid grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="edit-hist-carga"
                    className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    Carga horária (h)
                  </label>
                  <input
                    id="edit-hist-carga"
                    type="number"
                    min={1}
                    required
                    value={editCarga}
                    onChange={(e) => setEditCarga(e.target.value)}
                    className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md"
                  />
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="edit-hist-nota"
                    className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    Nota final
                  </label>
                  <input
                    id="edit-hist-nota"
                    type="number"
                    step="0.1"
                    min={0}
                    max={10}
                    disabled={!situacaoAceitaNotaFinal(editSituacao)}
                    value={editNota}
                    onChange={(e) => setEditNota(e.target.value)}
                    className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="edit-hist-situacao"
                  className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Situação da Matéria
                </label>
                <select
                  id="edit-hist-situacao"
                  value={editSituacao}
                  onChange={(e) => {
                    const nova = e.target.value as SituacaoHistorico;
                    setEditSituacao(nova);
                    if (!situacaoAceitaNotaFinal(nova)) {
                      setEditNota('');
                    }
                  }}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md"
                >
                  {SITUACOES_HISTORICO.map((sit) => (
                    <option key={sit} value={sit}>
                      {sit}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-xs">
                <button
                  type="button"
                  onClick={() => setEditandoMateria(null)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-md font-label text-label-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvandoEdicao}
                  className="rounded bg-navy text-on-navy px-gutter-md py-gutter-md font-label text-label-lg hover:bg-light-primary transition-colors duration-state-change disabled:opacity-60"
                >
                  Salvar alterações
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
