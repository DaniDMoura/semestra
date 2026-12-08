'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { useSemestra } from '@/context/SemestraProvider';
import { calcularProgressoComplementares } from '@/domain/calculations';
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

  const atividadesOrdenadas = useMemo(() => {
    return [...state.atividadesComplementares].sort((a, b) => {
      const dataA = a.data ?? '';
      const dataB = b.data ?? '';
      if (dataA !== dataB) return dataB.localeCompare(dataA);
      return b.criadoEm.localeCompare(a.criadoEm);
    });
  }, [state.atividadesComplementares]);

  const atividadesFiltradas = useMemo(() => {
    if (categoriaSelecionada === 'Todas') return atividadesOrdenadas;
    return atividadesOrdenadas.filter((item) => item.categoria === categoriaSelecionada);
  }, [atividadesOrdenadas, categoriaSelecionada]);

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
      {/* Coluna Esquerda / Topo: Card da Meta + CTA */}
      <div className="lg:col-span-5 flex flex-col gap-gutter-md">
        <section
          aria-label="Resumo de horas complementares"
          className="rounded-md bg-navy text-on-navy p-gutter-xl flex flex-col gap-gutter-md border border-navy"
        >
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-sm uppercase text-light-on-primary-container">
              Meta de horas complementares
            </span>
            <button
              type="button"
              onClick={abrirEdicaoMeta}
              className="font-label text-label-sm text-light-on-primary-container hover:underline shrink-0"
            >
              Editar meta
            </button>
          </div>

          <div className="flex items-center justify-between gap-gutter-sm">
            <div className="flex items-baseline gap-gutter-xs">
              <span className="font-metric tabular-nums text-headline-lg text-on-navy">
                {formatarHoras(progresso.horasRegistradas)}
              </span>
              <span className="font-metric tabular-nums text-metric-sm text-light-on-primary-container">
                / {formatarHoras(progresso.metaHoras)}
              </span>
            </div>

            <span className="rounded-full bg-light-on-primary-container text-navy px-gutter-sm py-gutter-xs font-label text-label-sm shrink-0">
              {progresso.percentualConcluido}%
            </span>
          </div>

          <div
            role="progressbar"
            aria-label="Progresso de horas complementares"
            aria-valuenow={progresso.percentualConcluido}
            aria-valuemin={0}
            aria-valuemax={100}
            className="w-full h-2 rounded-full bg-on-navy/20 overflow-hidden"
          >
            <motion.div
              className="h-full rounded-full bg-light-on-primary-container"
              initial={{ width: 0 }}
              animate={{ width: `${progresso.percentualConcluido}%` }}
              transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
            />
          </div>

          <p className="font-body text-body-sm text-light-on-primary-container">{textoResumoMeta}</p>

          {editandoMeta && (
            <form
              onSubmit={handleSalvarMeta}
              className="border-t border-on-navy/20 pt-gutter-md flex flex-col gap-gutter-sm"
            >
              <label
                htmlFor="curso-editar-meta-comp"
                className="font-label text-label-sm uppercase text-light-on-primary-container"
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
                  className="w-full rounded border border-on-navy/30 bg-on-navy/10 px-gutter-md py-gutter-xs font-metric tabular-nums text-body-md text-on-navy focus:outline-none focus:border-on-navy"
                />
                <button
                  type="submit"
                  disabled={salvandoMeta}
                  className="rounded bg-light-on-primary-container text-navy px-gutter-md py-gutter-xs font-label text-label-sm shrink-0 hover:opacity-90 transition-opacity duration-state-change"
                >
                  Salvar meta
                </button>
                <button
                  type="button"
                  onClick={() => setEditandoMeta(false)}
                  disabled={salvandoMeta}
                  className="rounded border border-on-navy/30 px-gutter-md py-gutter-xs font-label text-label-sm text-on-navy shrink-0 hover:bg-on-navy/10 transition-colors duration-state-change"
                >
                  Cancelar
                </button>
              </div>
              {erroMeta && (
                <p role="alert" className="font-body text-body-sm text-dark-error">
                  {erroMeta}
                </p>
              )}
            </form>
          )}
        </section>

        <button
          type="button"
          onClick={abrirNovaAtividade}
          className="w-full inline-flex items-center justify-center gap-gutter-xs rounded-full bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary py-gutter-md px-gutter-xl font-label text-label-lg hover:bg-light-primary transition-colors duration-state-change"
        >
          <MaterialIcon name="add" className="text-[18px]" />
          <span>Registrar atividade</span>
        </button>
      </div>

      {/* Coluna Direita / Abaixo: Filtros e Lista de Atividades */}
      <div className="lg:col-span-7 flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
            Atividades registradas · {atividadesOrdenadas.length}{' '}
            {atividadesOrdenadas.length === 1 ? 'item' : 'itens'}
          </h2>
        </div>

        <div
          role="group"
          aria-label="Filtrar atividades por categoria"
          className="flex items-center gap-gutter-xs flex-wrap"
        >
          {(['Todas', ...CATEGORIAS_ATIVIDADE_COMPLEMENTAR] as FiltroCategoria[]).map((cat) => {
            const ativo = categoriaSelecionada === cat;
            return (
              <button
                key={cat}
                type="button"
                aria-pressed={ativo}
                onClick={() => setCategoriaSelecionada(cat)}
                className={`rounded-full px-gutter-md py-gutter-xs font-label text-label-sm border transition-colors duration-state-change ${
                  ativo
                    ? 'bg-navy text-on-navy border-navy dark:bg-dark-primary dark:text-dark-on-primary dark:border-dark-primary'
                    : 'bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface-variant dark:text-dark-on-surface-variant border-light-outline-variant dark:border-dark-outline-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
                }`}
              >
                {cat}
              </button>
            );
          })}
        </div>

        {atividadesOrdenadas.length === 0 ? (
          <div className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl">
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Nenhuma atividade complementar registrada ainda.
            </p>
          </div>
        ) : atividadesFiltradas.length === 0 ? (
          <div className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl">
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Nenhuma atividade registrada na categoria {categoriaSelecionada}.
            </p>
          </div>
        ) : (
          <ul className="flex flex-col gap-gutter-sm">
            {atividadesFiltradas.map((atividade) => {
              const urlCertificado = atividade.linkCertificado
                ? normalizarUrlExterna(atividade.linkCertificado)
                : null;
              return (
                <li
                  key={atividade.id}
                  className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-sm"
                >
                  <div className="flex items-start justify-between gap-gutter-md">
                    <div className="flex flex-col gap-gutter-xs min-w-0">
                      <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                        {atividade.titulo}
                      </span>
                      <div className="flex items-center gap-gutter-sm flex-wrap">
                        <span className="rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container px-gutter-sm py-gutter-xs font-label text-label-sm">
                          {atividade.categoria}
                        </span>
                        {atividade.data && (
                          <span className="font-metric tabular-nums text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                            {formatarDataDDMMYYYY(atividade.data)}
                          </span>
                        )}
                        {urlCertificado && (
                          <a
                            href={urlCertificado}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-gutter-xs font-label text-label-sm text-navy dark:text-dark-primary underline"
                          >
                            <MaterialIcon name="open_in_new" className="text-[14px]" />
                            <span>Certificado</span>
                          </a>
                        )}
                      </div>
                    </div>

                    <span className="font-metric tabular-nums text-metric-lg text-navy dark:text-dark-primary shrink-0">
                      {formatarHoras(atividade.horas)}
                    </span>
                  </div>

                  {atividade.observacao && (
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      {atividade.observacao}
                    </p>
                  )}

                  <div className="flex items-center justify-end gap-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant pt-gutter-sm">
                    <button
                      type="button"
                      onClick={() => abrirEdicaoAtividade(atividade)}
                      aria-label={`Editar ${atividade.titulo}`}
                      className="inline-flex items-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-navy dark:hover:text-dark-primary transition-colors duration-state-change"
                    >
                      <MaterialIcon name="edit" className="text-[16px]" />
                      <span>Editar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleExcluirAtividade(atividade.id)}
                      aria-label={`Excluir ${atividade.titulo}`}
                      className="inline-flex items-center gap-gutter-xs rounded px-gutter-sm py-gutter-xs font-label text-label-sm text-light-error dark:text-dark-error hover:underline transition-colors duration-state-change"
                    >
                      <MaterialIcon name="delete" className="text-[16px]" />
                      <span>Excluir</span>
                    </button>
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
      />
    </section>
  );
}
