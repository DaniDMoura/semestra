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

type PassoWizard = 1 | 2 | 3;

interface ItemFormularioFechamento {
  materiaId: string;
  situacao: SituacaoHistorico;
  notaTexto: string;
}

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
    );
  }, [state.curso, state.materias, semestreAtivo, confirmacoes, regras]);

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
      <div className="flex flex-col gap-gutter-lg">
        <header className="flex items-center gap-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
          <Link
            href="/historico"
            aria-label="Voltar para Histórico"
            className="w-10 h-10 rounded-full border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-on-surface dark:text-dark-on-surface"
          >
            <MaterialIcon name="arrow_back" className="text-[20px]" />
          </Link>
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg">
            Fechar Semestre
          </h1>
        </header>
        <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Não há um semestre ativo para fechar no momento.
        </p>
      </div>
    );
  }

  return (
    <div className="max-w-2xl mx-auto w-full flex flex-col gap-gutter-xl">
      {/* Wizard Header */}
      <header className="flex items-center gap-gutter-md border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
        <Link
          href="/historico"
          aria-label="Voltar para Histórico"
          className="w-10 h-10 rounded-full border border-light-outline-variant dark:border-dark-outline-variant flex items-center justify-center text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low transition-colors duration-state-change shrink-0"
        >
          <MaterialIcon name="arrow_back" className="text-[20px]" />
        </Link>
        <div className="flex flex-col">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Fechar Semestre
          </h1>
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {SUBTITULOS_PASSO[passo]}
          </span>
        </div>
      </header>

      {/* 3-segment Horizontal Step Progress Bar */}
      <div
        aria-label={`Progresso do assistente: passo ${passo} de 3`}
        className="grid grid-cols-3 gap-gutter-sm"
      >
        {[1, 2, 3].map((stepNum) => (
          <div
            key={stepNum}
            className={`h-1.5 rounded-full transition-colors duration-state-change ${
              stepNum <= passo
                ? 'bg-navy dark:bg-dark-primary'
                : 'bg-light-surface-container-highest dark:bg-dark-surface-container-high'
            }`}
          />
        ))}
      </div>

      {/* Passo 1: Confirmar notas e Situação da Matéria */}
      {passo === 1 && (
        <section className="flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Confirme as notas de {semestreAtivo.nome}
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Revise ou ajuste a nota final e a situação de cada matéria antes de arquivar o
              semestre.
            </p>
          </div>

          {itens.length === 0 ? (
            <div className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl text-center">
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Nenhuma matéria cadastrada em {semestreAtivo.nome}. Você pode avançar para iniciar o
                próximo semestre.
              </p>
            </div>
          ) : (
            <div className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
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
                    <div className="flex flex-col gap-gutter-xs min-w-0 flex-1">
                      <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                        {materia.nome}
                      </span>
                      <span className="font-metric tabular-nums text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                        {formatarHoras(materia.cargaHoraria)}
                      </span>
                    </div>

                    <div className="flex items-end gap-gutter-sm shrink-0">
                      <div className="flex flex-col gap-gutter-xs">
                        <label
                          htmlFor={sitId}
                          className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                        >
                          Situação
                        </label>
                        <select
                          id={sitId}
                          value={item.situacao}
                          onChange={(e) =>
                            atualizarSituacao(materia.id, e.target.value as SituacaoHistorico)
                          }
                          className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-sm py-gutter-sm font-body text-body-sm"
                        >
                          {SITUACOES_HISTORICO.map((sit) => (
                            <option key={sit} value={sit}>
                              {sit}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div className="flex flex-col gap-gutter-xs w-20">
                        <label
                          htmlFor={notaId}
                          className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                        >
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
                          className="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-sm py-gutter-sm font-metric tabular-nums text-body-md text-right disabled:opacity-50"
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
            className="w-full rounded bg-navy text-on-navy px-gutter-lg py-gutter-md font-label text-label-lg hover:bg-light-primary transition-colors duration-state-change"
          >
            Ver impacto no CR
          </button>
        </section>
      )}

      {/* Passo 2: Impacto no CR e Conclusão do Curso */}
      {passo === 2 && impacto && (
        <section className="flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Impacto no seu histórico
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Pré-visualização do seu CR geral acumulado e do progresso do curso após arquivar{' '}
              {semestreAtivo.nome}.
            </p>
          </div>

          <section
            aria-label="Impacto no seu histórico"
            className="rounded-md bg-navy text-on-navy p-gutter-xl flex flex-col gap-gutter-lg"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-lg">
              <div className="flex flex-col gap-gutter-xs">
                <span className="font-label text-label-sm uppercase tracking-wider text-on-navy/70">
                  Novo CR Geral
                </span>
                <div className="flex items-baseline gap-gutter-sm flex-wrap">
                  <span className="font-metric tabular-nums text-[36px] leading-[40px] font-semibold">
                    {impacto.crDepois !== null ? formatarNotaPtBr(impacto.crDepois, 2) : '—'}
                  </span>
                  {impacto.variacaoCr !== null && (
                    <span
                      className={`rounded-full px-gutter-sm py-gutter-xs font-metric tabular-nums text-label-sm ${
                        impacto.variacaoCr >= 0
                          ? 'bg-dark-success-container text-dark-on-success-container'
                          : 'bg-dark-error-container text-dark-on-error-container'
                      }`}
                    >
                      {formatarVariacao(impacto.variacaoCr)}
                    </span>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-gutter-xs sm:border-l sm:border-navy-muted sm:pl-gutter-lg">
                <span className="font-label text-label-sm uppercase tracking-wider text-on-navy/70">
                  Conclusão do Curso
                </span>
                <div className="flex items-baseline gap-gutter-sm">
                  <span className="font-metric tabular-nums text-[36px] leading-[40px] font-semibold">
                    {impacto.percentualDepois}%
                  </span>
                  <span className="font-metric tabular-nums text-body-sm text-on-navy/70">
                    (antes: {impacto.percentualAntes}%)
                  </span>
                </div>
              </div>
            </div>

            <div className="pt-gutter-md border-t border-navy-muted font-metric tabular-nums text-body-sm text-on-navy/85">
              {formatarHoras(impacto.horasDepois)} / {formatarHoras(impacto.cargaHorariaTotal)}{' '}
              concluídas (+{formatarHoras(impacto.horasGanhas)} neste semestre)
            </div>
          </section>

          <div className="grid grid-cols-2 gap-gutter-sm">
            <button
              type="button"
              onClick={() => setPasso(1)}
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-md py-gutter-md font-label text-label-lg"
            >
              Voltar
            </button>
            <button
              type="button"
              onClick={() => setPasso(3)}
              className="rounded bg-navy text-on-navy px-gutter-md py-gutter-md font-label text-label-lg hover:bg-light-primary transition-colors duration-state-change"
            >
              Próximo semestre
            </button>
          </div>
        </section>
      )}

      {/* Passo 3: Configurar e iniciar próximo semestre */}
      {passo === 3 && (
        <form onSubmit={handleConfirmarFechamento} className="flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Iniciar próximo semestre
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Ao confirmar, {semestreAtivo.nome} será arquivado no histórico e o novo semestre será
              ativado automaticamente.
            </p>
          </div>

          <div className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="wizard-proximo-nome"
                className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Nome do novo semestre
              </label>
              <input
                id="wizard-proximo-nome"
                type="text"
                required
                placeholder="Ex.: 2027.1"
                value={proximoNome}
                onChange={(e) => setProximoNomeEditado(e.target.value)}
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md"
              />
            </div>

            <div className="grid grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="wizard-proximo-inicio"
                  className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Início
                </label>
                <input
                  id="wizard-proximo-inicio"
                  type="date"
                  required
                  value={proximoInicio}
                  onChange={(e) => setProximoInicioEditado(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md"
                />
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="wizard-proximo-fim"
                  className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Término
                </label>
                <input
                  id="wizard-proximo-fim"
                  type="date"
                  required
                  value={proximoFim}
                  onChange={(e) => setProximoFimEditado(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md"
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
              <p className="font-body text-body-sm text-light-error dark:text-dark-error">{erro}</p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-gutter-sm">
            <button
              type="button"
              onClick={() => setPasso(2)}
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-md py-gutter-md font-label text-label-lg"
            >
              Voltar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="rounded bg-navy text-on-navy px-gutter-md py-gutter-md font-label text-label-lg hover:bg-light-primary transition-colors duration-state-change disabled:opacity-60"
            >
              {salvando ? 'Arquivando...' : 'Arquivar e iniciar'}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
