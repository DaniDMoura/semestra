'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { motion } from 'motion/react';
import { useSemestra } from '@/context/SemestraProvider';
import { calcularProgressoCurso } from '@/domain/calculations';
import { formatarHoras } from '@/domain/formatters';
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
import { MaterialIcon } from './MaterialIcon';
import { MatrizItemModal } from './MatrizItemModal';
import { MatrizPeriodoModal } from './MatrizPeriodoModal';
import { MatrizRetroativaModal } from './MatrizRetroativaModal';

export type AbaCurso = 'grade' | 'complementares';

interface CursoViewProps {
  abaInicial?: AbaCurso;
}

export function CursoView({ abaInicial = 'grade' }: CursoViewProps) {
  const {
    state,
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
    const base = calcularProgressoCurso(state.curso, state.materias);
    const metaComplementares = state.curso?.metaHorasComplementares ?? 0;
    const horasComplementaresBrutas = state.atividadesComplementares.reduce(
      (acc, item) => acc + item.horas,
      0,
    );
    const horasComplementaresContabilizadas =
      metaComplementares > 0
        ? Math.min(horasComplementaresBrutas, metaComplementares)
        : 0;
    const horasConcluidas = base.horasConcluidas + horasComplementaresContabilizadas;
    const cargaHorariaTotal = base.cargaHorariaTotal;
    const horasFaltantes = Math.max(0, cargaHorariaTotal - horasConcluidas);
    const percentualConcluido =
      cargaHorariaTotal > 0
        ? Math.min(100, Math.max(0, Math.round((horasConcluidas / cargaHorariaTotal) * 100)))
        : 0;

    return {
      horasMaterias: base.horasConcluidas,
      horasComplementaresBrutas,
      horasComplementaresContabilizadas,
      metaComplementares,
      horasConcluidas,
      cargaHorariaTotal,
      horasFaltantes,
      percentualConcluido,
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
    setItemEmEdicao(item);
    setPeriodoPadraoItem(item.periodo);
    setOptativaPadraoItem(item.optativa);
    setModalItemAberto(true);
  }

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Cabeçalho da página + seletor segmentado */}
      <div className="flex flex-col gap-gutter-md lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-col gap-gutter-xs">
          <h1 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            Curso
          </h1>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {state.curso?.nome ?? 'Acompanhe sua Matriz Curricular e Horas Complementares'}
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Seções do Curso"
          className="inline-grid grid-cols-2 p-gutter-xs rounded bg-light-surface-container-high dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant self-start lg:self-auto"
        >
          <button
            type="button"
            role="tab"
            id="tab-grade-curricular"
            aria-selected={abaAtiva === 'grade'}
            aria-controls="panel-grade-curricular"
            onClick={() => setAbaAtiva('grade')}
            className={`px-gutter-md py-gutter-sm rounded-sm font-label text-label-sm transition-colors duration-state-change ${
              abaAtiva === 'grade'
                ? 'bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            Grade Curricular
          </button>
          <button
            type="button"
            role="tab"
            id="tab-horas-complementares"
            aria-selected={abaAtiva === 'complementares'}
            aria-controls="panel-horas-complementares"
            onClick={() => setAbaAtiva('complementares')}
            className={`px-gutter-md py-gutter-sm rounded-sm font-label text-label-sm transition-colors duration-state-change ${
              abaAtiva === 'complementares'
                ? 'bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            Horas Complementares
          </button>
        </div>
      </div>

      {/* Cabeçalho de Integralização */}
      <section
        aria-label="Integralização do Curso"
        className="rounded-md bg-navy text-on-navy p-gutter-xl flex flex-col gap-gutter-md border border-navy"
      >
        <div className="flex items-start justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <span className="font-label text-label-sm uppercase text-light-on-primary-container">
              Integralização
            </span>
            <div className="flex items-baseline gap-gutter-sm flex-wrap">
              <span className="font-metric tabular-nums text-metric-lg text-on-navy">
                {formatarHoras(resumoIntegralizacao.horasConcluidas)} /{' '}
                {formatarHoras(resumoIntegralizacao.cargaHorariaTotal)}
              </span>
              <span className="font-body text-body-sm text-light-on-primary-container">
                {formatarHoras(resumoIntegralizacao.horasMaterias)} matérias +{' '}
                {formatarHoras(resumoIntegralizacao.horasComplementaresContabilizadas)} compl.
              </span>
            </div>
          </div>

          <span className="font-metric tabular-nums text-headline-lg text-on-navy shrink-0">
            {resumoIntegralizacao.percentualConcluido}%
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Progresso de integralização do curso"
          aria-valuenow={resumoIntegralizacao.percentualConcluido}
          aria-valuemin={0}
          aria-valuemax={100}
          className="w-full h-2 rounded-full bg-on-navy/20 overflow-hidden"
        >
          <motion.div
            className="h-full rounded-full bg-light-on-primary-container"
            initial={{ width: 0 }}
            animate={{ width: `${resumoIntegralizacao.percentualConcluido}%` }}
            transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
          />
        </div>

        <div className="flex items-center justify-between text-body-sm text-light-on-primary-container">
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
          className="flex flex-col gap-gutter-lg"
        >
          {!possuiMatriz ? (
            <div className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col gap-gutter-xl">
              <div className="flex flex-col gap-gutter-sm">
                <div className="inline-flex items-center gap-gutter-xs self-start rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs">
                  <MaterialIcon name="auto_awesome" className="text-[14px] text-navy dark:text-dark-primary" />
                  <span className="font-label text-label-sm uppercase text-navy dark:text-dark-primary">
                    Grade não importada
                  </span>
                </div>

                <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                  Importe sua matriz em segundos
                </h2>
                <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Envie o PDF da ementa ou do histórico no seu chatbot de IA favorito com nosso
                  prompt pronto e organize todos os períodos e pré-requisitos localmente.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-gutter-sm">
                <Link
                  href="/curso/importar"
                  className="inline-flex items-center justify-center gap-gutter-xs rounded bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary px-gutter-lg py-gutter-md font-label text-label-lg hover:bg-light-primary transition-colors duration-state-change"
                >
                  <MaterialIcon name="auto_awesome" className="text-[18px]" />
                  <span>Importar matriz com IA</span>
                </Link>
                <button
                  type="button"
                  onClick={iniciarMatrizManual}
                  className="inline-flex items-center justify-center gap-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-lg py-gutter-md font-label text-label-lg text-navy dark:text-dark-primary hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
                >
                  <MaterialIcon name="add" className="text-[18px]" />
                  <span>Adicionar períodos manualmente</span>
                </button>
              </div>

              <div className="border-t border-light-outline-variant dark:border-dark-outline-variant pt-gutter-lg flex flex-col gap-gutter-sm">
                <span className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Como funciona
                </span>
                <ol className="grid grid-cols-1 lg:grid-cols-3 gap-gutter-md">
                  <li className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md flex items-start gap-gutter-sm">
                    <span className="font-metric tabular-nums text-label-sm text-navy dark:text-dark-primary">
                      01
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                      Copie o prompt e envie o PDF da grade ou histórico no chatbot
                    </span>
                  </li>
                  <li className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md flex items-start gap-gutter-sm">
                    <span className="font-metric tabular-nums text-label-sm text-navy dark:text-dark-primary">
                      02
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                      A IA separa os períodos, cargas horárias e pré-requisitos
                    </span>
                  </li>
                  <li className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md flex items-start gap-gutter-sm">
                    <span className="font-metric tabular-nums text-label-sm text-navy dark:text-dark-primary">
                      03
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">
                      Cole o JSON aqui e acompanhe seu progresso período a período
                    </span>
                  </li>
                </ol>
              </div>
            </div>
          ) : (
            <div className="flex flex-col gap-gutter-lg">
              {/* Barra de ações da Matriz Curricular */}
              <div className="flex flex-wrap items-center justify-between gap-gutter-sm">
                <div className="flex items-center gap-gutter-sm">
                  {matriz?.origem === 'auto' && (
                    <span className="rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Gerada automaticamente dos seus semestres
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <button
                    type="button"
                    onClick={abrirNovoPeriodo}
                    className="inline-flex items-center gap-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-label text-label-sm text-navy dark:text-dark-primary hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
                  >
                    + Período
                  </button>
                  <button
                    type="button"
                    onClick={() => abrirNovoItem(matriz?.periodos[0]?.numero ?? null, false)}
                    className="inline-flex items-center gap-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-label text-label-sm text-navy dark:text-dark-primary hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
                  >
                    + Matéria
                  </button>
                  <Link
                    href="/curso/importar"
                    className="inline-flex items-center gap-gutter-xs rounded bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary px-gutter-md py-gutter-sm font-label text-label-sm hover:bg-light-primary transition-colors duration-state-change"
                  >
                    <MaterialIcon name="auto_awesome" className="text-[16px]" />
                    <span>Importar com IA</span>
                  </Link>
                </div>
              </div>

              {/* Pílulas de filtro por status */}
              <CursoFiltroPills filtroAtivo={filtroStatus} onSelecionar={selecionarFiltro} />

              {/* Lista/Grid de Períodos colapsáveis + Optativas */}
              {filtroSemResultados ? (
                <div className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col items-start gap-gutter-sm">
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    Nenhuma matéria encontrada para este filtro.
                  </p>
                  <button
                    type="button"
                    onClick={() => selecionarFiltro('todas')}
                    className="font-label text-label-sm text-navy dark:text-dark-primary underline"
                  >
                    Mostrar todas as matérias
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-gutter-lg items-start">
                  {periodosVisiveis.map((entry) => (
                    <CursoPeriodoCard
                      key={entry.chave}
                      titulo={entry.titulo}
                      periodoNumero={entry.periodo.numero}
                      itens={entry.itensVisiveis}
                      resumo={entry.resumo}
                      expandido={!periodosColapsados[entry.chave]}
                      onAlternar={() => alternarPeriodo(entry.chave)}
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

      {/* Painel Horas Complementares (Casca) */}
      {abaAtiva === 'complementares' && (
        <section
          id="panel-horas-complementares"
          role="tabpanel"
          aria-labelledby="tab-horas-complementares"
          className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col gap-gutter-md"
        >
          <div className="flex items-center justify-between gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
                Horas Complementares
              </h2>
              <span className="font-metric tabular-nums text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {formatarHoras(resumoIntegralizacao.horasComplementaresBrutas)} /{' '}
                {formatarHoras(resumoIntegralizacao.metaComplementares)}
              </span>
            </div>
            <Link
              href="/ajustes"
              className="font-label text-label-sm text-navy dark:text-dark-primary underline"
            >
              Editar meta
            </Link>
          </div>

          {state.atividadesComplementares.length === 0 ? (
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Nenhuma atividade complementar registrada ainda.
            </p>
          ) : (
            <ul className="flex flex-col gap-gutter-sm">
              {state.atividadesComplementares.map((atividade) => (
                <li
                  key={atividade.id}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md flex items-center justify-between gap-gutter-sm"
                >
                  <div className="flex flex-col min-w-0">
                    <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface truncate">
                      {atividade.titulo}
                    </span>
                    <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {atividade.categoria}
                    </span>
                  </div>
                  <span className="font-metric tabular-nums text-metric-sm text-navy dark:text-dark-primary shrink-0">
                    {formatarHoras(atividade.horas)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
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
