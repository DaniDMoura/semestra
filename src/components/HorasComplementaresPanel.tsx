'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { useSemestra } from '@/context/SemestraProvider';
import { calcularProgressoComplementares, calcularProgressoCurso } from '@/domain/calculations';
import { formatarDataDDMMYYYY, formatarHoras } from '@/domain/formatters';
import {
  AtividadeComplementar,
  AtividadeComplementarInput,
  CATEGORIAS_ATIVIDADE_COMPLEMENTAR,
  CategoriaAtividadeComplementar,
} from '@/domain/types';
import { AtividadeComplementarModal } from './AtividadeComplementarModal';
import { MaterialIcon } from './MaterialIcon';

type FiltroCategoria = 'Todas' | CategoriaAtividadeComplementar;

function normalizarUrlExterna(url: string): string | null {
  const limpa = url.trim();
  if (!limpa) return null;
  if (/^https?:\/\//i.test(limpa)) return limpa;
  return `https://${limpa}`;
}

export function HorasComplementaresPanel() {
  const {
    state,
    atualizarMetaHorasComplementares,
    criarAtividadeComplementar,
    atualizarAtividadeComplementar,
    excluirAtividadeComplementar,
  } = useSemestra();

  const [categoriaSelecionada, setCategoriaSelecionada] = useState<FiltroCategoria>('Todas');
  const [termoBusca, setTermoBusca] = useState('');
  const [modalAberto, setModalAberto] = useState(false);
  const [atividadeEditando, setAtividadeEditando] = useState<AtividadeComplementar | null>(null);

  const [editandoMeta, setEditandoMeta] = useState(false);
  const [metaInput, setMetaInput] = useState(String(state.curso?.metaHorasComplementares ?? 0));
  const [erroMeta, setErroMeta] = useState<string | null>(null);
  const [salvandoMeta, setSalvandoMeta] = useState(false);

  const progresso = useMemo(
    () => calcularProgressoComplementares(state.curso, state.atividadesComplementares),
    [state.curso, state.atividadesComplementares],
  );

  const progressoCurso = useMemo(
    () => calcularProgressoCurso(state.curso, state.materias, state.atividadesComplementares),
    [state.curso, state.materias, state.atividadesComplementares],
  );

  const atividadesOrdenadas = useMemo(() => {
    return [...state.atividadesComplementares].sort((a, b) => {
      const dataA = a.data ?? '';
      const dataB = b.data ?? '';
      if (dataA !== dataB) return dataB.localeCompare(dataA);
      return b.criadoEm.localeCompare(a.criadoEm);
    });
  }, [state.atividadesComplementares]);

  const atividadesFiltradas = useMemo(() => {
    const busca = termoBusca.trim().toLowerCase();
    return atividadesOrdenadas.filter((item) => {
      if (categoriaSelecionada !== 'Todas' && item.categoria !== categoriaSelecionada) {
        return false;
      }
      if (!busca) return true;
      const titulo = item.titulo.toLowerCase();
      const obs = (item.observacao ?? '').toLowerCase();
      return titulo.includes(busca) || obs.includes(busca);
    });
  }, [atividadesOrdenadas, categoriaSelecionada, termoBusca]);

  function abrirEdicaoMeta() {
    setMetaInput(String(state.curso?.metaHorasComplementares ?? 0));
    setErroMeta(null);
    setEditandoMeta(true);
  }

  async function handleSalvarMeta(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErroMeta(null);
    const valor = Number(metaInput === '' ? 0 : metaInput);
    if (!Number.isFinite(valor) || valor < 0) {
      setErroMeta('Informe uma meta maior ou igual a zero.');
      return;
    }
    setSalvandoMeta(true);
    try {
      await atualizarMetaHorasComplementares(valor);
      setEditandoMeta(false);
    } catch (err) {
      setErroMeta(err instanceof Error ? err.message : 'Não foi possível salvar a meta.');
    } finally {
      setSalvandoMeta(false);
    }
  }

  function abrirNovaAtividade() {
    setAtividadeEditando(null);
    setModalAberto(true);
  }

  function abrirEdicaoAtividade(atividade: AtividadeComplementar) {
    setAtividadeEditando(atividade);
    setModalAberto(true);
  }

  async function handleSalvarAtividade(input: AtividadeComplementarInput, atividadeId?: string) {
    if (atividadeId) {
      await atualizarAtividadeComplementar(atividadeId, input);
    } else {
      await criarAtividadeComplementar(input);
    }
  }

  async function handleExcluirAtividade(atividadeId: string) {
    await excluirAtividadeComplementar(atividadeId);
  }

  const textoResumoMeta = useMemo(() => {
    if (progresso.metaHoras === 0) {
      return 'Defina uma meta para somar horas complementares ao progresso total do curso.';
    }
    if (progresso.metaAtingida) {
      if (progresso.horasExcedentes > 0) {
        return `Meta atingida (+${formatarHoras(progresso.horasExcedentes)} excedentes) · teto de ${formatarHoras(progresso.metaHoras)} no progresso do curso`;
      }
      return 'Meta atingida · somadas ao progresso total do curso';
    }
    return `Faltam ${formatarHoras(progresso.horasFaltantes)} · somadas ao progresso total do curso`;
  }, [progresso]);

  return (
    <section
      id="panel-horas-complementares"
      role="tabpanel"
      aria-labelledby="tab-horas-complementares"
      className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start"
    >
      {/* Coluna Esquerda / Topo: Hero Card da Meta + Impacto + CTA */}
      <aside className="lg:col-span-4 flex flex-col gap-gutter-md">
        <section
          aria-label="Resumo de horas complementares"
          className="rounded-2xl bg-navy text-on-navy p-gutter-lg flex flex-col gap-gutter-sm"
        >
          <div className="grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1">
            <span className="font-label text-label-sm text-blue-light order-1">
              meta de horas complementares
            </span>
            <span className="justify-self-end rounded-full bg-blue-tint text-navy px-2.5 py-0.5 font-metric tabular-nums text-label-sm shrink-0 order-2 lg:order-4">
              {progresso.percentualConcluido}%
            </span>
            <div className="flex items-baseline gap-1.5 pt-1 order-3">
              <span className="font-metric tabular-nums text-metric-xl-mobile lg:text-metric-xl text-on-navy">
                {formatarHoras(progresso.horasRegistradas)}
              </span>
              <span className="font-metric tabular-nums text-metric-sm text-blue-light">
                / {formatarHoras(progresso.metaHoras)}
              </span>
            </div>
            <button
              type="button"
              onClick={abrirEdicaoMeta}
              className="justify-self-end font-label text-label-sm text-blue-tint hover:underline shrink-0 order-4 lg:order-2"
            >
              editar meta
            </button>
          </div>

          <div
            role="progressbar"
            aria-label="Progresso de horas complementares"
            aria-valuenow={progresso.percentualConcluido}
            aria-valuemin={0}
            aria-valuemax={100}
            className="w-full h-2 rounded-full bg-blue-deep overflow-hidden"
          >
            <motion.div
              className="h-full rounded-full bg-blue-tint"
              initial={{ width: 0 }}
              animate={{ width: `${progresso.percentualConcluido}%` }}
              transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
            />
          </div>

          <p className="font-body text-body-sm text-blue-light">{textoResumoMeta}</p>

          {progresso.metaHoras === 0 && !editandoMeta && (
            <div className="rounded-xl bg-blue-deep p-gutter-md flex flex-col gap-gutter-sm">
              <p className="font-body text-body-sm text-blue-tint">
                Meta em 0h: atividades cadastradas só entram na integralização do curso depois que
                você informar a meta exigida.
              </p>
              <button
                type="button"
                onClick={abrirEdicaoMeta}
                className="self-start rounded-full bg-offwhite text-on-offwhite px-4 py-2 font-label text-label-sm hover:bg-white transition-colors duration-state-change ease-state-change"
              >
                Definir meta
              </button>
            </div>
          )}

          {editandoMeta && (
            <form
              onSubmit={handleSalvarMeta}
              className="border-t border-blue-mid pt-gutter-md flex flex-col gap-gutter-sm"
            >
              <label
                htmlFor="curso-editar-meta-comp"
                className="font-label text-label-sm text-blue-light"
              >
                Meta de horas complementares (h)
              </label>
              <div className="flex items-center gap-gutter-sm">
                <input
                  id="curso-editar-meta-comp"
                  type="number"
                  min={0}
                  required
                  value={metaInput}
                  onChange={(e) => setMetaInput(e.target.value)}
                  className="w-full rounded-xl border border-blue-mid bg-blue-deep px-gutter-md py-gutter-xs font-metric tabular-nums text-body-md text-on-navy focus:outline-none focus:border-blue-tint"
                />
                <button
                  type="submit"
                  disabled={salvandoMeta}
                  className="rounded-full bg-offwhite text-on-offwhite px-gutter-md py-gutter-xs font-label text-label-sm shrink-0 hover:bg-white transition-colors duration-state-change ease-state-change"
                >
                  Salvar meta
                </button>
                <button
                  type="button"
                  onClick={() => setEditandoMeta(false)}
                  disabled={salvandoMeta}
                  className="rounded-full border border-blue-mid px-gutter-md py-gutter-xs font-label text-label-sm text-blue-light shrink-0 hover:bg-blue-mid transition-colors duration-state-change ease-state-change"
                >
                  Cancelar
                </button>
              </div>
              {erroMeta && (
                <p role="alert" className="font-body text-body-sm text-danger">
                  {erroMeta}
                </p>
              )}
            </form>
          )}
        </section>

        {/* Card compacto de impacto no curso */}
        <section className="hidden lg:flex rounded-2xl bg-white border border-outline-light dark:bg-charcoal dark:border-outline-dark p-gutter-lg flex-col gap-1.5">
          <h2 className="font-title text-title-md text-on-offwhite dark:text-on-charcoal">
            impacto no curso
          </h2>
          <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
            {progresso.metaHoras > 0
              ? `até ${formatarHoras(progresso.metaHoras)} complementares somam ao progresso total (${formatarHoras(progressoCurso.horasMaterias)} matérias + ${formatarHoras(progressoCurso.horasComplementaresContabilizadas)} complementares).`
              : 'defina uma meta para que suas horas registradas somem na integralização do curso.'}
          </p>
        </section>

        {/* CTA primário */}
        <button
          type="button"
          onClick={abrirNovaAtividade}
          className="w-full inline-flex items-center justify-center gap-gutter-xs rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite py-3.5 px-6 font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change"
        >
          <MaterialIcon name="add" className="text-[18px]" />
          <span>registrar atividade</span>
        </button>
      </aside>

      {/* Coluna Direita / Abaixo: Filtros e Lista de Atividades */}
      <div className="lg:col-span-8 flex flex-col gap-gutter-md min-w-0">
        <header className="flex items-center justify-between gap-gutter-sm px-1">
          <h2 className="font-title text-title-md text-on-offwhite dark:text-on-canvas">
            atividades registradas · {atividadesOrdenadas.length}{' '}
            {atividadesOrdenadas.length === 1 ? 'item' : 'itens'}
          </h2>
        </header>

        <div className="flex flex-col lg:flex-row lg:items-center gap-gutter-sm">
          <div className="hidden lg:flex items-center gap-2 flex-1 min-w-0 rounded-full bg-white border border-outline-light dark:bg-charcoal dark:border-outline-dark px-3.5 py-1.5">
            <MaterialIcon
              name="search"
              className="text-[16px] text-offwhite-muted dark:text-on-canvas-muted shrink-0"
            />
            <input
              type="search"
              value={termoBusca}
              onChange={(e) => setTermoBusca(e.target.value)}
              placeholder="buscar atividade..."
              aria-label="Buscar atividade complementar"
              className="w-full bg-transparent font-body text-body-sm text-on-offwhite dark:text-on-charcoal placeholder:text-offwhite-muted dark:placeholder:text-on-canvas-muted focus:outline-none"
            />
          </div>

          <div
            role="group"
            aria-label="Filtrar atividades por categoria"
            className="flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:flex-wrap lg:overflow-visible"
          >
            {(['Todas', ...CATEGORIAS_ATIVIDADE_COMPLEMENTAR] as FiltroCategoria[]).map((cat) => {
              const ativo = categoriaSelecionada === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={ativo}
                  onClick={() => setCategoriaSelecionada(cat)}
                  className={`shrink-0 rounded-full px-3 py-1.5 font-label text-label-sm lowercase transition-colors duration-state-change ease-state-change ${
                    ativo
                      ? 'bg-navy text-on-navy dark:bg-blue-tint dark:text-navy'
                      : 'bg-white border border-outline-light text-offwhite-muted hover:text-on-offwhite dark:bg-charcoal dark:border-outline-dark dark:text-on-canvas-muted dark:hover:text-on-canvas'
                  }`}
                >
                  {cat}
                </button>
              );
            })}
          </div>
        </div>

        {atividadesOrdenadas.length === 0 ? (
          <div className="rounded-2xl bg-white border border-outline-light dark:bg-charcoal dark:border-outline-dark p-gutter-xl flex flex-col gap-gutter-sm">
            <h3 className="font-title text-title-md text-on-offwhite dark:text-on-charcoal">
              Nenhuma atividade complementar registrada ainda.
            </h3>
            <p className="font-body text-body-md text-offwhite-muted dark:text-on-canvas-muted">
              Registre extensão, monitoria, iniciação científica, eventos ou cursos livres. Cada
              hora registrada conta imediatamente para sua meta.
            </p>
          </div>
        ) : atividadesFiltradas.length === 0 ? (
          <div className="rounded-2xl bg-white border border-outline-light dark:bg-charcoal dark:border-outline-dark p-gutter-xl flex flex-col items-start gap-gutter-sm">
            <p className="font-body text-body-md text-offwhite-muted dark:text-on-canvas-muted">
              {termoBusca.trim()
                ? 'Nenhuma atividade encontrada para a busca informada.'
                : `Nenhuma atividade registrada na categoria ${categoriaSelecionada}.`}
            </p>
            <button
              type="button"
              onClick={() => {
                setCategoriaSelecionada('Todas');
                setTermoBusca('');
              }}
              className="font-label text-label-sm text-navy dark:text-blue-tint underline"
            >
              Mostrar todas as categorias
            </button>
          </div>
        ) : (
          <ul
            aria-label="Atividades complementares registradas"
            className="grid grid-cols-2 gap-gutter-sm"
          >
            {atividadesFiltradas.map((atividade) => {
              const urlComprovante = atividade.linkCertificado
                ? normalizarUrlExterna(atividade.linkCertificado)
                : null;
              return (
                <li
                  key={atividade.id}
                  onClick={() => abrirEdicaoAtividade(atividade)}
                  className="cursor-pointer rounded-2xl bg-white border border-outline-light dark:bg-charcoal dark:border-outline-dark p-gutter-md lg:p-gutter-lg flex flex-col justify-between gap-gutter-sm hover:border-navy/40 dark:hover:border-blue-mid transition-colors duration-state-change ease-state-change"
                >
                  <div className="flex flex-col gap-gutter-sm">
                    <div className="flex items-center justify-between gap-gutter-xs">
                      <span className="rounded-full bg-blue-tint text-navy dark:bg-blue-deep dark:text-blue-tint px-2.5 py-0.5 font-label text-label-sm truncate">
                        {atividade.categoria}
                      </span>
                      <span className="font-metric tabular-nums text-metric-md lg:text-metric-lg text-navy dark:text-blue-tint shrink-0">
                        {formatarHoras(atividade.horas)}
                      </span>
                    </div>

                    <div className="flex flex-col gap-1 min-w-0">
                      <span className="font-title text-title-sm lg:text-title-md text-on-offwhite dark:text-on-charcoal">
                        {atividade.titulo}
                      </span>
                      {atividade.observacao && (
                        <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted line-clamp-2">
                          {atividade.observacao}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-gutter-xs pt-1">
                    <div className="flex items-center gap-1.5 min-w-0">
                      {atividade.data && (
                        <span className="font-metric tabular-nums text-body-sm text-offwhite-muted dark:text-on-canvas-muted truncate">
                          {formatarDataDDMMYYYY(atividade.data)}
                        </span>
                      )}
                      {urlComprovante && (
                        <a
                          href={urlComprovante}
                          target="_blank"
                          rel="noopener noreferrer"
                          aria-label="Abrir comprovante"
                          title="Abrir comprovante"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center justify-center text-navy dark:text-blue-light hover:text-blue-mid dark:hover:text-blue-tint transition-colors duration-state-change ease-state-change shrink-0"
                        >
                          <MaterialIcon name="open_in_new" className="text-[14px]" />
                        </a>
                      )}
                    </div>

                    <div className="hidden lg:flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          abrirEdicaoAtividade(atividade);
                        }}
                        aria-label={`Editar ${atividade.titulo}`}
                        title="Editar atividade"
                        className="w-7 h-7 rounded-full bg-offwhite dark:bg-charcoal-elevated text-offwhite-muted dark:text-on-canvas-muted flex items-center justify-center hover:text-navy dark:hover:text-on-canvas transition-colors duration-state-change ease-state-change"
                      >
                        <MaterialIcon name="edit" className="text-[15px]" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          void handleExcluirAtividade(atividade.id);
                        }}
                        aria-label={`Excluir ${atividade.titulo}`}
                        title="Excluir atividade"
                        className="w-7 h-7 rounded-full bg-offwhite dark:bg-charcoal-elevated text-offwhite-muted dark:text-on-canvas-muted flex items-center justify-center hover:bg-light-error-container dark:hover:bg-dark-error-container hover:text-light-on-error-container dark:hover:text-dark-on-error-container transition-colors duration-state-change ease-state-change"
                      >
                        <MaterialIcon name="delete" className="text-[15px]" />
                      </button>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <AtividadeComplementarModal
        aberto={modalAberto}
        atividadeEditando={atividadeEditando}
        onFechar={() => {
          setModalAberto(false);
          setAtividadeEditando(null);
        }}
        onSalvar={handleSalvarAtividade}
        onExcluir={handleExcluirAtividade}
      />
    </section>
  );
}
