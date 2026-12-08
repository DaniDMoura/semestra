'use client';

import React, { useState } from 'react';
import { motion } from 'motion/react';
import { SemestraBackup, SemestraState } from '@/domain/types';
import { calcularResumoArmazenamento, resumirBackup } from '@/domain/backup';
import { formatarDataDDMMYYYY, formatarHoras } from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';

export function lerArquivoComoTexto(file: File): Promise<string> {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo selecionado.'));
    reader.readAsText(file);
  });
}

export function baixarArquivoBackupJson(backup: SemestraBackup, prefixo = 'semestra-backup') {
  const dataSlug = new Date().toISOString().slice(0, 10);
  const nomeArquivo = `${prefixo}-${dataSlug}.json`;
  const conteudo = JSON.stringify(backup, null, 2);
  const blob = new Blob([conteudo], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = nomeArquivo;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

interface ImportarBackupModalProps {
  backup: SemestraBackup;
  estadoAtual: SemestraState;
  mostrarOpcaoBackupAtual: boolean;
  onExportarAtual?: () => Promise<SemestraBackup>;
  onConfirmar: (backup: SemestraBackup) => Promise<void>;
  onCancelar: () => void;
}

export function ImportarBackupModal({
  backup,
  estadoAtual,
  mostrarOpcaoBackupAtual,
  onExportarAtual,
  onConfirmar,
  onCancelar,
}: ImportarBackupModalProps) {
  const [baixarAntes, setBaixarAntes] = useState(mostrarOpcaoBackupAtual);
  const [importando, setImportando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const resumoAtual = calcularResumoArmazenamento(estadoAtual);
  const resumoNovo = resumirBackup(backup);
  const dataExportacao = resumoNovo.exportedAt
    ? formatarDataDDMMYYYY(resumoNovo.exportedAt.slice(0, 10))
    : null;

  async function handleConfirmar() {
    setErro(null);
    setImportando(true);
    try {
      if (baixarAntes && mostrarOpcaoBackupAtual && onExportarAtual) {
        const snapshotAtual = await onExportarAtual();
        baixarArquivoBackupJson(snapshotAtual, 'semestra-backup-seguranca');
      }
      await onConfirmar(backup);
    } catch (err) {
      setErro(
        err instanceof Error
          ? err.message
          : 'Não foi possível restaurar o backup. Tente novamente.',
      );
      setImportando(false);
    }
  }

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Confirmar restauração de backup"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.16, ease: 'easeOut' }}
      className="fixed inset-0 z-40 bg-canvas/70 flex items-end sm:items-center justify-center p-0 sm:p-gutter-lg"
      onClick={() => {
        if (!importando) onCancelar();
      }}
    >
      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 10 }}
        transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
        className="w-full max-w-lg rounded-t-2xl sm:rounded-2xl bg-white text-on-offwhite dark:bg-charcoal dark:text-on-charcoal border-t sm:border border-outline-light dark:border-outline-dark p-gutter-xl flex flex-col gap-gutter-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-gutter-md">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-md text-on-offwhite dark:text-on-charcoal">
              Confirmar restauração de backup
            </h2>
            <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
              Os dados locais atuais serão substituídos atomicamente pelo conteúdo do arquivo JSON.
            </p>
          </div>
          <button
            type="button"
            disabled={importando}
            aria-label="Fechar confirmação de backup"
            onClick={onCancelar}
            className="w-9 h-9 shrink-0 rounded-full border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated flex items-center justify-center text-offwhite-muted dark:text-on-canvas-muted hover:text-on-offwhite dark:hover:text-on-charcoal transition-colors duration-state-change ease-state-change"
          >
            <MaterialIcon name="close" className="text-[20px]" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-sm">
          {mostrarOpcaoBackupAtual && (
            <div className="rounded-xl border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-canvas p-gutter-md flex flex-col gap-gutter-xs">
              <span className="font-label text-label-sm uppercase text-offwhite-muted dark:text-on-canvas-muted">
                Estado atual
              </span>
              <p className="font-title text-title-md text-on-offwhite dark:text-on-charcoal truncate">
                {estadoAtual.curso?.nome ?? 'Sem curso configurado'}
              </p>
              <p className="font-metric tabular-nums text-metric-sm text-offwhite-muted dark:text-on-canvas-muted">
                {resumoAtual.totalSemestres} semestres · {resumoAtual.totalMaterias} matérias
              </p>
              <p className="font-metric tabular-nums text-metric-sm text-offwhite-muted dark:text-on-canvas-muted">
                {formatarHoras(resumoAtual.horasConcluidas)} concluídas
              </p>
            </div>
          )}

          <div
            className={`rounded-xl bg-navy text-on-navy p-gutter-md flex flex-col gap-gutter-xs ${
              mostrarOpcaoBackupAtual ? '' : 'sm:col-span-2'
            }`}
          >
            <span className="font-label text-label-sm uppercase text-blue-light">
              Backup a importar
            </span>
            <p className="font-title text-title-md text-on-navy truncate">
              {resumoNovo.nomeCurso ?? 'Curso não informado'}
            </p>
            {resumoNovo.faculdade && (
              <p className="font-body text-body-sm text-blue-light truncate">
                {resumoNovo.faculdade}
              </p>
            )}
            <p className="font-metric tabular-nums text-metric-sm text-blue-tint">
              {resumoNovo.totalSemestres} semestres · {resumoNovo.totalMaterias} matérias
            </p>
            <p className="font-metric tabular-nums text-metric-sm text-blue-light">
              {formatarHoras(resumoNovo.horasConcluidas)} concluídas
              {dataExportacao ? ` · Exportado em ${dataExportacao}` : ''}
            </p>
          </div>
        </div>

        {mostrarOpcaoBackupAtual && (
          <label className="flex items-start gap-gutter-sm rounded-xl border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-canvas p-gutter-md cursor-pointer">
            <input
              type="checkbox"
              checked={baixarAntes}
              onChange={(e) => setBaixarAntes(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded accent-navy"
            />
            <span className="font-body text-body-sm text-on-offwhite dark:text-on-charcoal">
              Baixar backup automático do estado atual antes de substituir os dados locais
            </span>
          </label>
        )}

        {erro && (
          <p
            role="alert"
            className="rounded-xl border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container px-gutter-md py-gutter-sm text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
          >
            {erro}
          </p>
        )}

        <div className="grid grid-cols-2 gap-gutter-sm">
          <button
            type="button"
            disabled={importando}
            onClick={onCancelar}
            className="rounded-full border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-3 font-label text-label-lg text-on-offwhite dark:text-on-charcoal hover:bg-bar-inactive/60 dark:hover:bg-blue-mid transition-colors duration-state-change ease-state-change"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={importando}
            onClick={() => void handleConfirmar()}
            className="rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-gutter-md py-3 font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change disabled:opacity-60"
          >
            {importando ? 'Restaurando...' : 'Confirmar restauração'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}
