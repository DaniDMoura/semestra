'use client';

import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { Falta, Materia } from '@/domain/types';
import { useSemestra } from '@/context/SemestraProvider';
import {
  calcularResumoFaltas,
  formatarDataIsoLocal,
  ordenarFaltasRecentes,
} from '@/domain/faltas';
import {
  formatarDataDDMMYYYY,
  formatarHoras,
  nomeDiaSemana,
} from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';

interface MateriaFaltasTabProps {
  materia: Materia;
  dataReferencia?: Date;
}

const ATALHOS_HORAS = [2, 4, 6, 8];

const SURFACE_TRANSITION = {
  duration: 0.18,
  ease: [0.2, 0, 0, 1] as const,
};

const INPUT_CLASS =
  'rounded-xl border border-outline-light dark:border-outline-dark bg-canvas-light dark:bg-canvas px-gutter-md py-2.5 font-body text-body-md text-on-offwhite dark:text-on-charcoal focus:border-navy dark:focus:border-blue-light focus:outline-none transition-colors duration-state-change ease-state-change';

const INPUT_METRIC_CLASS =
  'rounded-xl border border-outline-light dark:border-outline-dark bg-canvas-light dark:bg-canvas px-gutter-md py-2.5 font-metric text-metric-sm tabular-nums text-on-offwhite dark:text-on-charcoal focus:border-navy dark:focus:border-blue-light focus:outline-none transition-colors duration-state-change ease-state-change';

const LABEL_CLASS = 'font-label text-label-sm text-navy dark:text-blue-light';

export function MateriaFaltasTab({ materia, dataReferencia }: MateriaFaltasTabProps) {
  const { registrarFalta, atualizarFalta, removerFalta } = useSemestra();
  const dataPadrao = useMemo(
    () => formatarDataIsoLocal(dataReferencia ?? new Date()),
    [dataReferencia],
  );

  const resumo = useMemo(() => calcularResumoFaltas(materia), [materia]);
  const historico = useMemo(() => ordenarFaltasRecentes(materia.faltas), [materia.faltas]);

  const [formAberto, setFormAberto] = useState(false);
  const [modoRegistro, setModoRegistro] = useState<'encontro' | 'avulso'>(
    materia.encontros.length > 0 ? 'encontro' : 'avulso',
  );
  const [encontroIdSelecionado, setEncontroIdSelecionado] = useState<string>(
    materia.encontros[0]?.id ?? '',
  );
  const [horasAvulsas, setHorasAvulsas] = useState<string>('2');
  const [dataFalta, setDataFalta] = useState<string>(dataPadrao);
  const [observacao, setObservacao] = useState<string>('');
  const [erroForm, setErroForm] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const [expandidaId, setExpandidaId] = useState<string | null>(null);
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [editData, setEditData] = useState<string>('');
  const [editHoras, setEditHoras] = useState<string>('');
  const [editObservacao, setEditObservacao] = useState<string>('');
  const [erroEdicao, setErroEdicao] = useState<string | null>(null);

  const faltasCriticas =
    resumo.estourado || resumo.percentualConsumido >= 75 || resumo.encontrosRestantes <= 1;
  const percentualBarra = Math.min(100, Math.max(0, resumo.percentualConsumido));

  function abrirFormulario() {
    setFormAberto(true);
    setModoRegistro(materia.encontros.length > 0 ? 'encontro' : 'avulso');
    setEncontroIdSelecionado(materia.encontros[0]?.id ?? '');
    setHorasAvulsas('2');
    setDataFalta(dataPadrao);
    setObservacao('');
    setErroForm(null);
  }

  async function handleSalvarNovaFalta(event: React.FormEvent) {
    event.preventDefault();
    setErroForm(null);

    let horasFinal: number;
    let encontroIdFinal: string | undefined;

    if (modoRegistro === 'encontro' && materia.encontros.length > 0) {
      const encontro =
        materia.encontros.find((e) => e.id === encontroIdSelecionado) ?? materia.encontros[0];
      if (!encontro) {
        setErroForm('Selecione um encontro válido.');
        return;
      }
      horasFinal = encontro.duracaoHoras;
      encontroIdFinal = encontro.id;
    } else {
      const parsed = Number(horasAvulsas.replace(',', '.'));
      if (!Number.isFinite(parsed) || parsed <= 0) {
        setErroForm('Informe uma quantidade de horas maior que zero.');
        return;
      }
      horasFinal = parsed;
    }

    if (!dataFalta) {
      setErroForm('Informe a data da falta.');
      return;
    }

    setSalvando(true);
    try {
      await registrarFalta(materia.id, {
        data: dataFalta,
        horas: horasFinal,
        encontroId: encontroIdFinal,
        observacao,
      });
      setFormAberto(false);
    } finally {
      setSalvando(false);
    }
  }

  function iniciarEdicao(falta: Falta) {
    setEditandoId(falta.id);
    setEditData(falta.data);
    setEditHoras(String(falta.horas));
    setEditObservacao(falta.observacao ?? '');
    setErroEdicao(null);
  }

  async function handleSalvarEdicao(faltaId: string) {
    setErroEdicao(null);
    const parsed = Number(editHoras.replace(',', '.'));
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setErroEdicao('Informe uma quantidade de horas maior que zero.');
      return;
    }
    if (!editData) {
      setErroEdicao('Informe a data da falta.');
      return;
    }

    setSalvando(true);
    try {
      await atualizarFalta(materia.id, faltaId, {
        data: editData,
        horas: parsed,
        observacao: editObservacao,
      });
      setEditandoId(null);
      setExpandidaId(null);
    } finally {
      setSalvando(false);
    }
  }

  async function handleDesfazerFalta(faltaId: string) {
    if (salvando) return;
    setSalvando(true);
    try {
      await removerFalta(materia.id, faltaId);
      if (editandoId === faltaId) {
        setEditandoId(null);
      }
      if (expandidaId === faltaId) {
        setExpandidaId(null);
      }
    } finally {
      setSalvando(false);
    }
  }

  function descreverEncontroDaFalta(falta: Falta): string | null {
    if (!falta.encontroId) return null;
    const enc = materia.encontros.find((e) => e.id === falta.encontroId);
    if (!enc) return null;
    return `${nomeDiaSemana(enc.diaSemana)} · ${enc.horarioInicio}`;
  }

  return (
    <div className="flex flex-col gap-gutter-xl">
      {/* Consumo de Faltas — Seção Editorial Aberta */}
      <section aria-label="Consumo de Faltas" className="flex flex-col gap-gutter-md">
        <div className="flex items-baseline justify-between gap-gutter-sm">
          <h2 className="font-title text-title-md text-on-offwhite dark:text-on-canvas">
            Consumo de Faltas
          </h2>
          <span className="font-metric text-metric-sm tabular-nums text-navy dark:text-blue-light">
            {formatarHoras(resumo.horasFaltadas)} / {formatarHoras(resumo.limiteHoras)} (
            {resumo.percentualConsumido}%)
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Percentual do limite de faltas consumido"
          aria-valuenow={resumo.percentualConsumido}
          aria-valuemin={0}
          aria-valuemax={100}
          className="w-full h-1.5 rounded-full bg-bar-inactive dark:bg-charcoal-elevated overflow-hidden"
        >
          <motion.div
            initial={false}
            animate={{ width: `${percentualBarra}%` }}
            transition={{ duration: 0.28, ease: [0.2, 0, 0, 1] }}
            className={`h-full rounded-full ${
              resumo.estourado
                ? 'bg-danger-light dark:bg-danger'
                : faltasCriticas
                  ? 'bg-light-warning dark:bg-danger'
                  : 'bg-navy dark:bg-blue-light'
            }`}
          />
        </div>

        {resumo.estourado ? (
          <div
            role="alert"
            className="rounded-xl border border-danger-light/40 dark:border-danger/40 bg-light-error-container dark:bg-charcoal px-gutter-md py-gutter-sm flex items-start gap-gutter-sm text-light-on-error-container dark:text-danger"
          >
            <MaterialIcon name="priority_high" className="text-[20px] shrink-0 mt-0.5" />
            <p className="font-body text-body-sm">
              <strong>Reprovado por falta:</strong> você ultrapassou o limite de{' '}
              {materia.limiteFaltasPercentual}% ({formatarHoras(resumo.limiteHoras)}). Desfaça ou
              edite registros incorretos para recalcular.
            </p>
          </div>
        ) : (
          <p
            className={`font-body text-body-sm ${
              faltasCriticas
                ? 'text-danger-light dark:text-danger font-medium'
                : 'text-offwhite-muted dark:text-on-canvas-muted'
            }`}
          >
            Você ainda pode faltar{' '}
            <strong className="font-metric tabular-nums text-on-offwhite dark:text-on-canvas">
              {formatarHoras(resumo.horasRestantes)}
            </strong>{' '}
            (
            <strong className="font-metric tabular-nums text-on-offwhite dark:text-on-canvas">
              {resumo.encontrosRestantes}{' '}
              {resumo.encontrosRestantes === 1 ? 'encontro' : 'encontros'}
            </strong>
            ) antes de atingir o limite de {materia.limiteFaltasPercentual}%.
          </p>
        )}

        {!formAberto ? (
          <button
            type="button"
            onClick={abrirFormulario}
            className="w-full sm:w-auto self-start inline-flex items-center justify-center gap-gutter-xs rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-5 py-2.5 font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change"
          >
            <MaterialIcon name="add" className="text-[18px]" />
            <span>Registrar falta</span>
          </button>
        ) : (
          <motion.form
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={SURFACE_TRANSITION}
            onSubmit={handleSalvarNovaFalta}
            className="rounded-xl border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal p-gutter-md flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between gap-gutter-sm flex-wrap">
              <h3 className="font-title text-title-md text-on-offwhite dark:text-on-charcoal">
                Registrar falta
              </h3>
              {materia.encontros.length > 0 && (
                <div className="inline-flex p-1 rounded-full bg-offwhite dark:bg-charcoal-elevated border border-outline-light dark:border-outline-dark">
                  <button
                    type="button"
                    onClick={() => setModoRegistro('encontro')}
                    className={`relative rounded-full px-3 py-1 font-label text-label-sm transition-colors duration-state-change ease-state-change ${
                      modoRegistro === 'encontro'
                        ? 'bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite'
                        : 'text-offwhite-muted dark:text-on-canvas-muted'
                    }`}
                  >
                    Por encontro
                  </button>
                  <button
                    type="button"
                    onClick={() => setModoRegistro('avulso')}
                    className={`relative rounded-full px-3 py-1 font-label text-label-sm transition-colors duration-state-change ease-state-change ${
                      modoRegistro === 'avulso'
                        ? 'bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite'
                        : 'text-offwhite-muted dark:text-on-canvas-muted'
                    }`}
                  >
                    Horas avulsas
                  </button>
                </div>
              )}
            </div>

            {modoRegistro === 'encontro' && materia.encontros.length > 0 ? (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="falta-encontro" className={LABEL_CLASS}>
                  Encontro
                </label>
                <select
                  id="falta-encontro"
                  value={encontroIdSelecionado}
                  onChange={(e) => setEncontroIdSelecionado(e.target.value)}
                  className={INPUT_CLASS}
                >
                  {materia.encontros.map((enc) => (
                    <option key={enc.id} value={enc.id}>
                      {nomeDiaSemana(enc.diaSemana)} · {enc.horarioInicio} (
                      {formatarHoras(enc.duracaoHoras)})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex flex-col gap-1.5">
                <label htmlFor="falta-horas-avulsas" className={LABEL_CLASS}>
                  Horas faltadas
                </label>
                <div className="flex flex-wrap items-center gap-gutter-sm">
                  <input
                    id="falta-horas-avulsas"
                    type="number"
                    min="0.5"
                    step="0.5"
                    value={horasAvulsas}
                    onChange={(e) => setHorasAvulsas(e.target.value)}
                    className={`w-28 ${INPUT_METRIC_CLASS}`}
                  />
                  <div className="flex items-center gap-gutter-xs">
                    {ATALHOS_HORAS.map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setHorasAvulsas(String(h))}
                        className={`rounded-full border px-3 py-1 font-metric text-metric-sm tabular-nums transition-colors duration-state-change ease-state-change ${
                          Number(horasAvulsas) === h
                            ? 'border-navy bg-navy text-on-navy dark:border-offwhite dark:bg-offwhite dark:text-on-offwhite'
                            : 'border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal-elevated text-on-offwhite dark:text-on-charcoal'
                        }`}
                      >
                        {h}h
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-1.5">
                <label htmlFor="falta-data" className={LABEL_CLASS}>
                  Data da falta
                </label>
                <input
                  id="falta-data"
                  type="date"
                  value={dataFalta}
                  onChange={(e) => setDataFalta(e.target.value)}
                  className={INPUT_METRIC_CLASS}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label htmlFor="falta-observacao" className={LABEL_CLASS}>
                  Observação (opcional)
                </label>
                <input
                  id="falta-observacao"
                  type="text"
                  placeholder="Ex.: Consulta médica"
                  value={observacao}
                  onChange={(e) => setObservacao(e.target.value)}
                  className={INPUT_CLASS}
                />
              </div>
            </div>

            {erroForm && (
              <p className="font-body text-body-sm text-danger-light dark:text-danger">
                {erroForm}
              </p>
            )}

            <div className="flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setFormAberto(false)}
                className="rounded-full border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal-elevated px-4 py-2 font-label text-label-lg text-on-offwhite dark:text-on-charcoal"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={salvando}
                className="rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-5 py-2 font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white disabled:opacity-50 transition-colors duration-state-change ease-state-change"
              >
                Salvar falta
              </button>
            </div>
          </motion.form>
        )}
      </section>

      {/* Histórico de Faltas — Lista Editorial Aberta no Canvas */}
      <section aria-label="Histórico de Faltas" className="flex flex-col gap-gutter-sm">
        <header className="flex items-baseline justify-between gap-gutter-sm">
          <h2 className="font-title text-title-md text-on-offwhite dark:text-on-canvas">
            histórico de faltas
          </h2>
          <span className="font-body text-body-sm text-navy dark:text-blue-light">
            {historico.length} {historico.length === 1 ? 'registro' : 'registros'}
          </span>
        </header>

        {historico.length === 0 ? (
          <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted py-gutter-sm border-t border-outline-light dark:border-outline-dark">
            Nenhuma falta registrada até o momento.
          </p>
        ) : (
          <ul className="flex flex-col divide-y divide-outline-light dark:divide-outline-dark border-t border-b border-outline-light dark:border-outline-dark">
            {historico.map((falta) => {
              const estaEditando = editandoId === falta.id;
              const estaExpandida = expandidaId === falta.id;
              const infoEncontro = descreverEncontroDaFalta(falta);

              return (
                <li key={falta.id} className="flex flex-col">
                  {estaEditando ? (
                    <motion.div
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={SURFACE_TRANSITION}
                      className="my-3 flex flex-col gap-gutter-sm rounded-xl border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal p-gutter-md"
                    >
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                        <div className="flex flex-col gap-1">
                          <label htmlFor={`edit-data-${falta.id}`} className={LABEL_CLASS}>
                            Data
                          </label>
                          <input
                            id={`edit-data-${falta.id}`}
                            type="date"
                            value={editData}
                            onChange={(e) => setEditData(e.target.value)}
                            className="rounded-xl border border-outline-light dark:border-outline-dark bg-canvas-light dark:bg-canvas px-3 py-2 font-metric text-metric-sm tabular-nums text-on-offwhite dark:text-on-charcoal"
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <label htmlFor={`edit-horas-${falta.id}`} className={LABEL_CLASS}>
                            Horas
                          </label>
                          <input
                            id={`edit-horas-${falta.id}`}
                            type="number"
                            min="0.5"
                            step="0.5"
                            value={editHoras}
                            onChange={(e) => setEditHoras(e.target.value)}
                            className="rounded-xl border border-outline-light dark:border-outline-dark bg-canvas-light dark:bg-canvas px-3 py-2 font-metric text-metric-sm tabular-nums text-on-offwhite dark:text-on-charcoal"
                          />
                        </div>

                        <div className="flex flex-col gap-1">
                          <label htmlFor={`edit-obs-${falta.id}`} className={LABEL_CLASS}>
                            Observação
                          </label>
                          <input
                            id={`edit-obs-${falta.id}`}
                            type="text"
                            value={editObservacao}
                            onChange={(e) => setEditObservacao(e.target.value)}
                            className="rounded-xl border border-outline-light dark:border-outline-dark bg-canvas-light dark:bg-canvas px-3 py-2 font-body text-body-sm text-on-offwhite dark:text-on-charcoal"
                          />
                        </div>
                      </div>

                      {erroEdicao && (
                        <p className="font-body text-body-sm text-danger-light dark:text-danger">
                          {erroEdicao}
                        </p>
                      )}

                      <div className="flex items-center justify-end gap-gutter-sm">
                        <button
                          type="button"
                          onClick={() => setEditandoId(null)}
                          className="rounded-full border border-outline-light dark:border-outline-dark px-3.5 py-1.5 font-label text-label-sm text-on-offwhite dark:text-on-charcoal"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={salvando}
                          onClick={() => handleSalvarEdicao(falta.id)}
                          className="rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-4 py-1.5 font-label text-label-sm disabled:opacity-50"
                        >
                          Salvar
                        </button>
                      </div>
                    </motion.div>
                  ) : (
                    <>
                      <button
                        type="button"
                        aria-expanded={estaExpandida}
                        onClick={() => setExpandidaId(estaExpandida ? null : falta.id)}
                        className="w-full py-3.5 flex items-center justify-between gap-gutter-md text-left hover:bg-offwhite/40 dark:hover:bg-charcoal/50 transition-colors duration-state-change ease-state-change"
                      >
                        <div className="flex flex-col gap-0.5 min-w-0">
                          <span className="font-metric text-metric-sm tabular-nums text-on-offwhite dark:text-on-canvas">
                            {formatarDataDDMMYYYY(falta.data)}
                          </span>
                          {(falta.observacao || infoEncontro) && (
                            <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted truncate">
                              {falta.observacao ?? infoEncontro}
                            </span>
                          )}
                        </div>

                        <span className="font-metric text-metric-lg tabular-nums text-navy dark:text-blue-tint shrink-0">
                          {formatarHoras(falta.horas)}
                        </span>
                      </button>

                      {estaExpandida && (
                        <motion.div
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={SURFACE_TRANSITION}
                          className="pb-3.5 flex items-center gap-gutter-sm"
                        >
                          <button
                            type="button"
                            onClick={() => iniciarEdicao(falta)}
                            className="rounded-full border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal-elevated px-3 py-1 font-label text-label-sm text-on-offwhite dark:text-on-charcoal hover:border-navy dark:hover:border-blue-light transition-colors duration-state-change ease-state-change"
                          >
                            Editar
                          </button>
                          <button
                            type="button"
                            disabled={salvando}
                            onClick={() => handleDesfazerFalta(falta.id)}
                            className="rounded-full border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal-elevated px-3 py-1 font-label text-label-sm text-danger-light dark:text-danger hover:border-danger-light dark:hover:border-danger disabled:opacity-50 transition-colors duration-state-change ease-state-change"
                          >
                            Desfazer
                          </button>
                        </motion.div>
                      )}
                    </>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
