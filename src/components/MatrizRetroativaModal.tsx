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
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-canvas/70 p-0 lg:p-gutter-lg"
      onClick={onFechar}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Já cursada / Dispensada"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-t-2xl lg:rounded-xl border-t lg:border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal p-gutter-xl flex flex-col gap-gutter-lg max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-gutter-sm">
          <div className="flex flex-col gap-0.5 min-w-0">
            <h2 className="font-headline text-headline-md text-on-offwhite dark:text-on-charcoal">
              Já cursada / Dispensada
            </h2>
            <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted truncate">
              {item.nome} · {formatarHoras(item.cargaHoraria)}
            </p>
          </div>
          <button
            type="button"
            aria-label="Fechar modal retroativo"
            onClick={onFechar}
            className="w-9 h-9 rounded-full bg-offwhite dark:bg-charcoal-elevated flex items-center justify-center text-on-offwhite dark:text-on-charcoal-elevated hover:bg-bar-inactive dark:hover:bg-blue-mid transition-colors duration-state-change ease-state-change shrink-0"
          >
            <MaterialIcon name="close" className="text-[18px]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="inline-grid grid-cols-2 p-1 rounded-full bg-offwhite dark:bg-canvas">
            <button
              type="button"
              onClick={() => setModo('cursada')}
              className={`px-3 py-2 rounded-full font-label text-label-sm transition-colors duration-state-change ease-state-change ${
                modo === 'cursada'
                  ? 'bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite'
                  : 'text-offwhite-muted dark:text-on-charcoal'
              }`}
            >
              Já cursada
            </button>
            <button
              type="button"
              onClick={() => setModo('dispensado')}
              className={`px-3 py-2 rounded-full font-label text-label-sm transition-colors duration-state-change ease-state-change ${
                modo === 'dispensado'
                  ? 'bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite'
                  : 'text-offwhite-muted dark:text-on-charcoal'
              }`}
            >
              Dispensada
            </button>
          </div>

          <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
            {modo === 'dispensado'
              ? 'Conta horas para o curso e libera pré-requisitos sem afetar o CR.'
              : 'Conta horas para o curso, libera pré-requisitos e entra no CR se informar a nota.'}
          </p>

          {modo === 'cursada' && (
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="retro-nota"
                className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted"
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
                className="rounded-lg border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-on-offwhite dark:text-on-charcoal-elevated focus:outline-none focus:border-navy dark:focus:border-blue-tint"
              />
            </div>
          )}

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="retro-semestre"
              className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted"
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
              className="rounded-lg border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-body text-body-md text-on-offwhite dark:text-on-charcoal-elevated focus:outline-none focus:border-navy dark:focus:border-blue-tint"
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
              {salvando ? 'Salvando...' : 'Confirmar conclusão'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
