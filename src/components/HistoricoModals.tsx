'use client';

import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Materia, SITUACOES_HISTORICO, SituacaoHistorico } from '@/domain/types';
import { situacaoAceitaNotaFinal } from '@/domain/historico';
import { MaterialIcon } from './MaterialIcon';

const MODAL_TRANSITION = {
  duration: 0.2,
  ease: [0.2, 0, 0, 1] as const,
};

interface HistoricoModalShellProps {
  aberto: boolean;
  backdropKey: string;
  titulo: string;
  ariaLabelFechar: string;
  onFechar: () => void;
  children: React.ReactNode;
}

function HistoricoModalShell({
  aberto,
  backdropKey,
  titulo,
  ariaLabelFechar,
  onFechar,
  children,
}: HistoricoModalShellProps) {
  return (
    <AnimatePresence>
      {aberto && (
        <motion.div
          key={backdropKey}
          role="dialog"
          aria-modal="true"
          aria-label={titulo}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 z-40 bg-canvas/70 flex items-end lg:items-center justify-center"
          onClick={onFechar}
        >
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={MODAL_TRANSITION}
            className="w-full max-w-md rounded-t-2xl lg:rounded-2xl bg-white dark:bg-charcoal border-t lg:border border-outline-light dark:border-outline-dark p-gutter-xl flex flex-col gap-gutter-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="font-headline text-headline-md text-on-offwhite dark:text-on-charcoal">
                {titulo}
              </h2>
              <button
                type="button"
                aria-label={ariaLabelFechar}
                onClick={onFechar}
                className="w-9 h-9 rounded-full bg-offwhite dark:bg-charcoal-elevated flex items-center justify-center text-on-offwhite dark:text-on-charcoal-elevated hover:opacity-80 transition-opacity duration-state-change ease-state-change"
              >
                <MaterialIcon name="close" className="text-[20px]" />
              </button>
            </div>
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

interface LancarHistoricoRapidoModalProps {
  aberto: boolean;
  nome: string;
  semestre: string;
  carga: string;
  situacao: SituacaoHistorico;
  nota: string;
  erro: string | null;
  salvando: boolean;
  nomesSemestresArquivados: string[];
  onFechar: () => void;
  onChangeNome: (val: string) => void;
  onChangeSemestre: (val: string) => void;
  onChangeCarga: (val: string) => void;
  onChangeSituacao: (val: SituacaoHistorico) => void;
  onChangeNota: (val: string) => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

export function LancarHistoricoRapidoModal({
  aberto,
  nome,
  semestre,
  carga,
  situacao,
  nota,
  erro,
  salvando,
  nomesSemestresArquivados,
  onFechar,
  onChangeNome,
  onChangeSemestre,
  onChangeCarga,
  onChangeSituacao,
  onChangeNota,
  onSubmit,
}: LancarHistoricoRapidoModalProps) {
  return (
    <HistoricoModalShell
      aberto={aberto}
      backdropKey="modal-rapido-backdrop"
      titulo="Lançar histórico rápido"
      ariaLabelFechar="Fechar modal de histórico rápido"
      onFechar={onFechar}
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="rapido-nome"
                  className="font-label text-label-sm uppercase text-offwhite-muted dark:text-on-canvas-muted"
                >
                  Nome da matéria
                </label>
                <input
                  id="rapido-nome"
                  type="text"
                  required
                  placeholder="Ex.: Cálculo I"
                  value={nome}
                  onChange={(e) => onChangeNome(e.target.value)}
                  className="rounded-xl border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-body text-body-md text-on-offwhite dark:text-on-charcoal-elevated"
                />
              </div>

              <div className="grid grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="rapido-semestre"
                    className="font-label text-label-sm uppercase text-offwhite-muted dark:text-on-canvas-muted"
                  >
                    Semestre
                  </label>
                  <input
                    id="rapido-semestre"
                    type="text"
                    required
                    list="semestres-arquivados-datalist"
                    placeholder="Ex.: 2025.2"
                    value={semestre}
                    onChange={(e) => onChangeSemestre(e.target.value)}
                    className="rounded-xl border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-on-offwhite dark:text-on-charcoal-elevated"
                  />
                  <datalist id="semestres-arquivados-datalist">
                    {nomesSemestresArquivados.map((n) => (
                      <option key={n} value={n} />
                    ))}
                  </datalist>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="rapido-carga"
                    className="font-label text-label-sm uppercase text-offwhite-muted dark:text-on-canvas-muted"
                  >
                    Carga horária (h)
                  </label>
                  <input
                    id="rapido-carga"
                    type="number"
                    min={1}
                    required
                    value={carga}
                    onChange={(e) => onChangeCarga(e.target.value)}
                    className="rounded-xl border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-on-offwhite dark:text-on-charcoal-elevated"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="rapido-situacao"
                    className="font-label text-label-sm uppercase text-offwhite-muted dark:text-on-canvas-muted"
                  >
                    Situação da Matéria
                  </label>
                  <select
                    id="rapido-situacao"
                    value={situacao}
                    onChange={(e) => onChangeSituacao(e.target.value as SituacaoHistorico)}
                    className="rounded-xl border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-body text-body-md text-on-offwhite dark:text-on-charcoal-elevated"
                  >
                    {SITUACOES_HISTORICO.map((sit) => (
                      <option key={sit} value={sit}>
                        {sit}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="rapido-nota"
                    className="font-label text-label-sm uppercase text-offwhite-muted dark:text-on-canvas-muted"
                  >
                    Nota final
                  </label>
                  <input
                    id="rapido-nota"
                    type="number"
                    step="0.1"
                    min={0}
                    max={10}
                    disabled={!situacaoAceitaNotaFinal(situacao)}
                    placeholder={situacaoAceitaNotaFinal(situacao) ? '0,0 – 10,0' : 'Sem nota'}
                    value={nota}
                    onChange={(e) => onChangeNota(e.target.value)}
                    className="rounded-xl border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-on-offwhite dark:text-on-charcoal-elevated disabled:opacity-50"
                  />
                </div>
              </div>

              {erro && (
                <p className="font-body text-body-sm text-light-error dark:text-dark-error">
                  {erro}
                </p>
              )}

              <button
                type="submit"
                disabled={salvando}
                className="w-full rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-gutter-lg py-gutter-md font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change disabled:opacity-60"
              >
                {salvando ? 'Salvando...' : 'Salvar no histórico'}
              </button>
            </form>
    </HistoricoModalShell>
  );
}

interface EditarHistoricoModalProps {
  materia: Materia | null;
  nome: string;
  carga: string;
  situacao: SituacaoHistorico;
  nota: string;
  salvando: boolean;
  onFechar: () => void;
  onChangeNome: (val: string) => void;
  onChangeCarga: (val: string) => void;
  onChangeSituacao: (val: SituacaoHistorico) => void;
  onChangeNota: (val: string) => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
  onExcluir?: () => void;
}

export function EditarHistoricoModal({
  materia,
  nome,
  carga,
  situacao,
  nota,
  salvando,
  onFechar,
  onChangeNome,
  onChangeCarga,
  onChangeSituacao,
  onChangeNota,
  onSubmit,
  onExcluir,
}: EditarHistoricoModalProps) {
  return (
    <HistoricoModalShell
      aberto={Boolean(materia)}
      backdropKey="modal-editar-backdrop"
      titulo="Editar registro do histórico"
      ariaLabelFechar="Fechar edição"
      onFechar={onFechar}
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="edit-hist-nome"
                  className="font-label text-label-sm uppercase text-offwhite-muted dark:text-on-canvas-muted"
                >
                  Nome da matéria
                </label>
                <input
                  id="edit-hist-nome"
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => onChangeNome(e.target.value)}
                  className="rounded-xl border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-body text-body-md text-on-offwhite dark:text-on-charcoal-elevated"
                />
              </div>

              <div className="grid grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="edit-hist-carga"
                    className="font-label text-label-sm uppercase text-offwhite-muted dark:text-on-canvas-muted"
                  >
                    Carga horária (h)
                  </label>
                  <input
                    id="edit-hist-carga"
                    type="number"
                    min={1}
                    required
                    value={carga}
                    onChange={(e) => onChangeCarga(e.target.value)}
                    className="rounded-xl border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-on-offwhite dark:text-on-charcoal-elevated"
                  />
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="edit-hist-nota"
                    className="font-label text-label-sm uppercase text-offwhite-muted dark:text-on-canvas-muted"
                  >
                    Nota final
                  </label>
                  <input
                    id="edit-hist-nota"
                    type="number"
                    step="0.1"
                    min={0}
                    max={10}
                    disabled={!situacaoAceitaNotaFinal(situacao)}
                    value={nota}
                    onChange={(e) => onChangeNota(e.target.value)}
                    className="rounded-xl border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-on-offwhite dark:text-on-charcoal-elevated disabled:opacity-50"
                  />
                </div>
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="edit-hist-situacao"
                  className="font-label text-label-sm uppercase text-offwhite-muted dark:text-on-canvas-muted"
                >
                  Situação da Matéria
                </label>
                <select
                  id="edit-hist-situacao"
                  value={situacao}
                  onChange={(e) => onChangeSituacao(e.target.value as SituacaoHistorico)}
                  className="rounded-xl border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-body text-body-md text-on-offwhite dark:text-on-charcoal-elevated"
                >
                  {SITUACOES_HISTORICO.map((sit) => (
                    <option key={sit} value={sit}>
                      {sit}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-xs">
                <button
                  type="button"
                  onClick={onFechar}
                  className="rounded-full border border-outline-light dark:border-outline-dark px-gutter-md py-gutter-md font-label text-label-lg text-on-offwhite dark:text-on-charcoal"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvando}
                  className="rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-gutter-md py-gutter-md font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change disabled:opacity-60"
                >
                  Salvar alterações
                </button>
              </div>
              {onExcluir && (
                <button
                  type="button"
                  onClick={onExcluir}
                  className="w-full inline-flex items-center justify-center gap-1.5 rounded-full py-2 font-label text-label-sm text-danger-light dark:text-danger hover:bg-light-error-container/50 dark:hover:bg-dark-error-container/30 transition-colors duration-state-change ease-state-change"
                >
                  <MaterialIcon name="delete" className="text-[16px]" />
                  <span>Excluir registro</span>
                </button>
              )}
            </form>
    </HistoricoModalShell>
  );
}

interface EditarSemestreAtivoModalProps {
  aberto: boolean;
  nome: string;
  dataInicio: string;
  dataFim: string;
  erro: string | null;
  salvando: boolean;
  onFechar: () => void;
  onChangeNome: (val: string) => void;
  onChangeDataInicio: (val: string) => void;
  onChangeDataFim: (val: string) => void;
  onSubmit: (e: React.FormEvent<HTMLFormElement>) => void;
}

export function EditarSemestreAtivoModal({
  aberto,
  nome,
  dataInicio,
  dataFim,
  erro,
  salvando,
  onFechar,
  onChangeNome,
  onChangeDataInicio,
  onChangeDataFim,
  onSubmit,
}: EditarSemestreAtivoModalProps) {
  return (
    <HistoricoModalShell
      aberto={aberto}
      backdropKey="modal-editar-semestre-backdrop"
      titulo="Editar semestre ativo"
      ariaLabelFechar="Fechar edição do semestre"
      onFechar={onFechar}
    >
      <form onSubmit={onSubmit} className="flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="edit-semestre-nome"
                  className="font-label text-label-sm uppercase text-offwhite-muted dark:text-on-canvas-muted"
                >
                  Nome do semestre
                </label>
                <input
                  id="edit-semestre-nome"
                  type="text"
                  required
                  placeholder="Ex.: 2026.2"
                  value={nome}
                  onChange={(e) => onChangeNome(e.target.value)}
                  className="rounded-xl border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-on-offwhite dark:text-on-charcoal-elevated"
                />
              </div>

              <div className="grid grid-cols-2 gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="edit-semestre-inicio"
                    className="font-label text-label-sm uppercase text-offwhite-muted dark:text-on-canvas-muted"
                  >
                    Data de início
                  </label>
                  <input
                    id="edit-semestre-inicio"
                    type="date"
                    required
                    value={dataInicio}
                    onChange={(e) => onChangeDataInicio(e.target.value)}
                    className="rounded-xl border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-on-offwhite dark:text-on-charcoal-elevated"
                  />
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="edit-semestre-fim"
                    className="font-label text-label-sm uppercase text-offwhite-muted dark:text-on-canvas-muted"
                  >
                    Data de término
                  </label>
                  <input
                    id="edit-semestre-fim"
                    type="date"
                    required
                    value={dataFim}
                    onChange={(e) => onChangeDataFim(e.target.value)}
                    className="rounded-xl border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-on-offwhite dark:text-on-charcoal-elevated"
                  />
                </div>
              </div>

              {erro && (
                <p className="font-body text-body-sm text-danger-light dark:text-danger">
                  {erro}
                </p>
              )}

              <div className="grid grid-cols-2 gap-gutter-sm pt-gutter-xs">
                <button
                  type="button"
                  onClick={onFechar}
                  className="rounded-full border border-outline-light dark:border-outline-dark px-gutter-md py-gutter-md font-label text-label-lg text-on-offwhite dark:text-on-charcoal"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={salvando}
                  className="rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-gutter-md py-gutter-md font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change disabled:opacity-60"
                >
                  {salvando ? 'Salvando...' : 'Salvar semestre'}
                </button>
              </div>
            </form>
    </HistoricoModalShell>
  );
}
