'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { useSemestra } from '@/context/SemestraProvider';
import { Avaliacao, Materia, REGRAS_APROVACAO_PADRAO, Trabalho } from '@/domain/types';
import {
  calcularNotaAvaliacao,
  calcularSomaTrabalhosVinculados,
  ResultadoSimuladorVS,
  simularNotaNecessaria,
  simularNotaVS,
} from '@/domain/notas';
import { formatarDataDDMM, formatarNotaPtBr, formatarPrazoRelativo } from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';

interface MateriaNotasTabProps {
  materia: Materia;
  dataReferencia?: Date;
}

const SURFACE_TRANSITION = {
  duration: 0.18,
  ease: [0.2, 0, 0, 1] as const,
};

const INPUT_CLASS =
  'rounded-xl border border-outline-light dark:border-outline-dark bg-canvas-light dark:bg-canvas px-gutter-md py-2.5 font-body text-body-md text-on-offwhite dark:text-on-charcoal focus:border-navy dark:focus:border-blue-light focus:outline-none transition-colors duration-state-change ease-state-change';

const INPUT_METRIC_CLASS =
  'rounded-xl border border-outline-light dark:border-outline-dark bg-canvas-light dark:bg-canvas px-gutter-md py-2.5 font-metric text-metric-sm tabular-nums text-on-offwhite dark:text-on-charcoal focus:border-navy dark:focus:border-blue-light focus:outline-none transition-colors duration-state-change ease-state-change';

const LABEL_CLASS = 'font-label text-label-sm text-navy dark:text-blue-light';

function parseNotaOpcional(raw: string): number | null {
  const limpo = raw.trim().replace(',', '.');
  if (!limpo) return null;
  const num = Number(limpo);
  if (Number.isNaN(num) || num < 0) return null;
  return num;
}

function formatarInputNota(valor: number | null | undefined): string {
  if (valor === undefined || valor === null) return '';
  return formatarNotaPtBr(valor, 1);
}

export function MateriaNotasTab({ materia, dataReferencia }: MateriaNotasTabProps) {
  const {
    state,
    salvarAvaliacao,
    excluirAvaliacao,
    salvarTrabalho,
    excluirTrabalho,
    definirVR,
    definirVS,
  } = useSemestra();

  const regras = state.curso?.regrasAprovacao ?? REGRAS_APROVACAO_PADRAO;
  const ponderada = materia.modoMedia === 'ponderada';
  const refData = useMemo(() => dataReferencia ?? new Date(), [dataReferencia]);

  // Item expandido ao tocar (substitui botões repetidos em todas as linhas)
  const [avExpandidaId, setAvExpandidaId] = useState<string | null>(null);
  const [trabExpandidoId, setTrabExpandidoId] = useState<string | null>(null);

  // Formulário de Avaliação
  const [mostrarFormAv, setMostrarFormAv] = useState(false);
  const [editandoAvId, setEditandoAvId] = useState<string | null>(null);
  const [avTitulo, setAvTitulo] = useState('');
  const [avData, setAvData] = useState('');
  const [avPeso, setAvPeso] = useState('50');
  const [avNota, setAvNota] = useState('');
  const [avNotaMax, setAvNotaMax] = useState('10');

  // Formulário de Trabalho
  const [mostrarFormTrab, setMostrarFormTrab] = useState(false);
  const [editandoTrabId, setEditandoTrabId] = useState<string | null>(null);
  const [trabTitulo, setTrabTitulo] = useState('');
  const [trabData, setTrabData] = useState('');
  const [trabVinculoId, setTrabVinculoId] = useState('');
  const [trabPeso, setTrabPeso] = useState('20');
  const [trabNota, setTrabNota] = useState('');
  const [trabNotaMax, setTrabNotaMax] = useState('10');

  // VR
  const [vrNotaInput, setVrNotaInput] = useState(() => formatarInputNota(materia.vr?.nota));
  const [vrDataInput, setVrDataInput] = useState(() => materia.vr?.data ?? '');

  useEffect(() => {
    setVrNotaInput(formatarInputNota(materia.vr?.nota));
    setVrDataInput(materia.vr?.data ?? '');
  }, [materia.vr?.avaliacaoSubstituidaId, materia.vr?.nota, materia.vr?.data]);

  // VS
  const [vsNotaInput, setVsNotaInput] = useState(() => formatarInputNota(materia.vs?.nota));
  const [simulacaoVS, setSimulacaoVS] = useState<ResultadoSimuladorVS | null>(null);

  useEffect(() => {
    setVsNotaInput(formatarInputNota(materia.vs?.nota));
  }, [materia.vs?.nota]);

  const pesoTotal = useMemo(() => {
    if (!ponderada) return null;
    const somaAv = materia.avaliacoes.reduce((acc, a) => acc + (a.peso ?? 0), 0);
    const somaTrabInd = materia.trabalhos
      .filter((t) => !t.avaliacaoVinculadaId)
      .reduce((acc, t) => acc + (t.peso ?? 0), 0);
    return somaAv + somaTrabInd;
  }, [ponderada, materia.avaliacoes, materia.trabalhos]);

  const simulador = useMemo(() => simularNotaNecessaria(materia, regras), [materia, regras]);

  function abrirNovaAvaliacao() {
    setEditandoAvId(null);
    setAvTitulo('');
    setAvData('');
    setAvPeso('50');
    setAvNota('');
    setAvNotaMax('10');
    setMostrarFormAv(true);
  }

  function abrirEditarAvaliacao(av: Avaliacao) {
    setEditandoAvId(av.id);
    setAvTitulo(av.titulo);
    setAvData(av.data ?? '');
    setAvPeso(av.peso !== undefined ? String(av.peso) : '50');
    setAvNota(formatarInputNota(av.nota));
    setAvNotaMax(String(av.notaMax));
    setMostrarFormAv(true);
  }

  async function handleSalvarAvaliacao(e: React.FormEvent) {
    e.preventDefault();
    if (!avTitulo.trim()) return;
    const notaMaxNum = Number(avNotaMax.replace(',', '.')) || 10;
    const pesoNum = ponderada ? Number(avPeso.replace(',', '.')) || 0 : undefined;

    await salvarAvaliacao(
      materia.id,
      {
        titulo: avTitulo.trim(),
        data: avData || undefined,
        peso: pesoNum,
        notaMax: notaMaxNum,
        nota: parseNotaOpcional(avNota),
      },
      editandoAvId ?? undefined,
    );
    setMostrarFormAv(false);
    setEditandoAvId(null);
    setAvExpandidaId(null);
  }

  function abrirNovoTrabalho() {
    setEditandoTrabId(null);
    setTrabTitulo('');
    setTrabData('');
    setTrabVinculoId('');
    setTrabPeso('20');
    setTrabNota('');
    setTrabNotaMax('10');
    setMostrarFormTrab(true);
  }

  function abrirEditarTrabalho(trab: Trabalho) {
    setEditandoTrabId(trab.id);
    setTrabTitulo(trab.titulo);
    setTrabData(trab.data ?? '');
    setTrabVinculoId(trab.avaliacaoVinculadaId ?? '');
    setTrabPeso(trab.peso !== undefined ? String(trab.peso) : '20');
    setTrabNota(formatarInputNota(trab.nota));
    setTrabNotaMax(String(trab.notaMax));
    setMostrarFormTrab(true);
  }

  async function handleSalvarTrabalho(e: React.FormEvent) {
    e.preventDefault();
    if (!trabTitulo.trim()) return;
    const notaMaxNum = Number(trabNotaMax.replace(',', '.')) || 10;
    const vinculadoId = trabVinculoId || null;
    const pesoNum = !vinculadoId && ponderada ? Number(trabPeso.replace(',', '.')) || 0 : undefined;

    await salvarTrabalho(
      materia.id,
      {
        titulo: trabTitulo.trim(),
        data: trabData || undefined,
        avaliacaoVinculadaId: vinculadoId,
        peso: pesoNum,
        notaMax: notaMaxNum,
        nota: parseNotaOpcional(trabNota),
      },
      editandoTrabId ?? undefined,
    );
    setMostrarFormTrab(false);
    setEditandoTrabId(null);
    setTrabExpandidoId(null);
  }

  async function handleAtivarVR(avaliacaoId: string) {
    await definirVR(materia.id, {
      avaliacaoSubstituidaId: avaliacaoId,
      nota: null,
    });
    setAvExpandidaId(avaliacaoId);
  }

  async function handleSalvarVR(e: React.FormEvent) {
    e.preventDefault();
    if (!materia.vr) return;
    await definirVR(materia.id, {
      avaliacaoSubstituidaId: materia.vr.avaliacaoSubstituidaId,
      nota: parseNotaOpcional(vrNotaInput),
      data: vrDataInput || undefined,
    });
  }

  async function handleRemoverVR() {
    await definirVR(materia.id, null);
  }

  function handleSimularVS() {
    const nota = parseNotaOpcional(vsNotaInput);
    if (nota === null) return;
    setSimulacaoVS(simularNotaVS(nota, regras));
  }

  async function handleRegistrarVS(e: React.FormEvent) {
    e.preventDefault();
    const nota = parseNotaOpcional(vsNotaInput);
    if (nota === null) return;
    setSimulacaoVS(simularNotaVS(nota, regras));
    await definirVS(materia.id, { nota });
  }

  async function handleRemoverVS() {
    setSimulacaoVS(null);
    setVsNotaInput('');
    await definirVS(materia.id, null);
  }

  const avaliacaoComVR = materia.vr
    ? materia.avaliacoes.find((a) => a.id === materia.vr?.avaliacaoSubstituidaId)
    : null;

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Avaliações Principais — Lista Editorial Aberta no Canvas */}
      <section aria-label="Avaliações" className="flex flex-col gap-gutter-sm">
        <header className="flex items-center justify-between gap-gutter-sm flex-wrap">
          <div className="flex items-baseline gap-gutter-sm">
            <h2 className="font-title text-title-md text-on-offwhite dark:text-on-canvas">
              avaliações
            </h2>
            <span className="font-body text-body-sm text-navy dark:text-blue-light">
              {ponderada ? `peso total ${pesoTotal ?? 0}%` : 'média simples'}
            </span>
          </div>

          <button
            type="button"
            onClick={abrirNovaAvaliacao}
            className="inline-flex items-center gap-gutter-xs rounded-full bg-white border border-outline-light dark:border-transparent dark:bg-charcoal-elevated px-3.5 py-1.5 font-label text-label-sm text-navy dark:text-on-charcoal-elevated hover:bg-blue-tint dark:hover:bg-blue-mid transition-colors duration-state-change ease-state-change"
          >
            <MaterialIcon name="add" className="text-[16px]" />
            <span>Nova Avaliação</span>
          </button>
        </header>

        {mostrarFormAv && (
          <motion.form
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SURFACE_TRANSITION}
            onSubmit={handleSalvarAvaliacao}
            className="rounded-xl border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal p-gutter-md flex flex-col gap-gutter-md"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-1.5">
                <span className={LABEL_CLASS}>Título da avaliação</span>
                <input
                  type="text"
                  required
                  placeholder="Ex.: P1, P2"
                  value={avTitulo}
                  onChange={(e) => setAvTitulo(e.target.value)}
                  className={INPUT_CLASS}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={LABEL_CLASS}>Data (opcional)</span>
                <input
                  type="date"
                  value={avData}
                  onChange={(e) => setAvData(e.target.value)}
                  className={INPUT_METRIC_CLASS}
                />
              </label>

              {ponderada && (
                <label className="flex flex-col gap-1.5">
                  <span className={LABEL_CLASS}>Peso (%)</span>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    step="1"
                    required
                    value={avPeso}
                    onChange={(e) => setAvPeso(e.target.value)}
                    className={INPUT_METRIC_CLASS}
                  />
                </label>
              )}

              <label className="flex flex-col gap-1.5">
                <span className={LABEL_CLASS}>Nota (opcional)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Ex.: 7,5"
                  value={avNota}
                  onChange={(e) => setAvNota(e.target.value)}
                  className={INPUT_METRIC_CLASS}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={LABEL_CLASS}>Nota máxima</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={avNotaMax}
                  onChange={(e) => setAvNotaMax(e.target.value)}
                  className={INPUT_METRIC_CLASS}
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  setMostrarFormAv(false);
                  setEditandoAvId(null);
                }}
                className="rounded-full border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal-elevated px-4 py-2 font-label text-label-lg text-on-offwhite dark:text-on-charcoal"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-4 py-2 font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change"
              >
                Salvar avaliação
              </button>
            </div>
          </motion.form>
        )}

        {materia.avaliacoes.length === 0 ? (
          <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted py-gutter-sm border-t border-outline-light dark:border-outline-dark">
            Nenhuma avaliação cadastrada. Adicione provas como P1 e P2 para acompanhar sua média.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-outline-light dark:divide-outline-dark border-t border-b border-outline-light dark:border-outline-dark">
            {materia.avaliacoes.map((av) => {
              const notaComposta = calcularNotaAvaliacao(av, materia);
              const { soma: somaTrabalhos, quantidadeComNota } = calcularSomaTrabalhosVinculados(
                av.id,
                materia.trabalhos,
              );
              const ehAlvoVR = materia.vr?.avaliacaoSubstituidaId === av.id;
              const outraTemVR = Boolean(materia.vr && !ehAlvoVR);
              const estaExpandida = avExpandidaId === av.id;
              const prazoRelativo =
                notaComposta === null ? formatarPrazoRelativo(av.data, refData) : null;

              return (
                <li key={av.id} className="flex flex-col">
                  <button
                    type="button"
                    aria-expanded={estaExpandida}
                    onClick={() => setAvExpandidaId(estaExpandida ? null : av.id)}
                    className="w-full py-3.5 flex items-center justify-between gap-gutter-md text-left hover:bg-offwhite/40 dark:hover:bg-charcoal/50 transition-colors duration-state-change ease-state-change"
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <div className="flex items-center gap-gutter-sm flex-wrap">
                        <span className="font-body text-body-md text-on-offwhite dark:text-on-canvas">
                          {av.titulo}
                        </span>
                        {ehAlvoVR && (
                          <span className="font-label text-label-sm text-navy dark:text-blue-light">
                            · Substituída por VR
                          </span>
                        )}
                      </div>
                      <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                        {av.data ? formatarDataDDMM(av.data) : 'Sem data'}
                        {ponderada && av.peso !== undefined ? ` · Peso ${av.peso}%` : ''}
                        {quantidadeComNota > 0
                          ? ` · +${formatarNotaPtBr(somaTrabalhos)} de trabalhos`
                          : ''}
                      </span>
                    </div>

                    <div className="flex items-center gap-gutter-sm shrink-0">
                      {notaComposta !== null ? (
                        <span className="font-metric text-metric-lg tabular-nums text-navy dark:text-blue-tint">
                          {formatarNotaPtBr(notaComposta)}
                        </span>
                      ) : prazoRelativo ? (
                        <span className="font-label text-label-sm text-danger-light dark:text-danger">
                          {prazoRelativo}
                        </span>
                      ) : (
                        <span className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted">
                          A fazer
                        </span>
                      )}
                    </div>
                  </button>

                  {estaExpandida && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={SURFACE_TRANSITION}
                      className="pb-3.5 flex items-center gap-gutter-sm flex-wrap"
                    >
                      <button
                        type="button"
                        onClick={() => abrirEditarAvaliacao(av)}
                        className="rounded-full border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal-elevated px-3 py-1 font-label text-label-sm text-on-offwhite dark:text-on-charcoal hover:border-navy dark:hover:border-blue-light transition-colors duration-state-change ease-state-change"
                      >
                        Editar
                      </button>

                      {ehAlvoVR ? (
                        <button
                          type="button"
                          onClick={handleRemoverVR}
                          className="rounded-full border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal-elevated px-3 py-1 font-label text-label-sm text-light-warning dark:text-blue-light hover:border-navy transition-colors duration-state-change ease-state-change"
                        >
                          Remover VR
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={outraTemVR}
                          onClick={() => handleAtivarVR(av.id)}
                          title={
                            outraTemVR && avaliacaoComVR
                              ? `VR já utilizada em ${avaliacaoComVR.titulo} (máximo 1 por matéria)`
                              : 'Marcar falta e substituir pela VR'
                          }
                          className="rounded-full border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal-elevated px-3 py-1 font-label text-label-sm text-navy dark:text-blue-light disabled:opacity-45 disabled:cursor-not-allowed hover:border-navy dark:hover:border-blue-light transition-colors duration-state-change ease-state-change"
                        >
                          {outraTemVR ? 'VR já utilizada' : 'Faltei / VR'}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setAvExpandidaId(null);
                          void excluirAvaliacao(materia.id, av.id);
                        }}
                        className="rounded-full border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal-elevated px-3 py-1 font-label text-label-sm text-danger-light dark:text-danger hover:border-danger-light dark:hover:border-danger transition-colors duration-state-change ease-state-change"
                      >
                        Excluir
                      </button>
                    </motion.div>
                  )}

                  {ehAlvoVR && (
                    <motion.form
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={SURFACE_TRANSITION}
                      onSubmit={handleSalvarVR}
                      className="mb-3.5 rounded-xl border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal p-gutter-md flex flex-col sm:flex-row sm:items-end gap-gutter-sm"
                    >
                      <label className="flex flex-col gap-1.5 flex-1">
                        <span className={LABEL_CLASS}>Nota da VR ({av.titulo})</span>
                        <input
                          type="text"
                          inputMode="decimal"
                          placeholder="Ex.: 6,5"
                          value={vrNotaInput}
                          onChange={(e) => setVrNotaInput(e.target.value)}
                          className={INPUT_METRIC_CLASS}
                        />
                      </label>
                      <label className="flex flex-col gap-1.5">
                        <span className={LABEL_CLASS}>Data da VR</span>
                        <input
                          type="date"
                          value={vrDataInput}
                          onChange={(e) => setVrDataInput(e.target.value)}
                          className={INPUT_METRIC_CLASS}
                        />
                      </label>
                      <button
                        type="submit"
                        className="rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-4 py-2.5 font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change"
                      >
                        Salvar VR
                      </button>
                    </motion.form>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Trabalhos — Lista Editorial Aberta no Canvas */}
      <section aria-label="Trabalhos" className="flex flex-col gap-gutter-sm">
        <header className="flex items-center justify-between gap-gutter-sm flex-wrap">
          <h2 className="font-title text-title-md text-on-offwhite dark:text-on-canvas">
            trabalhos
          </h2>

          <button
            type="button"
            onClick={abrirNovoTrabalho}
            className="inline-flex items-center gap-gutter-xs rounded-full bg-white border border-outline-light dark:border-transparent dark:bg-charcoal-elevated px-3.5 py-1.5 font-label text-label-sm text-navy dark:text-on-charcoal-elevated hover:bg-blue-tint dark:hover:bg-blue-mid transition-colors duration-state-change ease-state-change"
          >
            <MaterialIcon name="add" className="text-[16px]" />
            <span>Novo Trabalho</span>
          </button>
        </header>

        {mostrarFormTrab && (
          <motion.form
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SURFACE_TRANSITION}
            onSubmit={handleSalvarTrabalho}
            className="rounded-xl border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal p-gutter-md flex flex-col gap-gutter-md"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <label className="flex flex-col gap-1.5">
                <span className={LABEL_CLASS}>Título do trabalho</span>
                <input
                  type="text"
                  required
                  placeholder="Ex.: Lista 1, Seminário"
                  value={trabTitulo}
                  onChange={(e) => setTrabTitulo(e.target.value)}
                  className={INPUT_CLASS}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={LABEL_CLASS}>Vincular à avaliação</span>
                <select
                  value={trabVinculoId}
                  onChange={(e) => setTrabVinculoId(e.target.value)}
                  className={INPUT_CLASS}
                >
                  <option value="">Componente independente</option>
                  {materia.avaliacoes.map((av) => (
                    <option key={av.id} value={av.id}>
                      Soma na {av.titulo}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={LABEL_CLASS}>Data (opcional)</span>
                <input
                  type="date"
                  value={trabData}
                  onChange={(e) => setTrabData(e.target.value)}
                  className={INPUT_METRIC_CLASS}
                />
              </label>

              {ponderada && !trabVinculoId && (
                <label className="flex flex-col gap-1.5">
                  <span className={LABEL_CLASS}>Peso (%)</span>
                  <input
                    type="number"
                    min="1"
                    max="100"
                    step="1"
                    required
                    value={trabPeso}
                    onChange={(e) => setTrabPeso(e.target.value)}
                    className={INPUT_METRIC_CLASS}
                  />
                </label>
              )}

              <label className="flex flex-col gap-1.5">
                <span className={LABEL_CLASS}>Nota (opcional)</span>
                <input
                  type="text"
                  inputMode="decimal"
                  placeholder="Ex.: 1,5"
                  value={trabNota}
                  onChange={(e) => setTrabNota(e.target.value)}
                  className={INPUT_METRIC_CLASS}
                />
              </label>

              <label className="flex flex-col gap-1.5">
                <span className={LABEL_CLASS}>Nota máxima</span>
                <input
                  type="text"
                  inputMode="decimal"
                  value={trabNotaMax}
                  onChange={(e) => setTrabNotaMax(e.target.value)}
                  className={INPUT_METRIC_CLASS}
                />
              </label>
            </div>

            <div className="flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => {
                  setMostrarFormTrab(false);
                  setEditandoTrabId(null);
                }}
                className="rounded-full border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal-elevated px-4 py-2 font-label text-label-lg text-on-offwhite dark:text-on-charcoal"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-4 py-2 font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change"
              >
                Salvar trabalho
              </button>
            </div>
          </motion.form>
        )}

        {materia.trabalhos.length === 0 ? (
          <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted py-gutter-sm border-t border-outline-light dark:border-outline-dark">
            Nenhum trabalho cadastrado nesta matéria.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-outline-light dark:divide-outline-dark border-t border-b border-outline-light dark:border-outline-dark">
            {materia.trabalhos.map((trab) => {
              const avAlvo = trab.avaliacaoVinculadaId
                ? materia.avaliacoes.find((a) => a.id === trab.avaliacaoVinculadaId)
                : null;
              const estaExpandido = trabExpandidoId === trab.id;
              const temNota = trab.nota !== undefined && trab.nota !== null;
              const prazoRelativo = !temNota ? formatarPrazoRelativo(trab.data, refData) : null;

              return (
                <li key={trab.id} className="flex flex-col">
                  <button
                    type="button"
                    aria-expanded={estaExpandido}
                    onClick={() => setTrabExpandidoId(estaExpandido ? null : trab.id)}
                    className="w-full py-3.5 flex items-center justify-between gap-gutter-md text-left hover:bg-offwhite/40 dark:hover:bg-charcoal/50 transition-colors duration-state-change ease-state-change"
                  >
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-body text-body-md text-on-offwhite dark:text-on-canvas">
                        {trab.titulo}
                      </span>
                      <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                        {trab.data ? formatarDataDDMM(trab.data) : 'Sem data'} ·{' '}
                        {avAlvo ? `Soma na ${avAlvo.titulo}` : 'Independente'}
                        {!avAlvo && ponderada && trab.peso !== undefined
                          ? ` · Peso ${trab.peso}%`
                          : ''}
                      </span>
                    </div>

                    {temNota ? (
                      <span className="font-metric text-metric-lg tabular-nums text-navy dark:text-blue-light shrink-0">
                        {formatarNotaPtBr(trab.nota!)}
                      </span>
                    ) : prazoRelativo ? (
                      <span className="font-label text-label-sm text-danger-light dark:text-danger shrink-0">
                        {prazoRelativo}
                      </span>
                    ) : (
                      <span className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted shrink-0">
                        A fazer
                      </span>
                    )}
                  </button>

                  {estaExpandido && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={SURFACE_TRANSITION}
                      className="pb-3.5 flex items-center gap-gutter-sm"
                    >
                      <button
                        type="button"
                        onClick={() => abrirEditarTrabalho(trab)}
                        className="rounded-full border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal-elevated px-3 py-1 font-label text-label-sm text-on-offwhite dark:text-on-charcoal hover:border-navy dark:hover:border-blue-light transition-colors duration-state-change ease-state-change"
                      >
                        Editar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setTrabExpandidoId(null);
                          void excluirTrabalho(materia.id, trab.id);
                        }}
                        className="rounded-full border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal-elevated px-3 py-1 font-label text-label-sm text-danger-light dark:text-danger hover:border-danger-light dark:hover:border-danger transition-colors duration-state-change ease-state-change"
                      >
                        Excluir
                      </button>
                    </motion.div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Simulador de Nota (Forest Green Focus Card) */}
      <section
        aria-label="Simulador de Nota"
        className="rounded-2xl bg-navy text-on-navy p-gutter-lg flex flex-col gap-gutter-sm"
      >
        <div className="flex items-center gap-gutter-sm">
          <MaterialIcon name="calculate" className="text-[20px] text-blue-light" />
          <h2 className="font-title text-title-lg text-on-navy">Simulador de Nota</h2>
        </div>

        {simulador.disponivel && simulador.notaNecessaria !== undefined ? (
          simulador.jaGarantido ? (
            <p className="font-body text-body-md text-blue-tint font-semibold">
              Você já garantiu média direta (≥ {formatarNotaPtBr(regras.mediaDireta)}) sem precisar
              de VS.
            </p>
          ) : (
            <div className="flex flex-col gap-gutter-xs">
              <p className="font-body text-body-md text-on-navy">
                Nota necessária na <strong>{simulador.avaliacaoAlvoTitulo}</strong>:{' '}
                <span
                  className={`font-metric text-metric-lg tabular-nums ${
                    simulador.impossivel ? 'text-danger' : 'text-blue-tint'
                  }`}
                >
                  {formatarNotaPtBr(simulador.notaNecessaria)}
                </span>
              </p>
              <p className="font-body text-body-sm text-blue-light">
                {simulador.impossivel
                  ? `Acima da nota máxima (${formatarNotaPtBr(simulador.notaMaxAlvo ?? 10)}). Planeje sua preparação para a VS.`
                  : `Para fechar com média direta ≥ ${formatarNotaPtBr(regras.mediaDireta)} sem precisar de VS${
                      simulador.pendentesCount > 1
                        ? ` (média nas ${simulador.pendentesCount} avaliações pendentes).`
                        : '.'
                    }`}
              </p>
            </div>
          )
        ) : (
          <p className="font-body text-body-sm text-blue-light">
            Todas as avaliações cadastradas já possuem nota lançada.
          </p>
        )}
      </section>

      {/* Simulação e Registro de VS (Warm Offwhite Bento Card) */}
      <section
        aria-label="VS (Verificação Suplementar)"
        className="rounded-2xl bg-white border border-outline-light dark:border-transparent dark:bg-offwhite text-on-offwhite p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="flex flex-col gap-0.5">
          <h2 className="font-title text-title-lg text-on-offwhite">
            VS (Verificação Suplementar)
          </h2>
          <p className="font-body text-body-sm text-offwhite-muted">
            Faixa de VS: {formatarNotaPtBr(regras.faixaVsMin)} –{' '}
            {formatarNotaPtBr(regras.mediaDireta - 0.1)}. Nota na VS ≥{' '}
            {formatarNotaPtBr(regras.notaMinimaVs)} aprova fechando a nota final em{' '}
            {formatarNotaPtBr(regras.notaMinimaVs)}.
          </p>
        </div>

        <form
          onSubmit={handleRegistrarVS}
          className="flex flex-col sm:flex-row sm:items-end gap-gutter-sm"
        >
          <label className="flex flex-col gap-1.5 flex-1">
            <span className="font-label text-label-sm text-navy">Nota da VS</span>
            <input
              type="text"
              inputMode="decimal"
              placeholder="Ex.: 6,5"
              value={vsNotaInput}
              onChange={(e) => setVsNotaInput(e.target.value)}
              className="rounded-xl border border-outline-light bg-canvas-light dark:bg-white px-gutter-md py-2.5 font-metric text-metric-sm tabular-nums text-on-offwhite focus:border-navy focus:outline-none transition-colors duration-state-change ease-state-change"
            />
          </label>

          <div className="flex items-center gap-gutter-sm flex-wrap">
            <button
              type="button"
              onClick={handleSimularVS}
              className="rounded-full border border-outline-light bg-canvas-light dark:bg-white px-4 py-2.5 font-label text-label-lg text-navy hover:bg-blue-tint transition-colors duration-state-change ease-state-change"
            >
              Simular VS
            </button>
            <button
              type="submit"
              className="rounded-full bg-navy text-on-navy px-4 py-2.5 font-label text-label-lg hover:bg-blue-mid transition-colors duration-state-change ease-state-change"
            >
              Registrar VS
            </button>
            {materia.vs?.nota != null && (
              <button
                type="button"
                onClick={handleRemoverVS}
                className="rounded-full border border-danger-light/60 px-4 py-2.5 font-label text-label-lg text-danger-light"
              >
                Remover VS
              </button>
            )}
          </div>
        </form>

        {simulacaoVS && (
          <motion.p
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SURFACE_TRANSITION}
            className={`font-body text-body-md font-semibold ${
              simulacaoVS.aprovado ? 'text-light-success' : 'text-danger-light'
            }`}
          >
            {simulacaoVS.aprovado
              ? `${simulacaoVS.situacao} — nota final fecha em ${formatarNotaPtBr(simulacaoVS.notaFinal)}.`
              : `${simulacaoVS.situacao} — nota inferior a ${formatarNotaPtBr(regras.notaMinimaVs)}.`}
          </motion.p>
        )}

        {materia.vs?.nota != null && !simulacaoVS && (
          <p className="font-body text-body-sm text-offwhite-muted">
            VS registrada:{' '}
            <strong className="font-metric tabular-nums text-navy">
              {formatarNotaPtBr(materia.vs.nota)}
            </strong>{' '}
            ({materia.situacao}).
          </p>
        )}
      </section>
    </div>
  );
}
