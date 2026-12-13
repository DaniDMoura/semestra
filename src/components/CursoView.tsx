'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { useSemestra } from '@/context/SemestraProvider';
import { calcularProgressoCurso } from '@/domain/calculations';
import { formatarHoras } from '@/domain/formatters';
import { sugerirProximoSemestre } from '@/domain/historico';
import {
  FiltroStatusMatriz,
  ItemMatrizResolvido,
  filtrarItensMatriz,
  resolverItensMatriz,
  resumirPeriodoMatriz,
} from '@/domain/matriz';
import { ItemMatriz, PeriodoMatriz } from '@/domain/types';
import { CursoFiltroPills } from './CursoFiltroPills';
import { CursoPeriodoCard } from './CursoPeriodoCard';
import { CursoPlanejamentoModal } from './CursoPlanejamentoModal';
import { HorasComplementaresPanel } from './HorasComplementaresPanel';
import { MaterialIcon } from './MaterialIcon';
import { MatrizItemModal } from './MatrizItemModal';
import { MatrizPeriodoModal } from './MatrizPeriodoModal';
import { MatrizRetroativaModal } from './MatrizRetroativaModal';

function gerarSlugArquivo(nome?: string): string {
  const base = (nome ?? 'matriz')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return base || 'matriz';
}

export type AbaCurso = 'grade' | 'complementares';

interface CursoViewProps {
  abaInicial?: AbaCurso;
}

export function CursoView({ abaInicial = 'grade' }: CursoViewProps) {
  const {
    state,
    semestreAtivo,
    exportarMatrizCurricular,
    atualizarPlanejamentoItemMatriz,
    criarPeriodoMatriz,
    atualizarPeriodoMatriz,
    excluirPeriodoMatriz,
    criarItemMatriz,
    atualizarItemMatriz,
    excluirItemMatriz,
    marcarItemMatrizConcluido,
  } = useSemestra();
  const [abaAtiva, setAbaAtiva] = useState<AbaCurso>(abaInicial);
  const [filtroStatus, setFiltroStatus] = useState<FiltroStatusMatriz>('todas');
  const [periodosColapsados, setPeriodosColapsados] = useState<Record<string, boolean>>({});
  const [itemEmPlanejamentoId, setItemEmPlanejamentoId] = useState<string | null>(null);
  const [avisoExportacao, setAvisoExportacao] = useState<string | null>(null);
  const [erroExportacao, setErroExportacao] = useState<string | null>(null);
  const exportTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (exportTimeoutRef.current) clearTimeout(exportTimeoutRef.current);
    };
  }, []);

  async function handleExportarMatriz() {
    setErroExportacao(null);
    try {
      const payload = await exportarMatrizCurricular();
      const dataSlug = new Date().toISOString().slice(0, 10);
      const nomeArquivo = `semestra-matriz-${gerarSlugArquivo(payload.curso)}-${dataSlug}.json`;
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = nomeArquivo;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setAvisoExportacao('Matriz exportada com sucesso (sem dados pessoais).');
      if (exportTimeoutRef.current) clearTimeout(exportTimeoutRef.current);
      exportTimeoutRef.current = setTimeout(() => setAvisoExportacao(null), 3500);
    } catch (err) {
      setErroExportacao(
        err instanceof Error ? err.message : 'Não foi possível exportar a Matriz Curricular.',
      );
    }
  }

  // Modais de CRUD da Matriz e Cadastro Retroativo
  const [modalPeriodoAberto, setModalPeriodoAberto] = useState(false);
  const [periodoEmEdicao, setPeriodoEmEdicao] = useState<PeriodoMatriz | null>(null);
  const [modalItemAberto, setModalItemAberto] = useState(false);
  const [itemEmEdicao, setItemEmEdicao] = useState<ItemMatriz | null>(null);
  const [periodoPadraoItem, setPeriodoPadraoItem] = useState<number | null>(null);
  const [optativaPadraoItem, setOptativaPadraoItem] = useState(false);
  const [itemRetroativo, setItemRetroativo] = useState<ItemMatriz | null>(null);

  function alternarPeriodo(chave: string) {
    setPeriodosColapsados((prev) => ({
      ...prev,
      [chave]: !prev[chave],
    }));
  }

  function selecionarFiltro(filtro: FiltroStatusMatriz) {
    setFiltroStatus(filtro);
    if (filtro !== 'todas') {
      setPeriodosColapsados({});
    }
  }

  const resolvidosPorItemId = useMemo(() => {
    const matrizAtual = state.matrizCurricular;
    if (!matrizAtual) return new Map<string, ItemMatrizResolvido>();
    return resolverItensMatriz(matrizAtual.itens, state.materias);
  }, [state.matrizCurricular, state.materias]);

  const itemEmPlanejamento = itemEmPlanejamentoId
    ? resolvidosPorItemId.get(itemEmPlanejamentoId) ?? null
    : null;
  const sugestaoProximoSemestre = useMemo(
    () => sugerirProximoSemestre(semestreAtivo).nome,
    [semestreAtivo],
  );

  const periodosOrdenados = useMemo(() => {
    const matrizAtual = state.matrizCurricular;
    if (!matrizAtual) return [];
    const itensPorPeriodo = new Map<number, ItemMatrizResolvido[]>();
    for (const item of matrizAtual.itens) {
      if (item.optativa || item.periodo === null) continue;
      const resolvido = resolvidosPorItemId.get(item.id);
      if (!resolvido) continue;
      const lista = itensPorPeriodo.get(item.periodo);
      if (lista) {
        lista.push(resolvido);
      } else {
        itensPorPeriodo.set(item.periodo, [resolvido]);
      }
    }
    return [...matrizAtual.periodos]
      .sort((a, b) => a.numero - b.numero)
      .map((periodo) => {
        const todos = itensPorPeriodo.get(periodo.numero) ?? [];
        return {
          chave: `periodo_${periodo.numero}`,
          periodo,
          titulo: periodo.nome?.trim() || `${periodo.numero}º período`,
          resumo: resumirPeriodoMatriz(todos),
          itensVisiveis: filtrarItensMatriz(todos, filtroStatus),
        };
      });
  }, [state.matrizCurricular, resolvidosPorItemId, filtroStatus]);

  const optativas = useMemo(() => {
    const matrizAtual = state.matrizCurricular;
    if (!matrizAtual) {
      return {
        resumo: resumirPeriodoMatriz([]),
        itensVisiveis: [] as ItemMatrizResolvido[],
      };
    }
    const todas = matrizAtual.itens
      .filter((item) => item.optativa || item.periodo === null)
      .map((item) => resolvidosPorItemId.get(item.id))
      .filter((item): item is ItemMatrizResolvido => Boolean(item));
    return {
      resumo: resumirPeriodoMatriz(todas),
      itensVisiveis: filtrarItensMatriz(todas, filtroStatus),
    };
  }, [state.matrizCurricular, resolvidosPorItemId, filtroStatus]);

  const periodosVisiveis = useMemo(
    () =>
      filtroStatus === 'todas'
        ? periodosOrdenados
        : periodosOrdenados.filter((periodo) => periodo.itensVisiveis.length > 0),
    [periodosOrdenados, filtroStatus],
  );

  const exibirOptativas = filtroStatus === 'todas' || optativas.itensVisiveis.length > 0;
  const filtroSemResultados =
    filtroStatus !== 'todas' && periodosVisiveis.length === 0 && !exibirOptativas;

  const resumoIntegralizacao = useMemo(() => {
    const progresso = calcularProgressoCurso(
      state.curso,
      state.materias,
      state.atividadesComplementares,
    );
    return {
      ...progresso,
      metaComplementares: state.curso?.metaHorasComplementares ?? 0,
    };
  }, [state.curso, state.materias, state.atividadesComplementares]);

  const resumoStatusMatriz = useMemo(() => {
    let concluidas = 0;
    let emCurso = 0;
    let disponiveis = 0;
    for (const r of resolvidosPorItemId.values()) {
      if (r.status === 'concluida') concluidas += 1;
      else if (r.status === 'em_curso') emCurso += 1;
      else if (r.status === 'disponivel') disponiveis += 1;
    }
    return { concluidas, emCurso, disponiveis };
  }, [resolvidosPorItemId]);

  const matriz = state.matrizCurricular;
  const possuiMatriz = Boolean(
    matriz && (matriz.periodos.length > 0 || matriz.itens.length > 0),
  );
  const proximoNumeroPeriodo = useMemo(() => {
    if (!matriz || matriz.periodos.length === 0) return 1;
    return matriz.periodos.reduce((max, p) => Math.max(max, p.numero), 0) + 1;
  }, [matriz]);

  async function iniciarMatrizManual() {
    await criarPeriodoMatriz({ numero: 1 });
  }

  function abrirNovoPeriodo() {
    setPeriodoEmEdicao(null);
    setModalPeriodoAberto(true);
  }

  function abrirEditarPeriodo(periodo: PeriodoMatriz) {
    setPeriodoEmEdicao(periodo);
    setModalPeriodoAberto(true);
  }

  function abrirNovoItem(periodoNumero: number | null = null, optativa = false) {
    setItemEmEdicao(null);
    setPeriodoPadraoItem(periodoNumero);
    setOptativaPadraoItem(optativa);
    setModalItemAberto(true);
  }

  function abrirEditarItem(item: ItemMatriz) {
    setItemEmEdicao(item);
    setPeriodoPadraoItem(item.periodo);
    setOptativaPadraoItem(item.optativa);
    setModalItemAberto(true);
  }

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Seletor segmentado (grade curricular / horas complementares) */}
      <div
        role="tablist"
        aria-label="Seções do Curso"
        className="grid grid-cols-2 p-1 rounded-full bg-offwhite border border-outline-light dark:border-transparent dark:bg-charcoal lg:inline-grid lg:self-start"
      >
        <button
          type="button"
          role="tab"
          id="tab-grade-curricular"
          aria-selected={abaAtiva === 'grade'}
          aria-controls="panel-grade-curricular"
          onClick={() => setAbaAtiva('grade')}
          className={`rounded-full py-2.5 px-4 text-center font-label text-label-sm whitespace-nowrap transition-colors duration-state-change ease-state-change ${
            abaAtiva === 'grade'
              ? 'bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite'
              : 'text-offwhite-muted dark:text-on-charcoal hover:text-on-offwhite dark:hover:text-blue-light'
          }`}
        >
          grade curricular
        </button>
        <button
          type="button"
          role="tab"
          id="tab-horas-complementares"
          aria-selected={abaAtiva === 'complementares'}
          aria-controls="panel-horas-complementares"
          onClick={() => setAbaAtiva('complementares')}
          className={`rounded-full py-2.5 px-4 text-center font-label text-label-sm whitespace-nowrap transition-colors duration-state-change ease-state-change ${
            abaAtiva === 'complementares'
              ? 'bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite'
              : 'text-offwhite-muted dark:text-on-charcoal hover:text-on-offwhite dark:hover:text-blue-light'
          }`}
        >
          horas complementares
        </button>
      </div>

      {/* Cabeçalho de Integralização (Bento Nocturne) */}
      <section
        aria-label="Integralização do Curso"
        className="rounded-2xl bg-white border border-outline-light dark:bg-charcoal dark:border-outline-dark p-gutter-lg flex flex-col gap-gutter-sm"
      >
        <div className="flex items-center justify-between gap-2">
          <span className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted">
            integralização
          </span>
          <span className="rounded-full bg-blue-tint text-navy dark:bg-blue-deep dark:text-blue-tint px-2.5 py-0.5 font-metric tabular-nums text-label-sm shrink-0">
            {resumoIntegralizacao.percentualConcluido}%
          </span>
        </div>

        <div className="flex items-baseline justify-between gap-2 flex-wrap">
          <span className="font-metric tabular-nums text-metric-lg text-on-offwhite dark:text-on-charcoal">
            {formatarHoras(resumoIntegralizacao.horasConcluidas)} /{' '}
            {formatarHoras(resumoIntegralizacao.cargaHorariaTotal)}
          </span>
          <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
            {formatarHoras(resumoIntegralizacao.horasMaterias)} matérias +{' '}
            {formatarHoras(resumoIntegralizacao.horasComplementaresContabilizadas)} compl.
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Progresso de integralização do curso"
          aria-valuenow={resumoIntegralizacao.percentualConcluido}
          aria-valuemin={0}
          aria-valuemax={100}
          className="w-full h-2 rounded-full bg-offwhite dark:bg-navy overflow-hidden"
        >
          <motion.div
            className="h-full rounded-full bg-navy dark:bg-blue-tint"
            initial={{ width: 0 }}
            animate={{ width: `${resumoIntegralizacao.percentualConcluido}%` }}
            transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
          />
        </div>

        <div className="flex items-center justify-between gap-2 text-body-sm text-offwhite-muted dark:text-on-canvas-muted flex-wrap">
          <span>Faltam {formatarHoras(resumoIntegralizacao.horasFaltantes)}</span>
          {resumoIntegralizacao.metaComplementares > 0 && (
            <span className="font-metric tabular-nums">
              Meta compl.: {formatarHoras(resumoIntegralizacao.horasComplementaresBrutas)} /{' '}
              {formatarHoras(resumoIntegralizacao.metaComplementares)}
            </span>
          )}
        </div>
      </section>

      {/* Painel Grade Curricular */}
      {abaAtiva === 'grade' && (
        <section
          id="panel-grade-curricular"
          role="tabpanel"
          aria-labelledby="tab-grade-curricular"
          className="flex flex-col gap-gutter-md"
        >
          {!possuiMatriz ? (
            <div className="flex flex-col gap-gutter-md">
              {/* Hero AI Import Card (Forest Green) */}
              <section className="rounded-2xl bg-navy text-on-navy p-gutter-lg flex flex-col gap-gutter-md">
                <div className="flex items-center justify-between gap-2">
                  <span className="rounded-full bg-blue-deep text-blue-tint px-3 py-1 font-label text-label-sm">
                    grade não importada
                  </span>
                  <MaterialIcon name="auto_awesome" className="text-[22px] text-blue-tint" />
                </div>

                <div className="flex flex-col gap-1.5">
                  <h2 className="font-headline text-headline-md text-on-navy">
                    importe sua matriz em segundos
                  </h2>
                  <p className="font-body text-body-md text-blue-light">
                    envie o pdf da matriz curricular ou do histórico no seu chatbot de ia favorito e
                    organize todos os períodos e pré-requisitos localmente.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-2 pt-1">
                  <Link
                    href="/curso/importar"
                    className="w-full sm:w-auto rounded-full bg-offwhite text-on-offwhite py-3.5 px-5 inline-flex items-center justify-center gap-2 font-label text-label-lg hover:bg-white transition-colors duration-state-change ease-state-change"
                  >
                    <MaterialIcon name="auto_awesome" className="text-[18px]" />
                    <span>importar matriz com ia</span>
                  </Link>
                  <button
                    type="button"
                    onClick={iniciarMatrizManual}
                    className="w-full sm:w-auto rounded-full bg-blue-deep text-blue-tint py-3 px-5 inline-flex items-center justify-center gap-2 font-label text-label-sm hover:bg-blue-mid transition-colors duration-state-change ease-state-change"
                  >
                    <MaterialIcon name="add" className="text-[16px]" />
                    <span>adicionar períodos manualmente</span>
                  </button>
                </div>
              </section>

              {/* Como funciona */}
              <section className="rounded-2xl bg-white border border-outline-light dark:bg-charcoal dark:border-outline-dark p-gutter-lg flex flex-col gap-gutter-sm">
                <h3 className="font-title text-title-md text-on-offwhite dark:text-on-charcoal">
                  como funciona
                </h3>
                <ol className="flex flex-col lg:grid lg:grid-cols-3 divide-y lg:divide-y-0 lg:gap-gutter-md divide-outline-light dark:divide-outline-dark">
                  <li className="py-2.5 lg:py-0 flex items-center gap-3">
                    <span className="font-metric tabular-nums text-metric-sm text-navy dark:text-blue-tint w-5 shrink-0">
                      01
                    </span>
                    <span className="font-body text-body-md text-on-offwhite dark:text-on-charcoal">
                      copie o prompt e envie o pdf da grade ou histórico
                    </span>
                  </li>
                  <li className="py-2.5 lg:py-0 flex items-center gap-3">
                    <span className="font-metric tabular-nums text-metric-sm text-navy dark:text-blue-tint w-5 shrink-0">
                      02
                    </span>
                    <span className="font-body text-body-md text-on-offwhite dark:text-on-charcoal">
                      a ia separa os períodos, cargas horárias e pré-requisitos
                    </span>
                  </li>
                  <li className="py-2.5 lg:py-0 flex items-center gap-3">
                    <span className="font-metric tabular-nums text-metric-sm text-navy dark:text-blue-tint w-5 shrink-0">
                      03
                    </span>
                    <span className="font-body text-body-md text-on-offwhite dark:text-on-charcoal">
                      cole o json aqui e planeje seus próximos semestres em lista
                    </span>
                  </li>
                </ol>
              </section>
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-md">
              {/* Barra de ações da Matriz Curricular (pills) */}
              <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
                <div className="grid grid-cols-2 lg:flex lg:items-center gap-2">
                  <Link
                    href="/curso/importar"
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-navy text-blue-tint py-2.5 px-3.5 font-label text-label-sm hover:bg-blue-mid transition-colors duration-state-change ease-state-change whitespace-nowrap"
                  >
                    <MaterialIcon name="auto_awesome" className="text-[16px]" />
                    <span>importar com ia</span>
                  </Link>
                  <button
                    type="button"
                    onClick={handleExportarMatriz}
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white border border-outline-light text-on-offwhite dark:bg-charcoal dark:border-outline-dark dark:text-on-charcoal py-2.5 px-3.5 font-label text-label-sm hover:border-navy dark:hover:border-blue-light transition-colors duration-state-change ease-state-change whitespace-nowrap"
                  >
                    <MaterialIcon name="download" className="text-[16px]" />
                    <span>exportar matriz</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {matriz?.origem === 'auto' && (
                    <span className="rounded-full bg-offwhite dark:bg-charcoal border border-outline-light dark:border-outline-dark px-3 py-1 font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted">
                      Gerada automaticamente dos seus semestres
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={abrirNovoPeriodo}
                    className="inline-flex items-center justify-center gap-1 rounded-full bg-white border border-outline-light text-on-offwhite dark:bg-charcoal dark:border-outline-dark dark:text-on-charcoal px-3.5 py-2 font-label text-label-sm hover:border-navy dark:hover:border-blue-light transition-colors duration-state-change ease-state-change"
                  >
                    + Período
                  </button>
                  <button
                    type="button"
                    onClick={() => abrirNovoItem(matriz?.periodos[0]?.numero ?? null, false)}
                    className="inline-flex items-center justify-center gap-1 rounded-full bg-white border border-outline-light text-on-offwhite dark:bg-charcoal dark:border-outline-dark dark:text-on-charcoal px-3.5 py-2 font-label text-label-sm hover:border-navy dark:hover:border-blue-light transition-colors duration-state-change ease-state-change"
                  >
                    + Matéria
                  </button>
                </div>
              </div>

              {/* 3-Column Bento Metric Strip */}
              <div className="grid grid-cols-3 gap-gutter-xs" aria-label="Resumo da Matriz Curricular">
                <div className="rounded-xl bg-white border border-outline-light dark:border-transparent dark:bg-offwhite text-on-offwhite p-gutter-md flex flex-col gap-0.5">
                  <span className="font-label text-label-sm text-offwhite-muted">concluídas</span>
                  <span className="font-metric tabular-nums text-metric-lg text-navy">
                    {resumoStatusMatriz.concluidas}
                  </span>
                </div>
                <div className="rounded-xl bg-white border border-outline-light dark:border-transparent dark:bg-offwhite text-on-offwhite p-gutter-md flex flex-col gap-0.5">
                  <span className="font-label text-label-sm text-offwhite-muted">em curso</span>
                  <span className="font-metric tabular-nums text-metric-lg text-navy">
                    {resumoStatusMatriz.emCurso}
                  </span>
                </div>
                <div className="rounded-xl bg-white border border-outline-light dark:border-transparent dark:bg-offwhite text-on-offwhite p-gutter-md flex flex-col gap-0.5">
                  <span className="font-label text-label-sm text-offwhite-muted">disponíveis</span>
                  <span className="font-metric tabular-nums text-metric-lg text-navy">
                    {resumoStatusMatriz.disponiveis}
                  </span>
                </div>
              </div>

              {avisoExportacao && (
                <p
                  role="status"
                  className="rounded-xl border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal px-gutter-md py-gutter-sm font-body text-body-sm text-navy dark:text-blue-tint"
                >
                  {avisoExportacao}
                </p>
              )}

              {erroExportacao && (
                <p
                  role="alert"
                  className="rounded-xl border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
                >
                  {erroExportacao}
                </p>
              )}

              {/* Pílulas de filtro por status */}
              <CursoFiltroPills filtroAtivo={filtroStatus} onSelecionar={selecionarFiltro} />

              {/* Lista/Grid de Períodos colapsáveis + Optativas */}
              {filtroSemResultados ? (
                <div className="rounded-2xl bg-white border border-outline-light dark:bg-charcoal dark:border-outline-dark p-gutter-xl flex flex-col items-start gap-gutter-sm">
                  <p className="font-body text-body-md text-offwhite-muted dark:text-on-canvas-muted">
                    Nenhuma matéria encontrada para este filtro.
                  </p>
                  <button
                    type="button"
                    onClick={() => selecionarFiltro('todas')}
                    className="font-label text-label-sm text-navy dark:text-blue-tint underline"
                  >
                    Mostrar todas as matérias
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-gutter-md items-start">
                  {periodosVisiveis.map((entry) => (
                    <CursoPeriodoCard
                      key={entry.chave}
                      titulo={entry.titulo}
                      periodoNumero={entry.periodo.numero}
                      itens={entry.itensVisiveis}
                      resumo={entry.resumo}
                      expandido={!periodosColapsados[entry.chave]}
                      onAlternar={() => alternarPeriodo(entry.chave)}
                      onPlanejarItem={(resolvido) => setItemEmPlanejamentoId(resolvido.item.id)}
                      onEditarPeriodo={() => abrirEditarPeriodo(entry.periodo)}
                      onExcluirPeriodo={() => void excluirPeriodoMatriz(entry.periodo.numero)}
                      onAdicionarItem={() => abrirNovoItem(entry.periodo.numero, false)}
                      onEditarItem={abrirEditarItem}
                      onExcluirItem={(item) => void excluirItemMatriz(item.id)}
                      onMarcarConcluido={(item) => setItemRetroativo(item)}
                    />
                  ))}

                  {exibirOptativas && (
                    <CursoPeriodoCard
                      titulo="Optativas"
                      itens={optativas.itensVisiveis}
                      resumo={optativas.resumo}
                      expandido={!periodosColapsados.optativas}
                      onAlternar={() => alternarPeriodo('optativas')}
                      onPlanejarItem={(resolvido) => setItemEmPlanejamentoId(resolvido.item.id)}
                      vazioMensagem="Nenhuma matéria optativa cadastrada."
                      onAdicionarItem={() => abrirNovoItem(null, true)}
                      onEditarItem={abrirEditarItem}
                      onExcluirItem={(item) => void excluirItemMatriz(item.id)}
                      onMarcarConcluido={(item) => setItemRetroativo(item)}
                    />
                  )}
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Painel Horas Complementares */}
      {abaAtiva === 'complementares' && <HorasComplementaresPanel />}

      {itemEmPlanejamento && (
        <CursoPlanejamentoModal
          resolvido={itemEmPlanejamento}
          sugestaoSemestre={sugestaoProximoSemestre}
          onSalvar={async (input) => {
            await atualizarPlanejamentoItemMatriz(itemEmPlanejamento.item.id, input);
          }}
          onFechar={() => setItemEmPlanejamentoId(null)}
        />
      )}

      {/* Modais de CRUD da Matriz Curricular e Cadastro Retroativo */}
      <MatrizPeriodoModal
        aberto={modalPeriodoAberto}
        periodoInicial={periodoEmEdicao}
        proximoNumeroSugerido={proximoNumeroPeriodo}
        onFechar={() => setModalPeriodoAberto(false)}
        onSalvar={async (input) => {
          if (periodoEmEdicao) {
            await atualizarPeriodoMatriz(periodoEmEdicao.numero, input);
          } else {
            await criarPeriodoMatriz(input);
          }
        }}
      />

      <MatrizItemModal
        aberto={modalItemAberto}
        itemInicial={itemEmEdicao}
        periodos={matriz?.periodos ?? []}
        itensMatriz={matriz?.itens ?? []}
        periodoPadrao={periodoPadraoItem}
        optativaPadrao={optativaPadraoItem}
        onFechar={() => setModalItemAberto(false)}
        onSalvar={async (input) => {
          if (itemEmEdicao) {
            await atualizarItemMatriz(itemEmEdicao.id, input);
          } else {
            await criarItemMatriz(input);
          }
        }}
      />

      <MatrizRetroativaModal
        aberto={Boolean(itemRetroativo)}
        item={itemRetroativo}
        semestresExistentes={state.semestres}
        onFechar={() => setItemRetroativo(null)}
        onConfirmar={async (input) => {
          if (!itemRetroativo) return;
          await marcarItemMatrizConcluido(itemRetroativo.id, input);
        }}
      />
    </div>
  );
}
