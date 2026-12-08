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
}

export function AtividadeComplementarModal({
  aberto,
  atividadeEditando,
  onFechar,
  onSalvar,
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-gutter-lg"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget && !salvando) onFechar();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="modal-atividade-titulo"
        className="w-full max-w-lg rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col gap-gutter-lg max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-center justify-between gap-gutter-md">
          <h2
            id="modal-atividade-titulo"
            className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface"
          >
            {atividadeEditando ? 'Editar atividade complementar' : 'Registrar atividade complementar'}
          </h2>
          <button
            type="button"
            onClick={onFechar}
            disabled={salvando}
            aria-label="Fechar modal"
            className="inline-flex items-center justify-center w-8 h-8 rounded-full border border-light-outline-variant dark:border-dark-outline-variant text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface transition-colors duration-state-change"
          >
            <MaterialIcon name="close" className="text-[18px]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="ac-titulo"
              className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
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
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="ac-categoria"
                className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Categoria
              </label>
              <select
                id="ac-categoria"
                value={categoria}
                onChange={(e) => setCategoria(e.target.value as CategoriaAtividadeComplementar)}
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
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
                className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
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
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="ac-data"
                className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Data (opcional)
              </label>
              <input
                id="ac-data"
                type="date"
                value={data}
                onChange={(e) => setData(e.target.value)}
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="ac-certificado"
                className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Link do certificado (opcional)
              </label>
              <input
                id="ac-certificado"
                type="url"
                value={linkCertificado}
                onChange={(e) => setLinkCertificado(e.target.value)}
                placeholder="https://..."
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
              />
            </div>
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="ac-observacao"
              className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              Observação (opcional)
            </label>
            <textarea
              id="ac-observacao"
              rows={2}
              value={observacao}
              onChange={(e) => setObservacao(e.target.value)}
              placeholder="Detalhes sobre o certificado, instituição ou carga horária"
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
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
              disabled={salvando}
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant px-gutter-lg py-gutter-sm font-label text-label-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={salvando}
              className="rounded bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary px-gutter-lg py-gutter-sm font-label text-label-sm hover:bg-light-primary transition-colors duration-state-change disabled:opacity-60"
            >
              {salvando
                ? 'Salvando...'
                : atividadeEditando
                  ? 'Salvar alterações'
                  : 'Salvar atividade'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
