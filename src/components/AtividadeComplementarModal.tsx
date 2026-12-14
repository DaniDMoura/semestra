'use client';

import React, { useEffect, useState } from 'react';
import {
  AtividadeComplementar,
  AtividadeComplementarInput,
  CATEGORIAS_ATIVIDADE_COMPLEMENTAR,
  CategoriaAtividadeComplementar,
} from '@/domain/types';
import { MaterialIcon } from './MaterialIcon';

interface AtividadeComplementarModalProps {
  aberto: boolean;
  atividadeEditando?: AtividadeComplementar | null;
  onFechar: () => void;
  onSalvar: (input: AtividadeComplementarInput, atividadeId?: string) => Promise<void>;
  onExcluir?: (atividadeId: string) => Promise<void>;
}

export function AtividadeComplementarModal({
  aberto,
  atividadeEditando,
  onFechar,
  onSalvar,
  onExcluir,
}: AtividadeComplementarModalProps) {
  const [titulo, setTitulo] = useState('');
  const [categoria, setCategoria] = useState<CategoriaAtividadeComplementar>('Curso');
  const [horas, setHoras] = useState('');
  const [data, setData] = useState('');
  const [linkCertificado, setLinkCertificado] = useState('');
  const [observacao, setObservacao] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    if (!aberto) return;
    if (atividadeEditando) {
      setTitulo(atividadeEditando.titulo);
      setCategoria(atividadeEditando.categoria);
      setHoras(String(atividadeEditando.horas));
      setData(atividadeEditando.data ?? '');
      setLinkCertificado(atividadeEditando.linkCertificado ?? '');
      setObservacao(atividadeEditando.observacao ?? '');
    } else {
      setTitulo('');
      setCategoria('Curso');
      setHoras('');
      setData('');
      setLinkCertificado('');
      setObservacao('');
    }
    setErro(null);
  }, [aberto, atividadeEditando]);

  if (!aberto) return null;

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(null);

    const horasNum = Number(horas.replace(',', '.'));
    if (!titulo.trim()) {
      setErro('Informe o título da atividade.');
      return;
    }
    if (!Number.isFinite(horasNum) || horasNum <= 0) {
      setErro('Informe uma quantidade de horas maior que zero.');
      return;
    }

    setSalvando(true);
    try {
      await onSalvar(
        {
          titulo: titulo.trim(),
          categoria,
          horas: horasNum,
          data: data.trim() || undefined,
          linkCertificado: linkCertificado.trim() || undefined,
          observacao: observacao.trim() || undefined,
        },
        atividadeEditando?.id,
      );
      onFechar();
    } catch (err) {
      setErro(err instanceof Error ? err.message : 'Não foi possível salvar a atividade.');
    } finally {
      setSalvando(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-end lg:items-center justify-center bg-canvas/70 p-0 lg:p-gutter-lg"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !salvando) onFechar();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-atividade-titulo"
        className="w-full max-w-lg rounded-t-2xl lg:rounded-xl border-t lg:border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal p-gutter-xl flex flex-col gap-gutter-lg max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-gutter-md">
          <h2
            id="modal-atividade-titulo"
            className="font-headline text-headline-md text-on-offwhite dark:text-on-charcoal"
          >
            {atividadeEditando ? 'Editar atividade complementar' : 'Registrar atividade complementar'}
          </h2>
          <button
            type="button"
            onClick={onFechar}
            disabled={salvando}
            aria-label="Fechar modal"
            className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-offwhite dark:bg-charcoal-elevated text-on-offwhite dark:text-on-charcoal-elevated hover:bg-bar-inactive dark:hover:bg-blue-mid transition-colors duration-state-change ease-state-change shrink-0"
          >
            <MaterialIcon name="close" className="text-[18px]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="ac-titulo"
              className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted"
            >
              Título
            </label>
            <input
              id="ac-titulo"
              type="text"
              required
              value={titulo}
              onChange={(e) => setTitulo(e.target.value)}
              placeholder="Ex.: Monitoria de Estruturas de Dados"
              className="rounded-lg border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm text-body-md text-on-offwhite dark:text-on-charcoal-elevated focus:outline-none focus:border-navy dark:focus:border-blue-tint"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="ac-categoria"
                className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted"
              >
                Categoria
              </label>
              <select
                id="ac-categoria"
                value={categoria}
                onChange={(e) => setCategoria(e.target.value as CategoriaAtividadeComplementar)}
                className="rounded-lg border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm text-body-md text-on-offwhite dark:text-on-charcoal-elevated focus:outline-none focus:border-navy dark:focus:border-blue-tint"
              >
                {CATEGORIAS_ATIVIDADE_COMPLEMENTAR.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="ac-horas"
                className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted"
              >
                Horas (h)
              </label>
              <input
                id="ac-horas"
                type="number"
                min={0.5}
                step="any"
                required
                value={horas}
                onChange={(e) => setHoras(e.target.value)}
                placeholder="Ex.: 20"
                className="rounded-lg border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-on-offwhite dark:text-on-charcoal-elevated focus:outline-none focus:border-navy dark:focus:border-blue-tint"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="ac-data"
                className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted"
              >
                Data (opcional)
              </label>
              <input
                id="ac-data"
                type="date"
                value={data}
                onChange={(e) => setData(e.target.value)}
                className="rounded-lg border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-on-offwhite dark:text-on-charcoal-elevated focus:outline-none focus:border-navy dark:focus:border-blue-tint"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="ac-comprovante"
                className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted"
              >
                Link do comprovante (opcional)
              </label>
              <input
                id="ac-comprovante"
                type="url"
                value={linkCertificado}
                onChange={(e) => setLinkCertificado(e.target.value)}
                placeholder="https://..."
                className="rounded-lg border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm text-body-md text-on-offwhite dark:text-on-charcoal-elevated focus:outline-none focus:border-navy dark:focus:border-blue-tint"
              />
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="ac-observacao"
              className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted"
            >
              Observação (opcional)
            </label>
            <textarea
              id="ac-observacao"
              rows={2}
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Detalhes sobre o comprovante, instituição ou carga horária"
              className="rounded-lg border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm text-body-md text-on-offwhite dark:text-on-charcoal-elevated focus:outline-none focus:border-navy dark:focus:border-blue-tint"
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

          <div className="flex items-center justify-between gap-gutter-sm pt-gutter-sm">
            {atividadeEditando && onExcluir ? (
              <button
                type="button"
                disabled={salvando}
                onClick={async () => {
                  setSalvando(true);
                  try {
                    await onExcluir(atividadeEditando.id);
                    onFechar();
                  } finally {
                    setSalvando(false);
                  }
                }}
                className="rounded-full px-gutter-md py-gutter-sm font-label text-label-sm text-danger-light dark:text-danger hover:bg-light-error-container dark:hover:bg-dark-error-container transition-colors duration-state-change ease-state-change"
              >
                Excluir atividade
              </button>
            ) : (
              <span />
            )}
            <div className="flex items-center gap-gutter-sm">
              <button
                type="button"
                onClick={onFechar}
                disabled={salvando}
                className="rounded-full border border-outline-light dark:border-outline-dark px-gutter-lg py-gutter-sm font-label text-label-sm text-on-offwhite dark:text-on-charcoal hover:bg-offwhite dark:hover:bg-charcoal-elevated transition-colors duration-state-change ease-state-change"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={salvando}
                className="rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-gutter-lg py-gutter-sm font-label text-label-sm hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change disabled:opacity-60"
              >
                {salvando
                  ? 'Salvando...'
                  : atividadeEditando
                    ? 'Salvar alterações'
                    : 'Salvar atividade'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
