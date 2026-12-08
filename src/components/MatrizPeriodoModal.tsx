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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-gutter-lg"
      onClick={onFechar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={modoEdicao ? 'Editar período' : 'Novo período'}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col gap-gutter-lg"
      >
        <div className="flex items-center justify-between gap-gutter-sm">
          <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            {modoEdicao ? 'Editar período' : 'Novo período'}
          </h2>
          <button
            type="button"
            aria-label="Fechar modal de período"
            onClick={onFechar}
            className="rounded p-gutter-xs text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
          >
            <MaterialIcon name="close" className="text-[20px]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="periodo-numero"
              className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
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
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="periodo-nome"
              className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
            >
              Nome opcional
            </label>
            <input
              id="periodo-nome"
              type="text"
              placeholder={`Ex.: ${numero || '1'}º período ou Ciclo Básico`}
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
          </div>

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
              {salvando ? 'Salvando...' : 'Salvar período'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
