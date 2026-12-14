'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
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

interface ItemFormularioFechamento {
  materiaId: string;
  situacao: SituacaoHistorico;
  notaTexto: string;
}

const INPUT_SURFACE_CLASS =
  'w-full rounded-xl border border-outline-light dark:border-outline-dark bg-canvas-light dark:bg-charcoal-elevated px-3 py-2 font-metric tabular-nums text-body-md text-on-offwhite dark:text-on-charcoal focus:border-navy dark:focus:border-blue-light focus:outline-none transition-colors duration-state-change ease-state-change dark:[color-scheme:dark]';

const LABEL_SURFACE_CLASS =
  'font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted';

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

function isSituacaoReprovada(situacao: SituacaoHistorico): boolean {
  return situacao === 'Reprovado por nota' || situacao === 'Reprovado por falta';
}

function classesBadgeFechamento(situacao: SituacaoHistorico): string {
  if (isSituacaoReprovada(situacao)) {
    return 'bg-danger-light/10 text-danger-light dark:bg-danger/15 dark:text-danger';
  }
  if (situacao === 'Trancado') {
    return 'bg-offwhite text-offwhite-muted dark:bg-charcoal-elevated dark:text-on-canvas-muted';
  }
  return 'bg-blue-ice text-navy dark:bg-blue-deep dark:text-blue-tint';
}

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

  const [materiaExpandidaId, setMateriaExpandidaId] = useState<string | null>(null);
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

  function toggleMateriaExpandida(materiaId: string) {
    setMateriaExpandidaId((atual) => (atual === materiaId ? null : materiaId));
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
      <div className="max-w-2xl mx-auto w-full flex flex-col gap-gutter-lg px-gutter-xs lg:px-0">
        <header className="flex items-center justify-between gap-gutter-md">
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-on-offwhite dark:text-on-canvas tracking-tight">
            fechar semestre
          </h1>
          <Link
            href="/historico"
            aria-label="Voltar para Histórico"
            className="inline-flex items-center justify-center w-9 h-9 shrink-0 rounded-full bg-offwhite text-on-offwhite border border-outline-light dark:border-transparent dark:bg-charcoal-elevated dark:text-on-charcoal-elevated hover:bg-bar-inactive dark:hover:bg-blue-mid transition-colors duration-state-change ease-state-change"
          >
            <MaterialIcon name="close" className="text-[18px]" />
          </Link>
        </header>
        <p className="font-body text-body-md text-offwhite-muted dark:text-on-canvas-muted">
          Não há um semestre ativo para fechar no momento.
        </p>
      </div>
    );
  }

  const subtituloHeader = ['semestra', semestreAtivo.nome, state.curso?.faculdade]
    .filter(Boolean)
    .join(' · ');

  const nomeProximoExibido = proximoNome.trim() || sugestaoProximo.nome;

  return (
    <form
      onSubmit={handleConfirmarFechamento}
      className="max-w-2xl mx-auto w-full flex flex-col gap-gutter-lg px-gutter-xs lg:px-0"
    >
      {/* Contextual Header (Stitch v1.1 — sem border-b) */}
      <header className="flex items-center justify-between gap-gutter-md">
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted truncate">
            {subtituloHeader}
          </span>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg text-on-offwhite dark:text-on-canvas tracking-tight">
            fechar semestre
          </h1>
        </div>

        <Link
          href="/historico"
          aria-label="Voltar para Histórico"
          className="inline-flex items-center justify-center w-9 h-9 shrink-0 rounded-full bg-offwhite text-on-offwhite border border-outline-light dark:border-transparent dark:bg-charcoal-elevated dark:text-on-charcoal-elevated hover:bg-bar-inactive dark:hover:bg-blue-mid transition-colors duration-state-change ease-state-change"
        >
          <MaterialIcon name="close" className="text-[18px]" />
        </Link>
      </header>

      {/* Clean Open Metrics Strip (Stitch v1.1) */}
      {impacto && (
        <section
          aria-label="Impacto no seu histórico"
          className="grid grid-cols-2 border-y border-outline-light dark:border-outline-dark py-gutter-md"
        >
          <div className="flex flex-col pr-gutter-md border-r border-outline-light dark:border-outline-dark">
            <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
              novo cr estimado
            </span>
            <div className="flex items-baseline gap-2 pt-1 flex-wrap">
              <span className="font-metric text-metric-xl-mobile lg:text-metric-xl tabular-nums text-on-offwhite dark:text-on-canvas">
                {impacto.crDepois !== null ? formatarNotaPtBr(impacto.crDepois, 2) : '—'}
              </span>
              {impacto.variacaoCr !== null && (
                <span
                  className={`font-metric tabular-nums text-body-sm ${
                    impacto.variacaoCr >= 0
                      ? 'text-navy dark:text-blue-light'
                      : 'text-danger-light dark:text-danger'
                  }`}
                >
                  {formatarVariacao(impacto.variacaoCr)}
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-col pl-gutter-lg">
            <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
              carga integralizada
            </span>
            <div className="flex items-baseline gap-2 pt-1 flex-wrap">
              <span className="font-metric text-metric-xl-mobile lg:text-metric-xl tabular-nums text-on-offwhite dark:text-on-canvas">
                {formatarHoras(impacto.horasDepois)}
              </span>
              <span className="font-metric tabular-nums text-body-sm text-navy dark:text-blue-light">
                {impacto.percentualDepois}%
              </span>
            </div>
            {impacto.cargaHorariaTotal > 0 && (
              <span className="font-metric tabular-nums text-body-sm text-offwhite-muted dark:text-on-canvas-muted pt-0.5">
                {formatarHoras(impacto.horasDepois)} / {formatarHoras(impacto.cargaHorariaTotal)}
              </span>
            )}
          </div>
        </section>
      )}

      {/* Conferência Final das Matérias */}
      <section className="flex flex-col gap-gutter-sm">
        <header className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-title text-title-md text-on-offwhite dark:text-on-canvas">
            conferência final
          </h2>
          <span className="font-body text-body-sm text-navy dark:text-blue-light shrink-0">
            {itens.length} {itens.length === 1 ? 'matéria' : 'matérias'}
          </span>
        </header>

        {itens.length === 0 ? (
          <div className="rounded-2xl bg-white border border-outline-light dark:border-transparent dark:bg-charcoal text-on-offwhite dark:text-on-charcoal p-gutter-xl text-center">
            <p className="font-body text-body-md text-offwhite-muted dark:text-on-canvas-muted">
              Nenhuma matéria cadastrada em {semestreAtivo.nome}. Você já pode arquivar e iniciar o
              próximo semestre.
            </p>
          </div>
        ) : (
          <div className="rounded-2xl bg-white border border-outline-light dark:border-transparent dark:bg-charcoal text-on-offwhite dark:text-on-charcoal px-gutter-lg py-1 flex flex-col divide-y divide-outline-light dark:divide-outline-dark">
            {itens.map((item) => {
              const materia = materiasPorId.get(item.materiaId);
              if (!materia) return null;

              const aceitaNota = situacaoAceitaNotaFinal(item.situacao);
              const notaNumerica = aceitaNota ? parseNotaOpcional(item.notaTexto) : null;
              const notaFormatada = notaNumerica !== null ? formatarNotaPtBr(notaNumerica, 1) : '—';
              const reprovada = isSituacaoReprovada(item.situacao);
              const expandida = materiaExpandidaId === materia.id;
              const sitId = `fechar-sit-${materia.id}`;
              const notaId = `fechar-nota-${materia.id}`;

              return (
                <div
                  key={materia.id}
                  data-testid={`fechar-materia-${materia.id}`}
                  className="flex flex-col"
                >
                  <button
                    type="button"
                    aria-expanded={expandida}
                    onClick={() => toggleMateriaExpandida(materia.id)}
                    className="w-full py-3 flex items-center justify-between gap-2 text-left transition-colors duration-state-change ease-state-change"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <MaterialIcon
                        name={materia.icone}
                        className="text-[18px] text-navy dark:text-blue-light shrink-0"
                      />
                      <span className="font-body text-body-md text-on-offwhite dark:text-on-charcoal truncate">
                        {materia.nome}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span
                        className={`font-metric tabular-nums text-metric-sm ${
                          reprovada
                            ? 'text-danger-light dark:text-danger'
                            : 'text-on-offwhite dark:text-on-charcoal'
                        }`}
                      >
                        {notaFormatada}
                      </span>
                      <span
                        className={`font-label text-label-sm px-2.5 py-0.5 rounded-full whitespace-nowrap ${classesBadgeFechamento(
                          item.situacao,
                        )}`}
                      >
                        {item.situacao}
                      </span>
                      <MaterialIcon
                        name="expand_more"
                        className={`text-[16px] text-offwhite-muted dark:text-on-canvas-muted transition-transform duration-state-change ease-state-change ${
                          expandida ? 'rotate-180' : ''
                        }`}
                      />
                    </div>
                  </button>

                  {expandida && (
                    <div className="pb-3 pt-1 flex flex-col sm:flex-row sm:items-end gap-gutter-sm">
                      <div className="flex flex-col gap-1 flex-1 min-w-0">
                        <label htmlFor={sitId} className={LABEL_SURFACE_CLASS}>
                          Situação
                        </label>
                        <select
                          id={sitId}
                          value={item.situacao}
                          onChange={(e) =>
                            atualizarSituacao(materia.id, e.target.value as SituacaoHistorico)
                          }
                          className="w-full rounded-xl border border-outline-light dark:border-outline-dark bg-canvas-light dark:bg-charcoal-elevated px-3 py-2 font-body text-body-sm text-on-offwhite dark:text-on-charcoal focus:border-navy dark:focus:border-blue-light focus:outline-none transition-colors duration-state-change ease-state-change"
                        >
                          {SITUACOES_HISTORICO.map((sit) => (
                            <option key={sit} value={sit}>
                              {sit}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-col gap-1 w-full sm:w-28 shrink-0">
                        <label htmlFor={notaId} className={LABEL_SURFACE_CLASS}>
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
                          className="w-full rounded-xl border border-outline-light dark:border-outline-dark bg-canvas-light dark:bg-charcoal-elevated px-3 py-2 font-metric tabular-nums text-body-md text-right text-navy dark:text-blue-light disabled:opacity-50 focus:border-navy dark:focus:border-blue-light focus:outline-none transition-colors duration-state-change ease-state-change"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Próximo Semestre & Planejadas */}
      <section className="flex flex-col gap-gutter-sm">
        <header className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-title text-title-md text-on-offwhite dark:text-on-canvas">
            próximo semestre
          </h2>
          <span className="font-metric tabular-nums text-body-sm text-navy dark:text-blue-light shrink-0">
            {nomeProximoExibido}
          </span>
        </header>

        <div className="rounded-2xl bg-white border border-outline-light dark:border-transparent dark:bg-charcoal text-on-offwhite dark:text-on-charcoal p-gutter-lg flex flex-col gap-gutter-md">
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-gutter-md">
            <div className="flex flex-col gap-1 col-span-2 sm:col-span-1">
              <label htmlFor="wizard-proximo-nome" className={LABEL_SURFACE_CLASS}>
                Nome do novo semestre
              </label>
              <input
                id="wizard-proximo-nome"
                type="text"
                required
                placeholder="Ex.: 2027.1"
                value={proximoNome}
                onChange={(e) => setProximoNomeEditado(e.target.value)}
                className={INPUT_SURFACE_CLASS}
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="wizard-proximo-inicio" className={LABEL_SURFACE_CLASS}>
                Início
              </label>
              <input
                id="wizard-proximo-inicio"
                type="date"
                required
                value={proximoInicio}
                onChange={(e) => setProximoInicioEditado(e.target.value)}
                className={INPUT_SURFACE_CLASS}
              />
            </div>

            <div className="flex flex-col gap-1">
              <label htmlFor="wizard-proximo-fim" className={LABEL_SURFACE_CLASS}>
                Término
              </label>
              <input
                id="wizard-proximo-fim"
                type="date"
                required
                value={proximoFim}
                onChange={(e) => setProximoFimEditado(e.target.value)}
                className={INPUT_SURFACE_CLASS}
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
            <p className="font-body text-body-sm text-danger-light dark:text-danger">{erro}</p>
          )}
        </div>
      </section>

      {/* Confirm Close Footer */}
      <footer className="flex flex-col gap-gutter-sm pt-gutter-xs">
        <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted text-center">
          O semestre {semestreAtivo.nome} será arquivado no histórico e as médias entrarão no cálculo
          do CR.
        </p>
        <button
          type="submit"
          disabled={salvando}
          className="w-full rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite py-3.5 px-6 font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change disabled:opacity-60"
        >
          {salvando
            ? 'arquivando...'
            : `arquivar ${semestreAtivo.nome} e iniciar ${nomeProximoExibido}`}
        </button>
      </footer>
    </form>
  );
}
