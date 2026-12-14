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
import { DesktopHeaderSlot } from './AppShell';
import { CursoFiltroPills } from './CursoFiltroPills';
import { CursoItemDetalhePanel } from './CursoItemDetalhePanel';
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
  const [periodosExpandidos, setPeriodosExpandidos] = useState<Record<string, boolean>>({});
  const [itemSelecionadoId, setItemSelecionadoId] = useState<string | null>(null);
  const [modalDetalheMobileAberto, setModalDetalheMobileAberto] = useState(false);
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

  const periodoAtivoChave = useMemo(() => {
    const emCurso = periodosOrdenados.find((p) => p.resumo.tipo === 'em_curso');
    if (emCurso) return emCurso.chave;
    const disponivelOuPlanejado = periodosOrdenados.find(
      (p) => p.resumo.tipo === 'disponivel' || p.resumo.tipo === 'planejado',
    );
    if (disponivelOuPlanejado) return disponivelOuPlanejado.chave;
    return periodosOrdenados[0]?.chave ?? 'optativas';
  }, [periodosOrdenados]);

  function isPeriodoExpandido(chave: string): boolean {
    if (filtroStatus !== 'todas') return true;
    if (chave in periodosExpandidos) return periodosExpandidos[chave];
    return chave === periodoAtivoChave;
  }

  function alternarPeriodo(chave: string) {
    const atual = isPeriodoExpandido(chave);
    setPeriodosExpandidos((prev) => ({
      ...prev,
      [chave]: !atual,
    }));
  }

  // No mobile, o seletor rápido funciona como abas: exibe apenas os Períodos abertos
  // (desde que haja ao menos um aberto); no desktop todos os accordions ficam visíveis.
  const algumPeriodoAberto =
    periodosVisiveis.some((entry) => isPeriodoExpandido(entry.chave)) ||
    (exibirOptativas && isPeriodoExpandido('optativas'));

  function classeFocoMobile(chave: string): string | undefined {
    return algumPeriodoAberto && !isPeriodoExpandido(chave) ? 'hidden lg:block' : undefined;
  }

  function focarPeriodoRapido(chave: string) {
    const proximo: Record<string, boolean> = { optativas: chave === 'optativas' };
    for (const p of periodosOrdenados) {
      proximo[p.chave] = p.chave === chave;
    }
    setPeriodosExpandidos(proximo);
    if (filtroStatus !== 'todas') {
      setFiltroStatus('todas');
    }
  }

  function selecionarFiltro(filtro: FiltroStatusMatriz) {
    setFiltroStatus(filtro);
    if (filtro !== 'todas') {
      setPeriodosExpandidos({});
    }
  }

  const itemSelecionado = useMemo(() => {
    if (itemSelecionadoId && resolvidosPorItemId.has(itemSelecionadoId)) {
      return resolvidosPorItemId.get(itemSelecionadoId) ?? null;
    }
    const periodoAtivo = periodosOrdenados.find((p) => p.chave === periodoAtivoChave);
    if (periodoAtivo && periodoAtivo.itensVisiveis.length > 0) {
      return periodoAtivo.itensVisiveis[0];
    }
    for (const p of periodosOrdenados) {
      if (p.itensVisiveis.length > 0) return p.itensVisiveis[0];
    }
    return optativas.itensVisiveis[0] ?? null;
  }, [itemSelecionadoId, resolvidosPorItemId, periodosOrdenados, periodoAtivoChave, optativas]);

  const periodoTituloItemSelecionado = useMemo(() => {
    if (!itemSelecionado || itemSelecionado.item.optativa) return undefined;
    const match = periodosOrdenados.find(
      (p) => p.periodo.numero === itemSelecionado.item.periodo,
    );
    return match?.titulo;
  }, [itemSelecionado, periodosOrdenados]);

  function handleSelecionarItem(resolvido: ItemMatrizResolvido) {
    setItemSelecionadoId(resolvido.item.id);
    if (
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      !window.matchMedia('(min-width: 1024px)').matches
    ) {
      setModalDetalheMobileAberto(true);
    }
  }

  function handleSelecionarItemPorId(itemId: string) {
    const alvo = resolvidosPorItemId.get(itemId);
    if (!alvo) return;
    setItemSelecionadoId(alvo.item.id);
    const chaveAlvo =
      alvo.item.optativa || alvo.item.periodo === null
        ? 'optativas'
        : `periodo_${alvo.item.periodo}`;
    setPeriodosExpandidos((prev) => ({
      ...prev,
      [chaveAlvo]: true,
    }));
  }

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
    setModalDetalheMobileAberto(false);
    setItemEmEdicao(item);
    setPeriodoPadraoItem(item.periodo);
    setOptativaPadraoItem(item.optativa);
    setModalItemAberto(true);
  }

  const segmentedTabs = (idPrefix?: string) => {
    const isDesktop = idPrefix === 'desktop';
    return (
      <div
        role="tablist"
        aria-label="Seções do Curso"
        className={`${
          isDesktop ? 'inline-flex items-center' : 'grid grid-cols-2'
        } p-1 rounded-full bg-offwhite border border-outline-light dark:border-transparent dark:bg-charcoal`}
      >
        <button
          type="button"
          role="tab"
          id={idPrefix ? `${idPrefix}-tab-grade-curricular` : 'tab-grade-curricular'}
          aria-selected={abaAtiva === 'grade'}
          aria-controls="panel-grade-curricular"
          onClick={() => setAbaAtiva('grade')}
          className={`rounded-full ${
            isDesktop ? 'py-2 px-3.5' : 'py-2 px-4'
          } text-center font-label text-label-sm whitespace-nowrap transition-colors duration-state-change ease-state-change ${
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
          id={idPrefix ? `${idPrefix}-tab-horas-complementares` : 'tab-horas-complementares'}
          aria-selected={abaAtiva === 'complementares'}
          aria-controls="panel-horas-complementares"
          onClick={() => setAbaAtiva('complementares')}
          className={`rounded-full ${
            isDesktop ? 'py-2 px-3.5' : 'py-2 px-4'
          } text-center font-label text-label-sm whitespace-nowrap transition-colors duration-state-change ease-state-change ${
            abaAtiva === 'complementares'
              ? 'bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite'
              : 'text-offwhite-muted dark:text-on-charcoal hover:text-on-offwhite dark:hover:text-blue-light'
          }`}
        >
          horas complementares
        </button>
      </div>
    );
  };

  return (
    <div className="flex flex-col gap-gutter-md">
      {/* Header desktop inline via slot do AppShell */}
      <DesktopHeaderSlot>
        {segmentedTabs('desktop')}
        {abaAtiva === 'grade' && possuiMatriz && (
          <div className="flex items-center gap-2">
            <Link
              href="/curso/importar"
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-navy text-blue-tint py-2 px-3 font-label text-label-sm hover:bg-blue-mid transition-colors duration-state-change ease-state-change whitespace-nowrap"
            >
              <MaterialIcon name="auto_awesome" className="text-[15px]" />
              <span>importar com ia</span>
            </Link>
            <button
              type="button"
              onClick={handleExportarMatriz}
              className="inline-flex items-center justify-center gap-1.5 rounded-full bg-white border border-outline-light text-on-offwhite dark:bg-charcoal dark:border-outline-dark dark:text-on-charcoal py-2 px-3 font-label text-label-sm hover:border-navy dark:hover:border-blue-light transition-colors duration-state-change ease-state-change whitespace-nowrap"
            >
              <MaterialIcon name="download" className="text-[15px]" />
              <span>exportar matriz</span>
            </button>
          </div>
        )}
      </DesktopHeaderSlot>

      {/* Seletor segmentado (mobile) */}
      <div className="lg:hidden">{segmentedTabs()}</div>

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

                <div className="flex flex-col gap-2.5 pt-1">
                  <Link
                    href="/curso/importar"
                    className="w-full rounded-full bg-offwhite text-on-offwhite py-3.5 px-5 inline-flex items-center justify-center gap-2 font-label text-label-lg hover:bg-white transition-colors duration-state-change ease-state-change"
                  >
                    <MaterialIcon name="auto_awesome" className="text-[18px]" />
                    <span>importar matriz com ia</span>
                  </Link>
                  <button
                    type="button"
                    onClick={iniciarMatrizManual}
                    className="w-full rounded-full bg-blue-deep text-blue-tint py-3 px-5 inline-flex items-center justify-center gap-2 font-label text-label-sm hover:bg-blue-mid transition-colors duration-state-change ease-state-change"
                  >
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
                      envie o pdf da grade ou histórico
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
                      planeje seus próximos semestres em lista
                    </span>
                  </li>
                </ol>
              </section>

              {/* Barra compacta de progresso no rodapé */}
              <section
                aria-label="Progresso da matriz"
                className="rounded-2xl bg-white border border-outline-light dark:bg-charcoal dark:border-outline-dark px-gutter-lg py-gutter-md flex flex-col gap-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                    progresso da matriz
                  </span>
                  <span className="font-metric tabular-nums text-body-sm text-on-offwhite dark:text-on-charcoal">
                    {formatarHoras(resumoIntegralizacao.horasConcluidas)} /{' '}
                    {formatarHoras(resumoIntegralizacao.cargaHorariaTotal)} ·{' '}
                    {resumoIntegralizacao.percentualConcluido}%
                  </span>
                </div>
                <div
                  role="progressbar"
                  aria-label="Progresso de integralização do curso"
                  aria-valuenow={resumoIntegralizacao.percentualConcluido}
                  aria-valuemin={0}
                  aria-valuemax={100}
                  className="w-full h-1.5 rounded-full bg-offwhite dark:bg-blue-deep overflow-hidden"
                >
                  <motion.div
                    className="h-full rounded-full bg-navy dark:bg-blue-tint"
                    initial={{ width: 0 }}
                    animate={{ width: `${resumoIntegralizacao.percentualConcluido}%` }}
                    transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
                  />
                </div>
              </section>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-md lg:gap-gutter-xl items-start">
              {/* Coluna Direita (desktop 4 cols) / Topo (mobile): Integralização em bg-offwhite + Painel de Detalhe */}
              <aside className="order-1 lg:order-2 lg:col-span-4 flex flex-col gap-gutter-md lg:sticky lg:top-6">
                <section
                  aria-label="Integralização do Curso"
                  className="rounded-2xl bg-white border border-outline-light dark:border-transparent dark:bg-offwhite text-on-offwhite p-gutter-lg flex flex-col gap-gutter-sm"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-sm text-offwhite-muted">
                      integralização
                    </span>
                    <span className="rounded-full bg-navy text-on-navy px-2.5 py-0.5 font-metric tabular-nums text-label-sm shrink-0">
                      {resumoIntegralizacao.percentualConcluido}%
                    </span>
                  </div>

                  <div className="flex items-baseline justify-between gap-2 flex-wrap">
                    <div className="flex items-baseline gap-1">
                      <span className="font-metric tabular-nums text-metric-lg text-on-offwhite">
                        {formatarHoras(resumoIntegralizacao.horasConcluidas)}
                      </span>
                      <span className="font-metric tabular-nums text-body-md text-offwhite-muted">
                        / {formatarHoras(resumoIntegralizacao.cargaHorariaTotal)}
                      </span>
                    </div>
                    <span className="font-body text-body-sm text-offwhite-muted">
                      {formatarHoras(resumoIntegralizacao.horasMaterias)} +{' '}
                      {formatarHoras(resumoIntegralizacao.horasComplementaresContabilizadas)} compl.
                    </span>
                  </div>

                  <div
                    role="progressbar"
                    aria-label="Progresso de integralização do curso"
                    aria-valuenow={resumoIntegralizacao.percentualConcluido}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    className="w-full h-2 rounded-full bg-bar-inactive overflow-hidden"
                  >
                    <motion.div
                      className="h-full rounded-full bg-navy"
                      initial={{ width: 0 }}
                      animate={{ width: `${resumoIntegralizacao.percentualConcluido}%` }}
                      transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
                    />
                  </div>
                </section>

                {/* Painel lateral de detalhe do Item da Matriz selecionado (desktop) */}
                {itemSelecionado && (
                  <div className="hidden lg:block">
                    <CursoItemDetalhePanel
                      resolvido={itemSelecionado}
                      periodoTitulo={periodoTituloItemSelecionado}
                      onSelecionarItem={handleSelecionarItemPorId}
                      onPlanejarItem={(resolvido) => setItemEmPlanejamentoId(resolvido.item.id)}
                      onMarcarConcluido={(item) => setItemRetroativo(item)}
                      onEditarItem={abrirEditarItem}
                      onExcluirItem={(item) => void excluirItemMatriz(item.id)}
                    />
                  </div>
                )}
              </aside>

              {/* Coluna Esquerda (desktop 8 cols) / Abaixo (mobile): Ações mobile, seletor rápido, filtros e accordions */}
              <div className="order-2 lg:order-1 lg:col-span-8 flex flex-col gap-gutter-sm min-w-0">
                {/* Mobile-only ações Importar com IA / Exportar matriz */}
                <div className="grid grid-cols-2 gap-2 lg:hidden">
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

                {/* Mobile-only seletor rápido horizontal de períodos (1°..8°) */}
                {periodosOrdenados.length > 0 && (
                  <div
                    role="group"
                    aria-label="Selecionar período"
                    className="flex items-center gap-2 overflow-x-auto pb-1 lg:hidden"
                  >
                    {periodosOrdenados.map((entry) => {
                      const ativo = isPeriodoExpandido(entry.chave);
                      return (
                        <button
                          key={entry.chave}
                          type="button"
                          aria-pressed={ativo}
                          onClick={() => focarPeriodoRapido(entry.chave)}
                          className={`shrink-0 min-w-[40px] h-10 px-3 rounded-full font-metric tabular-nums text-label-sm transition-colors duration-state-change ease-state-change ${
                            ativo
                              ? 'bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite'
                              : 'bg-white border border-outline-light text-offwhite-muted dark:bg-charcoal dark:border-transparent dark:text-on-canvas-muted'
                          }`}
                        >
                          {entry.periodo.numero}º
                        </button>
                      );
                    })}
                    <button
                      type="button"
                      aria-pressed={isPeriodoExpandido('optativas')}
                      onClick={() => focarPeriodoRapido('optativas')}
                      className={`shrink-0 h-10 px-3.5 rounded-full font-label text-label-sm transition-colors duration-state-change ease-state-change ${
                        isPeriodoExpandido('optativas')
                          ? 'bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite'
                          : 'bg-white border border-outline-light text-offwhite-muted dark:bg-charcoal dark:border-transparent dark:text-on-canvas-muted'
                      }`}
                    >
                      opt.
                    </button>
                  </div>
                )}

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

                {/* Pílulas de filtro por status (lowercase) */}
                <CursoFiltroPills filtroAtivo={filtroStatus} onSelecionar={selecionarFiltro} />

                {/* Lista vertical de Períodos colapsáveis + Optativas */}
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
                  <div className="flex flex-col gap-gutter-sm">
                    {periodosVisiveis.map((entry) => (
                      <div key={entry.chave} className={classeFocoMobile(entry.chave)}>
                      <CursoPeriodoCard
                        titulo={entry.titulo}
                        periodoNumero={entry.periodo.numero}
                        itens={entry.itensVisiveis}
                        resumo={entry.resumo}
                        expandido={isPeriodoExpandido(entry.chave)}
                        itemSelecionadoId={itemSelecionado?.item.id ?? null}
                        onAlternar={() => alternarPeriodo(entry.chave)}
                        onSelecionarItem={handleSelecionarItem}
                        onEditarPeriodo={() => abrirEditarPeriodo(entry.periodo)}
                        onExcluirPeriodo={() => void excluirPeriodoMatriz(entry.periodo.numero)}
                        onAdicionarItem={() => abrirNovoItem(entry.periodo.numero, false)}
                      />
                      </div>
                    ))}

                    {exibirOptativas && (
                      <div className={classeFocoMobile('optativas')}>
                      <CursoPeriodoCard
                        titulo="optativas"
                        itens={optativas.itensVisiveis}
                        resumo={optativas.resumo}
                        expandido={isPeriodoExpandido('optativas')}
                        itemSelecionadoId={itemSelecionado?.item.id ?? null}
                        onAlternar={() => alternarPeriodo('optativas')}
                        onSelecionarItem={handleSelecionarItem}
                        vazioMensagem="Nenhuma matéria optativa cadastrada."
                        onAdicionarItem={() => abrirNovoItem(null, true)}
                      />
                      </div>
                    )}
                  </div>
                )}

                {/* Ações discretas de edição manual da matriz */}
                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={abrirNovoPeriodo}
                      className="inline-flex items-center justify-center gap-1 rounded-full bg-white border border-outline-light text-offwhite-muted hover:text-on-offwhite dark:bg-charcoal dark:border-outline-dark dark:text-on-canvas-muted dark:hover:text-on-canvas px-3.5 py-1.5 font-label text-label-sm transition-colors duration-state-change ease-state-change"
                    >
                      + Período
                    </button>
                    <button
                      type="button"
                      onClick={() => abrirNovoItem(matriz?.periodos[0]?.numero ?? null, false)}
                      className="inline-flex items-center justify-center gap-1 rounded-full bg-white border border-outline-light text-offwhite-muted hover:text-on-offwhite dark:bg-charcoal dark:border-outline-dark dark:text-on-canvas-muted dark:hover:text-on-canvas px-3.5 py-1.5 font-label text-label-sm transition-colors duration-state-change ease-state-change"
                    >
                      + Matéria
                    </button>
                  </div>
                  {matriz?.origem === 'auto' && (
                    <span className="rounded-full bg-offwhite dark:bg-charcoal border border-outline-light dark:border-outline-dark px-3 py-1 font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted">
                      Gerada automaticamente dos seus semestres
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}
        </section>
      )}

      {/* Painel Horas Complementares */}
      {abaAtiva === 'complementares' && <HorasComplementaresPanel />}

      {/* Modal de detalhe do Item da Matriz no mobile */}
      {modalDetalheMobileAberto && itemSelecionado && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex items-end justify-center bg-canvas/70"
          role="presentation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setModalDetalheMobileAberto(false);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Detalhes de ${itemSelecionado.item.nome}`}
            className="w-full max-w-md max-h-[85vh] overflow-y-auto p-gutter-sm pb-gutter-lg"
          >
            <CursoItemDetalhePanel
              resolvido={itemSelecionado}
              periodoTitulo={periodoTituloItemSelecionado}
              onSelecionarItem={handleSelecionarItemPorId}
              onPlanejarItem={(resolvido) => {
                setModalDetalheMobileAberto(false);
                setItemEmPlanejamentoId(resolvido.item.id);
              }}
              onMarcarConcluido={(item) => {
                setModalDetalheMobileAberto(false);
                setItemRetroativo(item);
              }}
              onEditarItem={abrirEditarItem}
              onExcluirItem={(item) => {
                setModalDetalheMobileAberto(false);
                void excluirItemMatriz(item.id);
              }}
              onFechar={() => setModalDetalheMobileAberto(false)}
            />
          </div>
        </div>
      )}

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
