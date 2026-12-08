'use client';

import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useSemestra } from '@/context/SemestraProvider';
import { SemestraBackup } from '@/domain/types';
import { validarBackupJson } from '@/domain/backup';
import { MaterialIcon } from './MaterialIcon';
import { ImportarBackupModal, lerArquivoComoTexto } from './ImportarBackupModal';

function defaultsDoSemestreAtual() {
  const hoje = new Date();
  const ano = hoje.getFullYear();
  const segundoSemestre = hoje.getMonth() >= 6;
  return {
    nome: `${ano}.${segundoSemestre ? '2' : '1'}`,
    inicio: segundoSemestre ? `${ano}-08-10` : `${ano}-03-09`,
    fim: segundoSemestre ? `${ano}-12-18` : `${ano}-07-17`,
  };
}

const INPUT_CLASS =
  'w-full rounded-xl border border-light-outline-variant/70 dark:border-nocturne-border bg-white dark:bg-nocturne-canvas px-4 py-3 text-body-md text-bento-ink dark:text-nocturne-ink placeholder:text-bento-muted/70 dark:placeholder:text-nocturne-muted/60 focus:outline-none focus:border-navy dark:focus:border-midnight-accent transition-colors duration-state-change';

const LABEL_CLASS =
  'font-label text-label-sm text-navy dark:text-midnight-accent';

export function OnboardingView() {
  const { state, concluirOnboarding, pularOnboarding, carregarDemonstracao, importarBackupJson } =
    useSemestra();

  const defaults = defaultsDoSemestreAtual();
  const [faculdade, setFaculdade] = useState('');
  const [nomeCurso, setNomeCurso] = useState('');
  const [cargaHorariaTotal, setCargaHorariaTotal] = useState('3200');
  const [semestreNome, setSemestreNome] = useState(defaults.nome);
  const [semestreInicio, setSemestreInicio] = useState(defaults.inicio);
  const [semestreFim, setSemestreFim] = useState(defaults.fim);
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [backupPendente, setBackupPendente] = useState<SemestraBackup | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(null);

    if (!faculdade.trim() || !nomeCurso.trim() || !semestreNome.trim()) {
      setErro('Preencha o nome da faculdade, o nome do curso e o semestre atual.');
      return;
    }

    const carga = Number(cargaHorariaTotal);
    if (!Number.isFinite(carga) || carga <= 0) {
      setErro('Informe uma carga horária total válida em horas.');
      return;
    }

    setSalvando(true);
    try {
      await concluirOnboarding({
        faculdade: faculdade.trim(),
        nomeCurso: nomeCurso.trim(),
        cargaHorariaTotal: carga,
        semestreNome: semestreNome.trim(),
        semestreInicio,
        semestreFim,
      });
    } catch {
      setErro('Não foi possível salvar seus dados localmente. Tente novamente.');
    } finally {
      setSalvando(false);
    }
  }

  async function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErro(null);
    try {
      const text = await lerArquivoComoTexto(file);
      let parsed: unknown;
      try {
        parsed = JSON.parse(text);
      } catch {
        throw new Error('Arquivo JSON malformado. Não foi possível ler o conteúdo.');
      }
      const validado = validarBackupJson(parsed);
      setBackupPendente(validado);
    } catch (err) {
      setErro(
        err instanceof Error
          ? err.message
          : 'Arquivo JSON inválido. Verifique o backup e tente novamente.',
      );
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  async function handleConfirmarBackup(backup: SemestraBackup) {
    await importarBackupJson(backup);
    setBackupPendente(null);
  }

  return (
    <div className="min-h-screen bg-light-surface text-light-on-surface dark:bg-nocturne-canvas dark:text-nocturne-ink flex flex-col justify-between px-gutter-lg py-gutter-xl">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
        className="w-full max-w-md mx-auto flex flex-col gap-gutter-xl my-auto"
      >
        <header className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between gap-gutter-sm">
            <span className="font-label text-label-sm text-navy dark:text-midnight-accent tracking-tight">
              semestra · v1.1
            </span>
            <span className="rounded-full border border-light-outline-variant/60 dark:border-nocturne-border bg-bento-surface dark:bg-nocturne-surface px-3 py-1 font-metric text-label-sm text-bento-muted dark:text-nocturne-muted">
              100% offline
            </span>
          </div>

          <div className="flex flex-col gap-gutter-sm">
            <h1 className="font-display text-display-lg-mobile sm:text-display-lg tracking-tight text-light-on-surface dark:text-nocturne-ink">
              Seu semestre sob controle, sem planilhas.
            </h1>
            <p className="font-body text-body-md text-light-on-surface-variant dark:text-nocturne-muted">
              Configure seu Curso e o Semestre ativo em menos de um minuto. Tudo fica salvo
              localmente no seu dispositivo.
            </p>
          </div>
        </header>

        <form
          onSubmit={handleSubmit}
          className="rounded-2xl border border-light-outline-variant/50 dark:border-nocturne-border bg-bento-surface/80 dark:bg-nocturne-surface p-gutter-xl flex flex-col gap-gutter-md"
        >
          <div className="flex flex-col gap-1.5">
            <label htmlFor="onboarding-faculdade" className={LABEL_CLASS}>
              Nome da faculdade
            </label>
            <input
              id="onboarding-faculdade"
              type="text"
              required
              placeholder="Ex.: Universidade Federal Fluminense"
              value={faculdade}
              onChange={(e) => setFaculdade(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="onboarding-curso" className={LABEL_CLASS}>
              Nome do curso
            </label>
            <input
              id="onboarding-curso"
              type="text"
              required
              placeholder="Ex.: Engenharia de Software"
              value={nomeCurso}
              onChange={(e) => setNomeCurso(e.target.value)}
              className={INPUT_CLASS}
            />
          </div>

          <div className="grid grid-cols-2 gap-gutter-sm">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="onboarding-carga" className={LABEL_CLASS}>
                Carga horária total (h)
              </label>
              <input
                id="onboarding-carga"
                type="number"
                min={1}
                required
                value={cargaHorariaTotal}
                onChange={(e) => setCargaHorariaTotal(e.target.value)}
                className={`${INPUT_CLASS} font-metric tabular-nums`}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="onboarding-semestre" className={LABEL_CLASS}>
                Semestre atual
              </label>
              <input
                id="onboarding-semestre"
                type="text"
                required
                placeholder="2026.2"
                value={semestreNome}
                onChange={(e) => setSemestreNome(e.target.value)}
                className={`${INPUT_CLASS} font-metric tabular-nums`}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-gutter-sm">
            <div className="flex flex-col gap-1.5">
              <label htmlFor="onboarding-inicio" className={LABEL_CLASS}>
                Início
              </label>
              <input
                id="onboarding-inicio"
                type="date"
                required
                value={semestreInicio}
                onChange={(e) => setSemestreInicio(e.target.value)}
                className={`${INPUT_CLASS} font-metric tabular-nums`}
              />
            </div>

            <div className="flex flex-col gap-1.5">
              <label htmlFor="onboarding-fim" className={LABEL_CLASS}>
                Término
              </label>
              <input
                id="onboarding-fim"
                type="date"
                required
                value={semestreFim}
                onChange={(e) => setSemestreFim(e.target.value)}
                className={`${INPUT_CLASS} font-metric tabular-nums`}
              />
            </div>
          </div>

          <AnimatePresence initial={false}>
            {erro && (
              <motion.p
                key="onboarding-erro"
                role="alert"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                className="rounded-xl border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container px-gutter-md py-gutter-sm text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
              >
                {erro}
              </motion.p>
            )}
          </AnimatePresence>

          <button
            type="submit"
            disabled={salvando}
            className="w-full mt-1 rounded-full bg-navy text-on-navy dark:bg-bento-surface dark:text-bento-ink py-3.5 px-6 flex items-center justify-center gap-2 font-label text-label-lg hover:bg-light-primary dark:hover:bg-white transition-colors duration-state-change disabled:opacity-60"
          >
            <span>{salvando ? 'Salvando...' : 'Começar no Semestra'}</span>
            <MaterialIcon name="arrow_forward" className="text-[18px]" />
          </button>
        </form>

        <footer className="flex flex-col gap-gutter-sm">
          <button
            type="button"
            disabled={salvando}
            onClick={() => void carregarDemonstracao()}
            className="w-full flex items-center justify-center gap-gutter-sm rounded-full border border-light-outline-variant/60 dark:border-nocturne-border bg-bento-surface dark:bg-nocturne-surface px-gutter-lg py-3 font-label text-label-lg text-bento-ink dark:text-nocturne-ink hover:bg-white dark:hover:bg-nocturne-surface-elevated transition-colors duration-state-change"
          >
            <MaterialIcon name="science" className="text-[18px] text-navy dark:text-midnight-accent" />
            <span>Carregar dados de demonstração</span>
          </button>

          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
            aria-label="Selecionar arquivo de backup JSON"
          />

          <button
            type="button"
            disabled={salvando}
            onClick={() => fileInputRef.current?.click()}
            className="w-full flex items-center justify-center gap-gutter-sm rounded-full border border-light-outline-variant/60 dark:border-nocturne-border bg-bento-surface dark:bg-nocturne-surface px-gutter-lg py-3 font-label text-label-lg text-bento-ink dark:text-nocturne-ink hover:bg-white dark:hover:bg-nocturne-surface-elevated transition-colors duration-state-change"
          >
            <MaterialIcon name="download" className="text-[18px] text-navy dark:text-midnight-accent" />
            <span>Já tenho backup JSON</span>
          </button>

          <button
            type="button"
            disabled={salvando}
            onClick={() => void pularOnboarding()}
            className="w-full py-gutter-sm text-center font-body text-body-md text-light-on-surface-variant dark:text-nocturne-muted underline underline-offset-4 hover:text-light-on-surface dark:hover:text-nocturne-ink transition-colors duration-state-change"
          >
            Pular por agora
          </button>
        </footer>
      </motion.div>

      <AnimatePresence>
        {backupPendente && (
          <ImportarBackupModal
            key="onboarding-import-modal"
            backup={backupPendente}
            estadoAtual={state}
            mostrarOpcaoBackupAtual={false}
            onConfirmar={handleConfirmarBackup}
            onCancelar={() => setBackupPendente(null)}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
