'use client';

import React, { useEffect, useState } from 'react';
import { PeriodoMatriz, PeriodoMatrizInput } from '@/domain/types';
import { MaterialIcon } from './MaterialIcon';

interface MatrizPeriodoModalProps {
  aberto: boolean;
  periodoInicial?: PeriodoMatriz | null;
  proximoNumeroSugerido: number;
  onFechar: () => void;
  onSalvar: (input: PeriodoMatrizInput) => Promise<void>;
}

export function MatrizPeriodoModal({
  aberto,
  periodoInicial,
  proximoNumeroSugerido,
  onFechar,
  onSalvar,
}: MatrizPeriodoModalProps) {
  const modoEdicao = Boolean(periodoInicial);
  const [numero, setNumero] = useState(String(proximoNumeroSugerido));
  const [nome, setNome] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    setNumero(String(periodoInicial?.numero ?? proximoNumeroSugerido));
    setNome(periodoInicial?.nome ?? '');
    setErro(null);
    setSalvando(false);
  }, [aberto, periodoInicial, proximoNumeroSugerido]);

  if (!aberto) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numParsed = Number.parseInt(numero, 10);
    if (!Number.isInteger(numParsed) || numParsed <= 0) {
      setErro('Informe um número de período válido (maior que zero).');
      return;
    }

    setErro(null);
    setSalvando(true);
    try {
      await onSalvar({
        numero: numParsed,
        nome: nome.trim(),
      });
      onFechar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível salvar o período.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-canvas/70 p-0 lg:p-gutter-lg"
      onClick={onFechar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={modoEdicao ? 'Editar período' : 'Novo período'}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-2xl lg:rounded-xl border-t lg:border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal p-gutter-xl flex flex-col gap-gutter-lg max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-md text-on-offwhite dark:text-on-charcoal">
            {modoEdicao ? 'Editar período' : 'Novo período'}
          </h2>
          <button
            type="button"
            aria-label="Fechar modal de período"
            onClick={onFechar}
            className="w-9 h-9 rounded-full bg-offwhite dark:bg-charcoal-elevated flex items-center justify-center text-on-offwhite dark:text-on-charcoal-elevated hover:bg-bar-inactive dark:hover:bg-blue-mid transition-colors duration-state-change ease-state-change shrink-0"
          >
            <MaterialIcon name="close" className="text-[18px]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="periodo-numero"
              className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted"
            >
              Número do período
            </label>
            <input
              id="periodo-numero"
              type="number"
              min={1}
              required
              value={numero}
              onChange={(e) => setNumero(e.target.value)}
              className="rounded-lg border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-on-offwhite dark:text-on-charcoal-elevated focus:outline-none focus:border-navy dark:focus:border-blue-tint"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="periodo-nome"
              className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted"
            >
              Nome opcional
            </label>
            <input
              id="periodo-nome"
              type="text"
              placeholder={`Ex.: ${numero || '1'}º período ou Ciclo Básico`}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="rounded-lg border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-body text-body-md text-on-offwhite dark:text-on-charcoal-elevated focus:outline-none focus:border-navy dark:focus:border-blue-tint"
            />
          </div>

          {erro && (
            <p
              role="alert"
              className="rounded-xl border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container px-gutter-md py-gutter-sm font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
            >
              {erro}
            </p>
          )}

          <div className="flex items-center justify-end gap-gutter-sm pt-gutter-sm">
            <button
              type="button"
              onClick={onFechar}
              className="rounded-full border border-outline-light dark:border-outline-dark px-gutter-lg py-gutter-sm font-label text-label-sm text-on-offwhite dark:text-on-charcoal hover:bg-offwhite dark:hover:bg-charcoal-elevated transition-colors duration-state-change ease-state-change"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-gutter-lg py-gutter-sm font-label text-label-sm hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change disabled:opacity-50"
            >
              {salvando ? 'Salvando...' : 'Salvar período'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
