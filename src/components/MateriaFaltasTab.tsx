'use client';

import React, { useMemo, useState } from 'react';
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
    <div className="flex flex-col gap-gutter-lg">
      {/* Consumo de Faltas */}
      <section
        aria-label="Consumo de Faltas"
        className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="flex items-baseline justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Consumo de Faltas
          </h2>
          <span className="font-metric text-metric-sm tabular-nums text-light-on-surface dark:text-dark-on-surface">
            {formatarHoras(resumo.horasFaltadas)} / {formatarHoras(resumo.limiteHoras)} ({resumo.percentualConsumido}%)
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Percentual do limite de faltas consumido"
          aria-valuenow={resumo.percentualConsumido}
          aria-valuemin={0}
          aria-valuemax={100}
          className="w-full h-2.5 rounded-full bg-light-surface-container-high dark:bg-dark-surface-container-high overflow-hidden"
        >
          <div
            className={`h-full rounded-full transition-[width] duration-surface-enter ${
              resumo.estourado
                ? 'bg-light-error dark:bg-dark-error'
                : faltasCriticas
                  ? 'bg-light-warning dark:bg-dark-warning'
                  : 'bg-navy dark:bg-dark-primary'
            }`}
            style={{ width: `${percentualBarra}%` }}
          />
        </div>

        {resumo.estourado ? (
          <div
            role="alert"
            className="rounded border border-light-error/40 dark:border-dark-error/40 bg-light-error-container dark:bg-dark-error-container px-gutter-md py-gutter-sm flex items-start gap-gutter-sm text-light-on-error-container dark:text-dark-on-error-container"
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
            className={`font-body text-body-md ${
              faltasCriticas
                ? 'text-light-warning dark:text-dark-warning font-bold'
                : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
            }`}
          >
            Você ainda pode faltar{' '}
            <strong className="font-metric tabular-nums text-light-on-surface dark:text-dark-on-surface">
              {formatarHoras(resumo.horasRestantes)}
            </strong>{' '}
            (
            <strong className="font-metric tabular-nums text-light-on-surface dark:text-dark-on-surface">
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
            className="w-full sm:w-auto self-start inline-flex items-center justify-center gap-gutter-xs rounded bg-navy text-on-navy px-gutter-lg py-gutter-md font-label text-label-lg hover:bg-light-primary transition-colors duration-state-change"
          >
            <MaterialIcon name="add" className="text-[18px]" />
            <span>+ Registrar falta</span>
          </button>
        ) : (
          <form
            onSubmit={handleSalvarNovaFalta}
            className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md flex flex-col gap-gutter-md"
          >
            <div className="flex items-center justify-between gap-gutter-sm">
              <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                Registrar falta
              </h3>
              {materia.encontros.length > 0 && (
                <div className="inline-flex p-gutter-xs rounded bg-light-surface-container-high dark:bg-dark-surface-container-high border border-light-outline-variant dark:border-dark-outline-variant">
                  <button
                    type="button"
                    onClick={() => setModoRegistro('encontro')}
                    className={`rounded-sm px-gutter-sm py-gutter-xs font-label text-label-sm transition-colors duration-state-change ${
                      modoRegistro === 'encontro'
                        ? 'bg-navy text-on-navy'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    Por encontro
                  </button>
                  <button
                    type="button"
                    onClick={() => setModoRegistro('avulso')}
                    className={`rounded-sm px-gutter-sm py-gutter-xs font-label text-label-sm transition-colors duration-state-change ${
                      modoRegistro === 'avulso'
                        ? 'bg-navy text-on-navy'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    Horas avulsas
                  </button>
                </div>
              )}
            </div>

            {modoRegistro === 'encontro' && materia.encontros.length > 0 ? (
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="falta-encontro"
                  className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Encontro
                </label>
                <select
                  id="falta-encontro"
                  value={encontroIdSelecionado}
                  onChange={(e) => setEncontroIdSelecionado(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                >
                  {materia.encontros.map((enc) => (
                    <option key={enc.id} value={enc.id}>
                      {nomeDiaSemana(enc.diaSemana)} · {enc.horarioInicio} ({formatarHoras(enc.duracaoHoras)})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="falta-horas-avulsas"
                  className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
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
                    className="w-28 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-md py-gutter-sm font-metric text-metric-sm tabular-nums text-light-on-surface dark:text-dark-on-surface"
                  />
                  <div className="flex items-center gap-gutter-xs">
                    {ATALHOS_HORAS.map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setHorasAvulsas(String(h))}
                        className={`rounded border px-gutter-sm py-gutter-xs font-metric text-metric-sm tabular-nums transition-colors duration-state-change ${
                          Number(horasAvulsas) === h
                            ? 'border-navy bg-navy text-on-navy'
                            : 'border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low text-light-on-surface dark:text-dark-on-surface'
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
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="falta-data"
                  className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Data da falta
                </label>
                <input
                  id="falta-data"
                  type="date"
                  value={dataFalta}
                  onChange={(e) => setDataFalta(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-md py-gutter-sm font-metric text-metric-sm tabular-nums text-light-on-surface dark:text-dark-on-surface"
                />
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="falta-observacao"
                  className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Observação (opcional)
                </label>
                <input
                  id="falta-observacao"
                  type="text"
                  placeholder="Ex.: Consulta médica"
                  value={observacao}
                  onChange={(e) => setObservacao(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
                />
              </div>
            </div>

            {erroForm && (
              <p className="font-body text-body-sm text-light-error dark:text-dark-error">
                {erroForm}
              </p>
            )}

            <div className="flex items-center justify-end gap-gutter-sm">
              <button
                type="button"
                onClick={() => setFormAberto(false)}
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-md py-gutter-sm font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={salvando}
                className="rounded bg-navy text-on-navy px-gutter-lg py-gutter-sm font-label text-label-lg hover:bg-light-primary disabled:opacity-50 transition-colors duration-state-change"
              >
                Salvar falta
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Histórico de Faltas */}
      <section
        aria-label="Histórico de Faltas"
        className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-md"
      >
        <div className="flex items-baseline justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Histórico de Faltas
          </h2>
          <span className="font-metric text-metric-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {historico.length} {historico.length === 1 ? 'registro' : 'registros'}
          </span>
        </div>

        {historico.length === 0 ? (
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Nenhuma falta registrada até o momento.
          </p>
        ) : (
          <ul className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
            {historico.map((falta) => {
              const estaEditando = editandoId === falta.id;
              const infoEncontro = descreverEncontroDaFalta(falta);

              return (
                <li key={falta.id} className="py-gutter-sm first:pt-0 last:pb-0">
                  {estaEditando ? (
                    <div className="flex flex-col gap-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md">
                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-sm">
                        <div className="flex flex-col gap-gutter-xs">
                          <label
                            htmlFor={`edit-data-${falta.id}`}
                            className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                          >
                            Data
                          </label>
                          <input
                            id={`edit-data-${falta.id}`}
                            type="date"
                            value={editData}
                            onChange={(e) => setEditData(e.target.value)}
                            className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-sm py-gutter-xs font-metric text-metric-sm tabular-nums"
                          />
                        </div>

                        <div className="flex flex-col gap-gutter-xs">
                          <label
                            htmlFor={`edit-horas-${falta.id}`}
                            className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                          >
                            Horas
                          </label>
                          <input
                            id={`edit-horas-${falta.id}`}
                            type="number"
                            min="0.5"
                            step="0.5"
                            value={editHoras}
                            onChange={(e) => setEditHoras(e.target.value)}
                            className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-sm py-gutter-xs font-metric text-metric-sm tabular-nums"
                          />
                        </div>

                        <div className="flex flex-col gap-gutter-xs">
                          <label
                            htmlFor={`edit-obs-${falta.id}`}
                            className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
                          >
                            Observação
                          </label>
                          <input
                            id={`edit-obs-${falta.id}`}
                            type="text"
                            value={editObservacao}
                            onChange={(e) => setEditObservacao(e.target.value)}
                            className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-sm py-gutter-xs font-body text-body-sm"
                          />
                        </div>
                      </div>

                      {erroEdicao && (
                        <p className="font-body text-body-sm text-light-error dark:text-dark-error">
                          {erroEdicao}
                        </p>
                      )}

                      <div className="flex items-center justify-end gap-gutter-sm">
                        <button
                          type="button"
                          onClick={() => setEditandoId(null)}
                          className="rounded border border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm py-gutter-xs font-label text-label-sm"
                        >
                          Cancelar
                        </button>
                        <button
                          type="button"
                          disabled={salvando}
                          onClick={() => handleSalvarEdicao(falta.id)}
                          className="rounded bg-navy text-on-navy px-gutter-md py-gutter-xs font-label text-label-sm disabled:opacity-50"
                        >
                          Salvar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-gutter-md">
                      <div className="flex flex-col min-w-0">
                        <div className="flex items-center gap-gutter-sm">
                          <span className="font-metric text-metric-sm tabular-nums text-light-on-surface dark:text-dark-on-surface">
                            {formatarDataDDMMYYYY(falta.data)}
                          </span>
                          <span className="rounded-full bg-light-secondary-container dark:bg-dark-secondary-container text-light-on-secondary-container dark:text-dark-on-secondary-container px-gutter-sm py-gutter-xs font-metric text-label-sm tabular-nums">
                            {formatarHoras(falta.horas)}
                          </span>
                        </div>
                        {(falta.observacao || infoEncontro) && (
                          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
                            {falta.observacao ?? infoEncontro}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-gutter-md shrink-0">
                        <button
                          type="button"
                          onClick={() => iniciarEdicao(falta)}
                          className="font-label text-label-sm text-navy dark:text-dark-primary hover:underline"
                        >
                          Editar
                        </button>
                        <button
                          type="button"
                          disabled={salvando}
                          onClick={() => handleDesfazerFalta(falta.id)}
                          className="font-label text-label-sm text-light-error dark:text-dark-error hover:underline disabled:opacity-50"
                        >
                          Desfazer
                        </button>
                      </div>
                    </div>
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
