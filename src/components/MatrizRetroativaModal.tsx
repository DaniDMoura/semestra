'use client';

import React, { useEffect, useState } from 'react';
import {
  ItemMatriz,
  MarcarItemMatrizConcluidoInput,
  ModoConclusaoRetroativa,
  Semestre,
} from '@/domain/types';
import { formatarHoras } from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';

interface MatrizRetroativaModalProps {
  aberto: boolean;
  item: ItemMatriz | null;
  semestresExistentes: Semestre[];
  onFechar: () => void;
  onConfirmar: (input: MarcarItemMatrizConcluidoInput) => Promise<void>;
}

export function MatrizRetroativaModal({
  aberto,
  item,
  semestresExistentes,
  onFechar,
  onConfirmar,
}: MatrizRetroativaModalProps) {
  const [modo, setModo] = useState<ModoConclusaoRetroativa>('cursada');
  const [notaTexto, setNotaTexto] = useState('');
  const [semestreNome, setSemestreNome] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    setModo('cursada');
    setNotaTexto('');
    setSemestreNome('');
    setErro(null);
    setSalvando(false);
  }, [aberto, item]);

  if (!aberto || !item) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    let notaFinal: number | null = null;

    if (modo === 'cursada' && notaTexto.trim() !== '') {
      const normalizada = notaTexto.trim().replace(',', '.');
      const parsed = Number.parseFloat(normalizada);
      if (!Number.isFinite(parsed) || parsed < 0 || parsed > 10) {
        setErro('Informe uma nota final válida entre 0 e 10.');
        return;
      }
      notaFinal = parsed;
    }

    setErro(null);
    setSalvando(true);
    try {
      await onConfirmar({
        modo,
        notaFinal,
        semestreNome: semestreNome.trim() || undefined,
      });
      onFechar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível registrar a conclusão.');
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
        aria-label="Já cursada / Dispensada"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col gap-gutter-lg"
      >
        <div className="flex items-start justify-between gap-gutter-sm">
          <div className="flex flex-col gap-gutter-xs min-w-0">
            <h2 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
              Já cursada / Dispensada
            </h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant truncate">
              {item.nome} · {formatarHoras(item.cargaHoraria)}
            </p>
          </div>
          <button
            type="button"
            aria-label="Fechar modal retroativo"
            onClick={onFechar}
            className="rounded p-gutter-xs text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
          >
            <MaterialIcon name="close" className="text-[20px]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="inline-grid grid-cols-2 p-gutter-xs rounded bg-light-surface-container-high dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant">
            <button
              type="button"
              onClick={() => setModo('cursada')}
              className={`px-gutter-sm py-gutter-sm rounded-sm font-label text-label-sm transition-colors duration-state-change ${
                modo === 'cursada'
                  ? 'bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              Já cursada
            </button>
            <button
              type="button"
              onClick={() => setModo('dispensado')}
              className={`px-gutter-sm py-gutter-sm rounded-sm font-label text-label-sm transition-colors duration-state-change ${
                modo === 'dispensado'
                  ? 'bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary'
                  : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
              }`}
            >
              Dispensada
            </button>
          </div>

          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {modo === 'dispensado'
              ? 'Conta horas para o curso e libera pré-requisitos sem afetar o CR.'
              : 'Conta horas para o curso, libera pré-requisitos e entra no CR se informar a nota.'}
          </p>

          {modo === 'cursada' && (
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="retro-nota"
                className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
              >
                Nota final (opcional, 0 a 10)
              </label>
              <input
                id="retro-nota"
                type="text"
                inputMode="decimal"
                placeholder="Ex.: 8,5"
                value={notaTexto}
                onChange={(e) => setNotaTexto(e.target.value)}
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-dark-on-surface"
              />
            </div>
          )}

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="retro-semestre"
              className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface"
            >
              Semestre (opcional)
            </label>
            <input
              id="retro-semestre"
              type="text"
              list="semestres-retroativos-sugestoes"
              placeholder="Ex.: 2025.1"
              value={semestreNome}
              onChange={(e) => setSemestreNome(e.target.value)}
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
            />
            {semestresExistentes.length > 0 && (
              <datalist id="semestres-retroativos-sugestoes">
                {semestresExistentes
                  .filter((s) => s.arquivado)
                  .map((s) => (
                    <option key={s.id} value={s.nome} />
                  ))}
              </datalist>
            )}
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
              {salvando ? 'Salvando...' : 'Confirmar conclusão'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
