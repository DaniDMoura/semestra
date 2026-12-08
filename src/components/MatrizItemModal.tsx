'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ItemMatriz, ItemMatrizInput, PeriodoMatriz } from '@/domain/types';
import { validarPreRequisitosSemCiclo } from '@/domain/matriz';
import { formatarHoras } from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';

interface MatrizItemModalProps {
  aberto: boolean;
  itemInicial?: ItemMatriz | null;
  periodos: PeriodoMatriz[];
  itensMatriz: ItemMatriz[];
  periodoPadrao?: number | null;
  optativaPadrao?: boolean;
  onFechar: () => void;
  onSalvar: (input: ItemMatrizInput) => Promise<void>;
}

export function MatrizItemModal({
  aberto,
  itemInicial,
  periodos,
  itensMatriz,
  periodoPadrao,
  optativaPadrao = false,
  onFechar,
  onSalvar,
}: MatrizItemModalProps) {
  const modoEdicao = Boolean(itemInicial);
  const [nome, setNome] = useState('');
  const [cargaHoraria, setCargaHoraria] = useState('60');
  const [optativa, setOptativa] = useState(false);
  const [periodo, setPeriodo] = useState<number>(1);
  const [preRequisitos, setPreRequisitos] = useState<string[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  const periodosOrdenados = useMemo(
    () => [...periodos].sort((a, b) => a.numero - b.numero),
    [periodos],
  );

  const candidatosPreRequisito = useMemo(
    () => itensMatriz.filter((item) => item.id !== itemInicial?.id),
    [itensMatriz, itemInicial],
  );

  useEffect(() => {
    if (!aberto) return;
    const primeiroNumero = periodosOrdenados[0]?.numero ?? 1;
    if (itemInicial) {
      setNome(itemInicial.nome);
      setCargaHoraria(String(itemInicial.cargaHoraria));
      setOptativa(itemInicial.optativa || itemInicial.periodo === null);
      setPeriodo(itemInicial.periodo ?? primeiroNumero);
      setPreRequisitos(itemInicial.preRequisitos);
    } else {
      setNome('');
      setCargaHoraria('60');
      setOptativa(optativaPadrao || periodosOrdenados.length === 0);
      setPeriodo(periodoPadrao ?? primeiroNumero);
      setPreRequisitos([]);
    }
    setErro(null);
    setSalvando(false);
  }, [aberto, itemInicial, periodoPadrao, optativaPadrao, periodosOrdenados]);

  if (!aberto) return null;

  function alternarPreRequisito(candidatoId: string) {
    if (preRequisitos.includes(candidatoId)) {
      setPreRequisitos((prev) => prev.filter((id) => id !== candidatoId));
      setErro(null);
      return;
    }

    const proximos = [...preRequisitos, candidatoId];
    if (itemInicial) {
      const validacao = validarPreRequisitosSemCiclo(itensMatriz, itemInicial.id, proximos);
      if (!validacao.valido) {
        setErro(
          validacao.mensagem ?? 'Dependência circular não permitida nos pré-requisitos.',
        );
        return;
      }
    }

    setErro(null);
    setPreRequisitos(proximos);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const nomeLimpo = nome.trim();
    if (!nomeLimpo) {
      setErro('Informe o nome da matéria.');
      return;
    }
    const ch = Number.parseInt(cargaHoraria, 10);
    if (!Number.isFinite(ch) || ch <= 0) {
      setErro('Informe uma carga horária válida (maior que zero).');
      return;
    }
    if (!optativa && (!Number.isInteger(periodo) || periodo <= 0)) {
      setErro('Selecione um período válido ou marque como Optativa.');
      return;
    }

    if (itemInicial) {
      const validacao = validarPreRequisitosSemCiclo(itensMatriz, itemInicial.id, preRequisitos);
      if (!validacao.valido) {
        setErro(validacao.mensagem ?? 'Dependência circular detectada nos pré-requisitos.');
        return;
      }
    }

    setErro(null);
    setSalvando(true);
    try {
      await onSalvar({
        nome: nomeLimpo,
        cargaHoraria: ch,
        optativa,
        periodo: optativa ? null : periodo,
        preRequisitos,
      });
      onFechar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível salvar a matéria.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-gutter-lg"
      onClick={onFechar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={modoEdicao ? 'Editar matéria da matriz' : 'Nova matéria da matriz'}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col gap-gutter-lg"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            {modoEdicao ? 'Editar matéria da matriz' : 'Nova matéria da matriz'}
          </h2>
          <button
            type="button"
            aria-label="Fechar modal de matéria"
            onClick={onFechar}
            className="rounded p-gutter-xs text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
          >
            <MaterialIcon name="close" className="text-[20px]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="item-matriz-nome"
              className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
            >
              Nome da matéria
            </label>
            <input
              id="item-matriz-nome"
              type="text"
              required
              placeholder="Ex.: Estruturas de Dados"
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="item-matriz-ch"
                className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
              >
                Carga horária (h)
              </label>
              <input
                id="item-matriz-ch"
                type="number"
                min={1}
                required
                value={cargaHoraria}
                onChange={(e) => setCargaHoraria(e.target.value)}
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-dark-on-surface"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
                Tipo
              </span>
              <div className="inline-grid grid-cols-2 p-gutter-xs rounded bg-light-surface-container-high dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
                <button
                  type="button"
                  onClick={() => setOptativa(false)}
                  disabled={periodosOrdenados.length === 0}
                  className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm transition-colors duration-state-change disabled:opacity-40 ${
                    !optativa
                      ? 'bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Obrigatória
                </button>
                <button
                  type="button"
                  onClick={() => setOptativa(true)}
                  className={`px-gutter-sm py-gutter-xs rounded-sm font-label text-label-sm transition-colors duration-state-change ${
                    optativa
                      ? 'bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary'
                      : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                  }`}
                >
                  Optativa
                </button>
              </div>
            </div>
          </div>

          {!optativa && periodosOrdenados.length > 0 && (
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="item-matriz-periodo"
                className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
              >
                Período
              </label>
              <select
                id="item-matriz-periodo"
                value={periodo}
                onChange={(e) => setPeriodo(Number.parseInt(e.target.value, 10))}
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
              >
                {periodosOrdenados.map((p) => (
                  <option key={p.numero} value={p.numero}>
                    {p.nome?.trim() ? `${p.numero}º — ${p.nome.trim()}` : `${p.numero}º período`}
                  </option>
                ))}
              </select>
            </div>
          )}

          <fieldset className="flex flex-col gap-gutter-xs">
            <legend className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
              Pré-requisitos (opcional)
            </legend>
            {candidatosPreRequisito.length === 0 ? (
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Cadastre outras matérias para vincular pré-requisitos.
              </p>
            ) : (
              <div className="max-h-44 overflow-y-auto rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-sm flex flex-col gap-gutter-xs">
                {candidatosPreRequisito.map((candidato) => {
                  const marcado = preRequisitos.includes(candidato.id);
                  return (
                    <label
                      key={candidato.id}
                      className="flex items-center justify-between gap-gutter-sm rounded px-gutter-sm py-gutter-xs hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container cursor-pointer"
                    >
                      <span className="flex items-center gap-gutter-sm min-w-0">
                        <input
                          type="checkbox"
                          checked={marcado}
                          onChange={() => alternarPreRequisito(candidato.id)}
                          className="accent-navy"
                        />
                        <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface truncate">
                          {candidato.nome}
                        </span>
                      </span>
                      <span className="font-metric tabular-nums text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant shrink-0">
                        {candidato.optativa || candidato.periodo === null
                          ? 'Optativa'
                          : `${candidato.periodo}º`}{' '}
                        · {formatarHoras(candidato.cargaHoraria)}
                      </span>
                    </label>
                  );
                })}
              </div>
            )}
          </fieldset>

          {erro && (
            <p
              role="alert"
              className="rounded border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
            >
              {erro}
            </p>
          )}

          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm">
            <button
              type="button"
              onClick={onFechar}
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-sm font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="rounded bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary px-gutter-lg py-gutter-sm font-label text-label-sm hover:bg-light-primary transition-colors duration-state-change disabled:opacity-50"
            >
              {salvando ? 'Salvando...' : 'Salvar matéria'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
