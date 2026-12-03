'use client';

import React, { useRef, useState } from 'react';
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
    <div className="min-h-screen bg-light-surface text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface flex flex-col justify-between px-page-margin py-gutter-xl">
      <div className="w-full max-w-md mx-auto flex flex-col gap-gutter-xl my-auto">
        <header className="flex flex-col gap-gutter-sm">
          <div className="flex items-center justify-between">
            <span className="font-headline text-headline-lg text-navy dark:text-dark-primary tracking-tight">
              semestra
            </span>
            <span className="rounded-full border border-light-outline-variant dark:border-dark-outline-variant px-gutter-sm py-gutter-xs text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant">
              100% offline
            </span>
          </div>
          <h1 className="font-display text-display-lg-mobile sm:text-display-lg text-light-on-surface dark:text-dark-on-surface">
            Seu semestre sob controle, sem planilhas.
          </h1>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Configure seu Curso e o Semestre ativo em menos de um minuto. Tudo fica salvo
            localmente no seu dispositivo.
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col gap-gutter-lg"
        >
          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="onboarding-faculdade"
              className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              Nome da faculdade
            </label>
            <input
              id="onboarding-faculdade"
              type="text"
              required
              placeholder="Ex.: Universidade Federal Fluminense"
              value={faculdade}
              onChange={(e) => setFaculdade(e.target.value)}
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
            />
          </div>

          <div className="flex flex-col gap-gutter-xs">
            <label
              htmlFor="onboarding-curso"
              className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
            >
              Nome do curso
            </label>
            <input
              id="onboarding-curso"
              type="text"
              required
              placeholder="Ex.: Engenharia de Software"
              value={nomeCurso}
              onChange={(e) => setNomeCurso(e.target.value)}
              className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
            />
          </div>

          <div className="grid grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="onboarding-carga"
                className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Carga horária total (h)
              </label>
              <input
                id="onboarding-carga"
                type="number"
                min={1}
                required
                value={cargaHorariaTotal}
                onChange={(e) => setCargaHorariaTotal(e.target.value)}
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="onboarding-semestre"
                className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Semestre atual
              </label>
              <input
                id="onboarding-semestre"
                type="text"
                required
                placeholder="2026.2"
                value={semestreNome}
                onChange={(e) => setSemestreNome(e.target.value)}
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="onboarding-inicio"
                className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Início
              </label>
              <input
                id="onboarding-inicio"
                type="date"
                required
                value={semestreInicio}
                onChange={(e) => setSemestreInicio(e.target.value)}
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="onboarding-fim"
                className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Término
              </label>
              <input
                id="onboarding-fim"
                type="date"
                required
                value={semestreFim}
                onChange={(e) => setSemestreFim(e.target.value)}
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
              />
            </div>
          </div>

          {erro && (
            <p
              role="alert"
              className="rounded border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container px-gutter-md py-gutter-sm text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
            >
              {erro}
            </p>
          )}

          <button
            type="submit"
            disabled={salvando}
            className="w-full rounded bg-navy text-on-navy px-gutter-lg py-gutter-md font-label text-label-lg hover:bg-light-primary transition-colors duration-state-change disabled:opacity-60"
          >
            {salvando ? 'Salvando...' : 'Começar no Semestra'}
          </button>
        </form>

        <footer className="flex flex-col gap-gutter-sm">
          <button
            type="button"
            disabled={salvando}
            onClick={() => void carregarDemonstracao()}
            className="w-full flex items-center justify-center gap-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-lg py-gutter-md font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
          >
            <MaterialIcon name="science" className="text-[20px]" />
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
            className="w-full flex items-center justify-center gap-gutter-sm rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-gutter-lg py-gutter-md font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
          >
            <MaterialIcon name="download" className="text-[20px]" />
            <span>Já tenho backup JSON</span>
          </button>

          <button
            type="button"
            disabled={salvando}
            onClick={() => void pularOnboarding()}
            className="w-full py-gutter-sm text-center font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant underline underline-offset-4 hover:text-light-on-surface dark:hover:text-dark-on-surface"
          >
            Pular por agora
          </button>
        </footer>
      </div>

      {backupPendente && (
        <ImportarBackupModal
          backup={backupPendente}
          estadoAtual={state}
          mostrarOpcaoBackupAtual={false}
          onConfirmar={handleConfirmarBackup}
          onCancelar={() => setBackupPendente(null)}
        />
      )}
    </div>
  );
}
