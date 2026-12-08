'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { useSemestra } from '@/context/SemestraProvider';
import {
  FecharSemestreMateriaInput,
  REGRAS_APROVACAO_PADRAO,
  SITUACOES_HISTORICO,
  SituacaoHistorico,
} from '@/domain/types';
import {
  calcularImpactoFechamentoSemestre,
  prepararItensFechamentoSemestre,
  situacaoAceitaNotaFinal,
  sugerirProximoSemestre,
} from '@/domain/historico';
import { formatarHoras, formatarNotaPtBr } from '@/domain/formatters';
import { obterItensPlanejadosMatriz } from '@/domain/matriz';
import { MaterialIcon } from './MaterialIcon';
import { MatriculaPlanejadasBanner } from './MatriculaPlanejadasBanner';

type PassoWizard = 1 | 2 | 3;

interface ItemFormularioFechamento {
  materiaId: string;
  situacao: SituacaoHistorico;
  notaTexto: string;
}

const STEP_TRANSITION = {
  duration: 0.18,
  ease: [0.2, 0, 0, 1] as const,
};

const INPUT_CLASS =
  'rounded-xl border border-light-outline-variant dark:border-nocturne-border bg-light-surface dark:bg-nocturne-surface-elevated px-3 py-2.5 font-metric tabular-nums text-body-md text-light-on-surface dark:text-nocturne-ink focus:border-navy dark:focus:border-midnight-accent focus:outline-none transition-colors duration-state-change';

const LABEL_CLASS = 'font-label text-label-sm text-navy dark:text-midnight-accent';

function parseNotaOpcional(raw: string): number | null {
  const normalized = raw.trim().replace(',', '.');
  if (!normalized) return null;
  const valor = Number(normalized);
  if (!Number.isFinite(valor)) return null;
  return Math.min(10, Math.max(0, valor));
}

function formatarVariacao(variacao: number): string {
  const sinal = variacao >= 0 ? '+' : '-';
  return `${sinal}${formatarNotaPtBr(Math.abs(variacao), 2)}`;
}

const SUBTITULOS_PASSO: Record<PassoWizard, string> = {
  1: 'Passo 1 de 3 · Notas finais',
  2: 'Passo 2 de 3 · Impacto no CR',
  3: 'Passo 3 de 3 · Próximo semestre',
};

export function FecharSemestreWizard() {
  const { state, semestreAtivo, fecharSemestre } = useSemestra();
  const router = useRouter();

  const regras = state.curso?.regrasAprovacao ?? REGRAS_APROVACAO_PADRAO;

  const materiasAtivas = useMemo(
    () =>
      semestreAtivo
        ? state.materias.filter((m) => m.semestreId === semestreAtivo.id)
        : [],
    [state.materias, semestreAtivo],
  );

  const [passo, setPasso] = useState<PassoWizard>(1);
  const [edicoesPorMateria, setEdicoesPorMateria] = useState<
    Record<string, { situacao?: SituacaoHistorico; notaTexto?: string }>
  >({});

  const [proximoNomeEditado, setProximoNomeEditado] = useState<string | null>(null);
  const [proximoInicioEditado, setProximoInicioEditado] = useState<string | null>(null);
  const [proximoFimEditado, setProximoFimEditado] = useState<string | null>(null);
  const [matricularPlanejadas, setMatricularPlanejadas] = useState(true);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const itensPlanejados = useMemo(
    () => obterItensPlanejadosMatriz(state.matrizCurricular, state.materias),
    [state.matrizCurricular, state.materias],
  );

  const itensIniciais = useMemo<ItemFormularioFechamento[]>(() => {
    const preparados = prepararItensFechamentoSemestre(materiasAtivas, regras);
    return preparados.map((p) => ({
      materiaId: p.materiaId,
      situacao: p.situacao,
      notaTexto: p.notaFinal !== null ? String(p.notaFinal) : '',
    }));
  }, [materiasAtivas, regras]);

  const itens = useMemo<ItemFormularioFechamento[]>(
    () =>
      itensIniciais.map((base) => {
        const edicao = edicoesPorMateria[base.materiaId];
        if (!edicao) return base;
        return {
          materiaId: base.materiaId,
          situacao: edicao.situacao ?? base.situacao,
          notaTexto: edicao.notaTexto !== undefined ? edicao.notaTexto : base.notaTexto,
        };
      }),
    [itensIniciais, edicoesPorMateria],
  );

  const sugestaoProximo = useMemo(() => sugerirProximoSemestre(semestreAtivo), [semestreAtivo]);
  const proximoNome = proximoNomeEditado ?? sugestaoProximo.nome;
  const proximoInicio = proximoInicioEditado ?? sugestaoProximo.dataInicio;
  const proximoFim = proximoFimEditado ?? sugestaoProximo.dataFim;

  const confirmacoes: FecharSemestreMateriaInput[] = useMemo(
    () =>
      itens.map((item) => ({
        materiaId: item.materiaId,
        situacao: item.situacao,
        notaFinal: situacaoAceitaNotaFinal(item.situacao)
          ? parseNotaOpcional(item.notaTexto)
          : null,
      })),
    [itens],
  );

  const impacto = useMemo(() => {
    if (!semestreAtivo) return null;
    return calcularImpactoFechamentoSemestre(
      state.curso,
      state.materias,
      semestreAtivo.id,
      confirmacoes,
      regras,
      state.atividadesComplementares,
    );
  }, [
    state.curso,
    state.materias,
    state.atividadesComplementares,
    semestreAtivo,
    confirmacoes,
    regras,
  ]);

  const materiasPorId = useMemo(
    () => new Map(materiasAtivas.map((m) => [m.id, m])),
    [materiasAtivas],
  );

  function atualizarSituacao(materiaId: string, novaSituacao: SituacaoHistorico) {
    setEdicoesPorMateria((prev) => ({
      ...prev,
      [materiaId]: {
        ...prev[materiaId],
        situacao: novaSituacao,
        ...(!situacaoAceitaNotaFinal(novaSituacao) ? { notaTexto: '' } : {}),
      },
    }));
  }

  function atualizarNota(materiaId: string, notaTexto: string) {
    setEdicoesPorMateria((prev) => ({
      ...prev,
      [materiaId]: {
        ...prev[materiaId],
        notaTexto,
      },
    }));
  }

  async function handleConfirmarFechamento(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!semestreAtivo) return;
    setErro(null);

    if (!proximoNome.trim() || !proximoInicio || !proximoFim) {
      setErro('Informe o nome e as datas de início e término do próximo semestre.');
      return;
    }

    setSalvando(true);
    try {
      await fecharSemestre({
        semestreId: semestreAtivo.id,
        materias: confirmacoes,
        proximoSemestre: {
          nome: proximoNome.trim(),
          dataInicio: proximoInicio,
          dataFim: proximoFim,
        },
        ...(matricularPlanejadas && itensPlanejados.length > 0
          ? { itensMatrizPlanejadosIds: itensPlanejados.map((r) => r.item.id) }
          : {}),
      });
      router.push('/historico');
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Erro ao fechar semestre.');
      setSalvando(false);
    }
  }

  if (!semestreAtivo) {
    return (
      <div className="max-w-2xl mx-auto w-full flex flex-col gap-gutter-lg">
        <header className="flex items-center justify-between gap-gutter-md border-b border-light-outline-variant/60 dark:border-nocturne-border pb-gutter-md">
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-light-on-surface dark:text-nocturne-ink">
            Fechar Semestre
          </h1>
          <Link
            href="/historico"
            aria-label="Voltar para Histórico"
            className="w-9 h-9 rounded-full bg-bento-surface dark:bg-nocturne-surface-elevated flex items-center justify-center text-light-on-surface dark:text-nocturne-ink"
          >
            <MaterialIcon name="close" className="text-[18px]" />
          </Link>
        </header>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-nocturne-muted">
          Não há um semestre ativo para fechar no momento.
        </p>
      </div>
    );
  }

  const subtituloHeader = ['semestra', semestreAtivo.nome, state.curso?.faculdade]
    .filter(Boolean)
    .join(' · ');

  const percentualBarraCurso = impacto ? Math.min(100, Math.max(0, impacto.percentualDepois)) : 0;

  return (
    <div className="max-w-2xl mx-auto w-full flex flex-col gap-gutter-lg">
      {/* Contextual Wizard Header (Stitch v1.1) */}
      <header className="flex items-center justify-between gap-gutter-md border-b border-light-outline-variant/60 dark:border-nocturne-border pb-gutter-md">
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted truncate">
            {subtituloHeader}
          </span>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-light-on-surface dark:text-nocturne-ink tracking-tight">
            Fechar Semestre
          </h1>
          <span className="font-label text-label-sm text-navy dark:text-midnight-accent">
            {SUBTITULOS_PASSO[passo]}
          </span>
        </div>

        <Link
          href="/historico"
          aria-label="Voltar para Histórico"
          className="w-9 h-9 shrink-0 rounded-full bg-bento-surface dark:bg-nocturne-surface-elevated text-light-on-surface dark:text-nocturne-ink hover:bg-midnight-ice dark:hover:bg-midnight-elevated flex items-center justify-center transition-colors duration-state-change"
        >
          <MaterialIcon name="close" className="text-[18px]" />
        </Link>
      </header>

      {/* 3-segment Horizontal Step Progress Bar */}
      <div
        aria-label={`Progresso do assistente: passo ${passo} de 3`}
        className="grid grid-cols-3 gap-gutter-sm"
      >
        {[1, 2, 3].map((stepNum) => (
          <div
            key={stepNum}
            className="h-1.5 rounded-full bg-bento-surface-alt dark:bg-nocturne-surface-elevated overflow-hidden"
          >
            <motion.div
              initial={false}
              animate={{ width: stepNum <= passo ? '100%' : '0%' }}
              transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
              className="h-full rounded-full bg-navy dark:bg-midnight-ice"
            />
          </div>
        ))}
      </div>

      {/* Step Content with subtle motion entrance */}
      {/* Passo 1: Confirmar notas e Situação da Matéria */}
      {passo === 1 && (
        <motion.section
          key="passo-1"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={STEP_TRANSITION}
          className="flex flex-col gap-gutter-lg"
        >
            {/* Clean Open Metrics Strip (Stitch v1.1 live preview) */}
            {impacto && (
              <div className="grid grid-cols-2 border-y border-light-outline-variant/60 dark:border-nocturne-border py-gutter-md">
                <div className="flex flex-col pr-gutter-md border-r border-light-outline-variant/60 dark:border-nocturne-border">
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted">
                    novo cr estimado
                  </span>
                  <div className="flex items-baseline gap-2 pt-1">
                    <span className="font-metric text-[28px] leading-[32px] font-medium tabular-nums text-light-on-surface dark:text-nocturne-ink">
                      {impacto.crDepois !== null ? formatarNotaPtBr(impacto.crDepois, 2) : '—'}
                    </span>
                    {impacto.variacaoCr !== null && (
                      <span className="font-body text-body-sm font-metric tabular-nums text-navy dark:text-midnight-accent">
                        {formatarVariacao(impacto.variacaoCr)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col pl-gutter-lg">
                  <span className="font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted">
                    carga integralizada
                  </span>
                  <div className="flex items-baseline gap-2 pt-1">
                    <span className="font-metric text-[28px] leading-[32px] font-medium tabular-nums text-light-on-surface dark:text-nocturne-ink">
                      {formatarHoras(impacto.horasDepois)}
                    </span>
                    <span className="font-body text-body-sm font-metric tabular-nums text-navy dark:text-midnight-accent">
                      {impacto.percentualDepois}%
                    </span>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-0.5">
              <div className="flex items-baseline justify-between gap-gutter-sm">
                <h2 className="font-title text-title-lg text-light-on-surface dark:text-nocturne-ink">
                  Confirme as notas de {semestreAtivo.nome}
                </h2>
                <span className="font-body text-body-sm text-navy dark:text-midnight-accent shrink-0">
                  {itens.length} {itens.length === 1 ? 'matéria' : 'matérias'}
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted">
                Revise ou ajuste a nota final e a situação de cada matéria antes de arquivar o
                semestre.
              </p>
            </div>

            {itens.length === 0 ? (
              <div className="rounded-2xl border border-light-outline-variant/60 dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-surface p-gutter-xl text-center">
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-nocturne-muted">
                  Nenhuma matéria cadastrada em {semestreAtivo.nome}. Você pode avançar para iniciar
                  o próximo semestre.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-light-outline-variant/60 dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-surface divide-y divide-light-outline-variant/50 dark:divide-nocturne-border">
                {itens.map((item) => {
                  const materia = materiasPorId.get(item.materiaId);
                  if (!materia) return null;
                  const aceitaNota = situacaoAceitaNotaFinal(item.situacao);
                  const sitId = `fechar-sit-${materia.id}`;
                  const notaId = `fechar-nota-${materia.id}`;

                  return (
                    <div
                      key={materia.id}
                      data-testid={`fechar-materia-${materia.id}`}
                      className="p-gutter-lg flex flex-col sm:flex-row sm:items-center justify-between gap-gutter-md"
                    >
                      <div className="flex items-center gap-gutter-md min-w-0 flex-1">
                        <span className="w-9 h-9 shrink-0 rounded-full bg-navy-tint dark:bg-midnight-surface text-navy dark:text-midnight-accent flex items-center justify-center">
                          <MaterialIcon name={materia.icone} className="text-[18px]" />
                        </span>
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <span className="font-title text-title-md text-light-on-surface dark:text-nocturne-ink truncate">
                            {materia.nome}
                          </span>
                          <span className="font-metric tabular-nums text-body-sm text-light-on-surface-variant dark:text-nocturne-muted">
                            {formatarHoras(materia.cargaHoraria)}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-end gap-gutter-sm shrink-0">
                        <div className="flex flex-col gap-1">
                          <label htmlFor={sitId} className={LABEL_CLASS}>
                            Situação
                          </label>
                          <select
                            id={sitId}
                            value={item.situacao}
                            onChange={(e) =>
                              atualizarSituacao(materia.id, e.target.value as SituacaoHistorico)
                            }
                            className="rounded-xl border border-light-outline-variant dark:border-nocturne-border bg-light-surface dark:bg-nocturne-surface-elevated px-3 py-2 font-body text-body-sm text-light-on-surface dark:text-nocturne-ink focus:border-navy dark:focus:border-midnight-accent focus:outline-none"
                          >
                            {SITUACOES_HISTORICO.map((sit) => (
                              <option key={sit} value={sit}>
                                {sit}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex flex-col gap-1 w-20">
                          <label htmlFor={notaId} className={LABEL_CLASS}>
                            Nota final
                          </label>
                          <input
                            id={notaId}
                            type="number"
                            step="0.1"
                            min={0}
                            max={10}
                            disabled={!aceitaNota}
                            placeholder={aceitaNota ? '0,0' : '—'}
                            value={item.notaTexto}
                            onChange={(e) => atualizarNota(materia.id, e.target.value)}
                            className="w-full rounded-xl border border-light-outline-variant dark:border-nocturne-border bg-light-surface dark:bg-nocturne-surface-elevated px-3 py-2 font-metric tabular-nums text-body-md text-right text-light-on-surface dark:text-nocturne-ink disabled:opacity-50 focus:border-navy dark:focus:border-midnight-accent focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <button
              type="button"
              onClick={() => setPasso(2)}
              className="w-full rounded-full bg-navy text-on-navy dark:bg-bento-surface dark:text-bento-ink px-6 py-3.5 font-label text-label-lg hover:opacity-90 transition-opacity duration-state-change"
            >
              Ver impacto no CR
            </button>
          </motion.section>
        )}

      {/* Passo 2: Impacto no CR e Conclusão do Curso */}
      {passo === 2 && impacto && (
        <motion.section
          key="passo-2"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={STEP_TRANSITION}
          className="flex flex-col gap-gutter-lg"
        >
            <div className="flex flex-col gap-0.5">
              <h2 className="font-title text-title-lg text-light-on-surface dark:text-nocturne-ink">
                Impacto no seu histórico
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted">
                Pré-visualização do seu CR geral acumulado e do progresso do curso após arquivar{' '}
                {semestreAtivo.nome}.
              </p>
            </div>

            <section
              aria-label="Impacto no seu histórico"
              className="rounded-2xl bg-navy text-on-navy p-gutter-xl flex flex-col gap-gutter-lg"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-lg">
                <div className="flex flex-col gap-1">
                  <span className="font-body text-body-sm text-midnight-accent">Novo CR Geral</span>
                  <div className="flex items-baseline gap-gutter-sm flex-wrap">
                    <span className="font-metric tabular-nums text-[36px] leading-[40px] font-medium">
                      {impacto.crDepois !== null ? formatarNotaPtBr(impacto.crDepois, 2) : '—'}
                    </span>
                    {impacto.variacaoCr !== null && (
                      <span
                        className={`rounded-full px-3 py-0.5 font-metric tabular-nums text-label-sm ${
                          impacto.variacaoCr >= 0
                            ? 'bg-midnight-ice text-navy'
                            : 'bg-midnight-elevated text-midnight-ice'
                        }`}
                      >
                        {formatarVariacao(impacto.variacaoCr)}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex flex-col gap-1 sm:border-l sm:border-midnight-elevated sm:pl-gutter-lg">
                  <span className="font-body text-body-sm text-midnight-accent">Conclusão do Curso</span>
                  <div className="flex items-baseline gap-gutter-sm">
                    <span className="font-metric tabular-nums text-[36px] leading-[40px] font-medium">
                      {impacto.percentualDepois}%
                    </span>
                    <span className="font-metric tabular-nums text-body-sm text-midnight-accent">
                      (antes: {impacto.percentualAntes}%)
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-2 pt-gutter-md border-t border-midnight-elevated">
                <div
                  role="progressbar"
                  aria-label="Progresso estimado do curso"
                  aria-valuenow={impacto.percentualDepois}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="w-full h-2 rounded-full bg-midnight-surface overflow-hidden"
                >
                  <motion.div
                    initial={false}
                    animate={{ width: `${percentualBarraCurso}%` }}
                    transition={{ duration: 0.3, ease: [0.2, 0, 0, 1] }}
                    className="h-full rounded-full bg-midnight-ice"
                  />
                </div>
                <div className="font-metric tabular-nums text-body-sm text-midnight-ice">
                  {formatarHoras(impacto.horasDepois)} / {formatarHoras(impacto.cargaHorariaTotal)}{' '}
                  concluídas (+{formatarHoras(impacto.horasGanhas)} neste semestre)
                </div>
              </div>
            </section>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                onClick={() => setPasso(1)}
                className="rounded-full border border-light-outline-variant dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-surface-elevated px-5 py-3 font-label text-label-lg text-light-on-surface dark:text-nocturne-ink"
              >
                Voltar
              </button>
              <button
                type="button"
                onClick={() => setPasso(3)}
                className="rounded-full bg-navy text-on-navy dark:bg-bento-surface dark:text-bento-ink px-5 py-3 font-label text-label-lg hover:opacity-90 transition-opacity duration-state-change"
              >
                Próximo semestre
              </button>
            </div>
          </motion.section>
        )}

      {/* Passo 3: Configurar e iniciar próximo semestre */}
      {passo === 3 && (
        <motion.form
          key="passo-3"
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={STEP_TRANSITION}
          onSubmit={handleConfirmarFechamento}
          className="flex flex-col gap-gutter-lg"
        >
            <div className="flex flex-col gap-0.5">
              <h2 className="font-title text-title-lg text-light-on-surface dark:text-nocturne-ink">
                Iniciar próximo semestre
              </h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted">
                Ao confirmar, {semestreAtivo.nome} será arquivado no histórico e o novo semestre
                será ativado automaticamente.
              </p>
            </div>

            <div className="rounded-2xl border border-light-outline-variant/60 dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-surface p-gutter-xl flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="wizard-proximo-nome" className={LABEL_CLASS}>
                  Nome do novo semestre
                </label>
                <input
                  id="wizard-proximo-nome"
                  type="text"
                  required
                  placeholder="Ex.: 2027.1"
                  value={proximoNome}
                  onChange={(e) => setProximoNomeEditado(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>

              <div className="grid grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-1.5">
                  <label htmlFor="wizard-proximo-inicio" className={LABEL_CLASS}>
                    Início
                  </label>
                  <input
                    id="wizard-proximo-inicio"
                    type="date"
                    required
                    value={proximoInicio}
                    onChange={(e) => setProximoInicioEditado(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>

                <div className="flex flex-col gap-1.5">
                  <label htmlFor="wizard-proximo-fim" className={LABEL_CLASS}>
                    Término
                  </label>
                  <input
                    id="wizard-proximo-fim"
                    type="date"
                    required
                    value={proximoFim}
                    onChange={(e) => setProximoFimEditado(e.target.value)}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <MatriculaPlanejadasBanner
                itensPlanejados={itensPlanejados}
                matricular={matricularPlanejadas}
                onToggle={setMatricularPlanejadas}
                inputId="wizard-matricular-planejadas"
              />

              {erro && (
                <p className="font-body text-body-sm text-light-error dark:text-dark-error">
                  {erro}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                onClick={() => setPasso(2)}
                className="rounded-full border border-light-outline-variant dark:border-nocturne-border bg-light-surface-container-lowest dark:bg-nocturne-surface-elevated px-5 py-3 font-label text-label-lg text-light-on-surface dark:text-nocturne-ink"
              >
                Voltar
              </button>
              <button
                type="submit"
                disabled={salvando}
                className="rounded-full bg-navy text-on-navy dark:bg-bento-surface dark:text-bento-ink px-5 py-3 font-label text-label-lg hover:opacity-90 transition-opacity duration-state-change disabled:opacity-60"
              >
                {salvando ? 'Arquivando...' : 'Arquivar e iniciar'}
              </button>
            </div>
        </motion.form>
      )}
    </div>
  );
}
