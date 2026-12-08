'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useSemestra } from '@/context/SemestraProvider';
import { useReleases } from '@/context/ReleasesProvider';
import { REGRAS_APROVACAO_PADRAO, SemestraBackup, TemaPreferencia } from '@/domain/types';
import { calcularResumoArmazenamento, validarBackupJson } from '@/domain/backup';
import { formatarHoras, formatarNotaPtBr } from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';
import {
  baixarArquivoBackupJson,
  ImportarBackupModal,
  lerArquivoComoTexto,
} from './ImportarBackupModal';

const OPCOES_TEMA: { id: TemaPreferencia; label: string; icon: string }[] = [
  { id: 'light', label: 'Claro', icon: 'light_mode' },
  { id: 'dark', label: 'Escuro', icon: 'dark_mode' },
  { id: 'system', label: 'Sistema', icon: 'contrast' },
];

function formatarTamanhoBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1).replace('.', ',')} KB`;
  return `${(kb / 1024).toFixed(2).replace('.', ',')} MB`;
}

export function AjustesView() {
  const {
    state,
    semestreAtivo,
    atualizarCurso,
    atualizarSemestre,
    alterarTema,
    exportarBackupJson,
    importarBackupJson,
    limparTodosOsDados,
  } = useSemestra();
  const { currentVersion, abrirHistorico } = useReleases();

  // Estado do formulário Meu Curso
  const [faculdade, setFaculdade] = useState(state.curso?.faculdade ?? '');
  const [nomeCurso, setNomeCurso] = useState(state.curso?.nome ?? '');
  const [inicioCurso, setInicioCurso] = useState(state.curso?.inicioCurso ?? '');
  const [previsaoTermino, setPrevisaoTermino] = useState(state.curso?.previsaoTermino ?? '');
  const [cargaHorariaTotal, setCargaHorariaTotal] = useState(
    String(state.curso?.cargaHorariaTotal ?? 3200),
  );
  const [metaHorasComplementares, setMetaHorasComplementares] = useState(
    String(state.curso?.metaHorasComplementares ?? 0),
  );
  const [limiteFaltas, setLimiteFaltas] = useState(
    String(state.curso?.limiteFaltasPercentual ?? 25),
  );
  const [mediaDireta, setMediaDireta] = useState(
    String(state.curso?.regrasAprovacao.mediaDireta ?? REGRAS_APROVACAO_PADRAO.mediaDireta),
  );
  const [faixaVsMin, setFaixaVsMin] = useState(
    String(state.curso?.regrasAprovacao.faixaVsMin ?? REGRAS_APROVACAO_PADRAO.faixaVsMin),
  );
  const [notaMinimaVs, setNotaMinimaVs] = useState(
    String(state.curso?.regrasAprovacao.notaMinimaVs ?? REGRAS_APROVACAO_PADRAO.notaMinimaVs),
  );
  const [erroCurso, setErroCurso] = useState<string | null>(null);
  const [salvandoCurso, setSalvandoCurso] = useState(false);

  // Estado do formulário Semestre Ativo
  const [semestreNome, setSemestreNome] = useState(semestreAtivo?.nome ?? '');
  const [semestreInicio, setSemestreInicio] = useState(semestreAtivo?.dataInicio ?? '');
  const [semestreFim, setSemestreFim] = useState(semestreAtivo?.dataFim ?? '');
  const [erroSemestre, setErroSemestre] = useState<string | null>(null);
  const [salvandoSemestre, setSalvandoSemestre] = useState(false);

  // Estado de Backup e Reset
  const [erroBackup, setErroBackup] = useState<string | null>(null);
  const [backupPendente, setBackupPendente] = useState<SemestraBackup | null>(null);
  const [resetModalAberto, setResetModalAberto] = useState(false);
  const [limpandoDados, setLimpandoDados] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sincroniza formulários quando o estado carregado ou restaurado muda
  useEffect(() => {
    if (!state.curso) return;
    setFaculdade(state.curso.faculdade);
    setNomeCurso(state.curso.nome);
    setInicioCurso(state.curso.inicioCurso ?? '');
    setPrevisaoTermino(state.curso.previsaoTermino ?? '');
    setCargaHorariaTotal(String(state.curso.cargaHorariaTotal));
    setMetaHorasComplementares(String(state.curso.metaHorasComplementares ?? 0));
    setLimiteFaltas(String(state.curso.limiteFaltasPercentual));
    setMediaDireta(String(state.curso.regrasAprovacao.mediaDireta));
    setFaixaVsMin(String(state.curso.regrasAprovacao.faixaVsMin));
    setNotaMinimaVs(String(state.curso.regrasAprovacao.notaMinimaVs));
  }, [state.curso]);

  useEffect(() => {
    if (!semestreAtivo) return;
    setSemestreNome(semestreAtivo.nome);
    setSemestreInicio(semestreAtivo.dataInicio);
    setSemestreFim(semestreAtivo.dataFim);
  }, [semestreAtivo]);

  useEffect(() => {
    return () => {
      if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    };
  }, []);

  function exibirToast(mensagem: string) {
    setToast(mensagem);
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    toastTimeoutRef.current = setTimeout(() => {
      setToast(null);
    }, 3500);
  }

  const resumoArmazenamento = useMemo(() => calcularResumoArmazenamento(state), [state]);

  const previewMediaDireta = Number(mediaDireta.replace(',', '.'));
  const previewFaixaVsMin = Number(faixaVsMin.replace(',', '.'));
  const previewNotaMinimaVs = Number(notaMinimaVs.replace(',', '.'));

  async function handleSalvarCurso(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErroCurso(null);

    const carga = Number(cargaHorariaTotal);
    const metaComplementares = Number(metaHorasComplementares === '' ? 0 : metaHorasComplementares);
    const limite = Number(limiteFaltas);
    const media = Number(mediaDireta.replace(',', '.'));
    const vsMin = Number(faixaVsMin.replace(',', '.'));
    const vsAprov = Number(notaMinimaVs.replace(',', '.'));

    if (!faculdade.trim() || !nomeCurso.trim()) {
      setErroCurso('Informe o nome da faculdade e o nome do Curso.');
      return;
    }
    if (!Number.isFinite(carga) || carga <= 0) {
      setErroCurso('Informe uma carga horária total válida em horas.');
      return;
    }
    if (!Number.isFinite(metaComplementares) || metaComplementares < 0) {
      setErroCurso('A meta de horas complementares deve ser maior ou igual a zero.');
      return;
    }
    if (!Number.isFinite(limite) || limite < 0 || limite > 100) {
      setErroCurso('O limite de faltas deve estar entre 0% e 100%.');
      return;
    }
    if (
      !Number.isFinite(media) ||
      !Number.isFinite(vsMin) ||
      !Number.isFinite(vsAprov) ||
      vsMin < 0 ||
      media > 10 ||
      vsMin > media ||
      vsAprov < 0 ||
      vsAprov > 10
    ) {
      setErroCurso(
        'Verifique as regras de aprovação: valores entre 0 e 10, com Mínimo para VS menor ou igual à Média direta.',
      );
      return;
    }

    setSalvandoCurso(true);
    try {
      await atualizarCurso({
        faculdade: faculdade.trim(),
        nome: nomeCurso.trim(),
        inicioCurso: inicioCurso.trim() || undefined,
        previsaoTermino: previsaoTermino.trim() || undefined,
        cargaHorariaTotal: carga,
        metaHorasComplementares: metaComplementares,
        limiteFaltasPercentual: limite,
        regrasAprovacao: {
          mediaDireta: media,
          faixaVsMin: vsMin,
          notaMinimaVs: vsAprov,
        },
      });
      exibirToast('Configurações do Curso salvas com sucesso.');
    } catch (err) {
      setErroCurso(
        err instanceof Error ? err.message : 'Não foi possível salvar as configurações.',
      );
    } finally {
      setSalvandoCurso(false);
    }
  }

  async function handleSalvarSemestre(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!semestreAtivo) return;
    setErroSemestre(null);

    if (!semestreNome.trim() || !semestreInicio || !semestreFim) {
      setErroSemestre('Preencha o nome, a data de início e a data de término do Semestre.');
      return;
    }

    setSalvandoSemestre(true);
    try {
      await atualizarSemestre(semestreAtivo.id, {
        nome: semestreNome.trim(),
        dataInicio: semestreInicio,
        dataFim: semestreFim,
      });
      exibirToast('Semestre atualizado com sucesso.');
    } catch (err) {
      setErroSemestre(err instanceof Error ? err.message : 'Não foi possível salvar o Semestre.');
    } finally {
      setSalvandoSemestre(false);
    }
  }

  async function handleAlterarTema(tema: TemaPreferencia) {
    await alterarTema(tema);
    const label = OPCOES_TEMA.find((o) => o.id === tema)?.label ?? tema;
    exibirToast(`Aparência alterada para ${label}.`);
  }

  async function handleExportarJson() {
    setErroBackup(null);
    try {
      const snapshot = await exportarBackupJson();
      baixarArquivoBackupJson(snapshot, 'semestra-backup');
      exibirToast('Backup JSON exportado.');
    } catch {
      setErroBackup('Não foi possível exportar o backup JSON.');
    }
  }

  async function handleSelecionarArquivoBackup(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErroBackup(null);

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
      setErroBackup(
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

  async function handleConfirmarImportacao(backup: SemestraBackup) {
    await importarBackupJson(backup);
    setBackupPendente(null);
    exibirToast('Backup restaurado com sucesso.');
  }

  async function handleConfirmarReset() {
    setLimpandoDados(true);
    try {
      await limparTodosOsDados();
      setResetModalAberto(false);
    } finally {
      setLimpandoDados(false);
    }
  }

  return (
    <div className="flex flex-col gap-gutter-xl">
      <header className="flex flex-wrap items-baseline justify-between gap-gutter-sm border-b border-light-outline-variant dark:border-dark-outline-variant pb-gutter-md">
        <h1 className="font-display text-display-lg-mobile lg:text-display-lg">Ajustes</h1>
        <span className="font-metric text-metric-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          v{currentVersion} PWA · Armazenamento local
        </span>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Coluna Esquerda (7 cols desktop): Meu Curso */}
        <section className="lg:col-span-7 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-gutter-xs">
            <h2 className="font-headline text-headline-md">Meu Curso</h2>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Defina os dados institucionais, carga horária total e regras de aprovação usadas nos
              cálculos do Semestra.
            </p>
          </div>

          <form onSubmit={handleSalvarCurso} className="flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="ajustes-faculdade"
                className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Nome da faculdade
              </label>
              <input
                id="ajustes-faculdade"
                type="text"
                required
                value={faculdade}
                onChange={(e) => setFaculdade(e.target.value)}
                placeholder="Ex.: Universidade Federal Fluminense"
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
              />
            </div>

            <div className="flex flex-col gap-gutter-xs">
              <label
                htmlFor="ajustes-curso"
                className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
              >
                Nome do curso
              </label>
              <input
                id="ajustes-curso"
                type="text"
                required
                value={nomeCurso}
                onChange={(e) => setNomeCurso(e.target.value)}
                placeholder="Ex.: Engenharia de Software"
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="ajustes-inicio-curso"
                  className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Início do curso
                </label>
                <input
                  id="ajustes-inicio-curso"
                  type="date"
                  value={inicioCurso}
                  onChange={(e) => setInicioCurso(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
                />
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="ajustes-previsao-termino"
                  className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Previsão de término
                </label>
                <input
                  id="ajustes-previsao-termino"
                  type="date"
                  value={previsaoTermino}
                  onChange={(e) => setPrevisaoTermino(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="ajustes-carga-horaria"
                  className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Carga horária total (h)
                </label>
                <input
                  id="ajustes-carga-horaria"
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
                  htmlFor="ajustes-meta-complementares"
                  className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Meta de horas complementares (h)
                </label>
                <input
                  id="ajustes-meta-complementares"
                  type="number"
                  min={0}
                  required
                  value={metaHorasComplementares}
                  onChange={(e) => setMetaHorasComplementares(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
                />
              </div>

              <div className="flex flex-col gap-gutter-xs">
                <label
                  htmlFor="ajustes-limite-faltas"
                  className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                >
                  Limite de faltas (%)
                </label>
                <input
                  id="ajustes-limite-faltas"
                  type="number"
                  min={0}
                  max={100}
                  required
                  value={limiteFaltas}
                  onChange={(e) => setLimiteFaltas(e.target.value)}
                  className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
                />
              </div>
            </div>

            <div className="border-t border-light-outline-variant dark:border-dark-outline-variant pt-gutter-md flex flex-col gap-gutter-md">
              <div className="flex flex-col gap-gutter-xs">
                <h3 className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  Regras de aprovação
                </h3>
                {Number.isFinite(previewMediaDireta) &&
                  Number.isFinite(previewFaixaVsMin) &&
                  Number.isFinite(previewNotaMinimaVs) && (
                    <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                      Aprovado direto ≥ {formatarNotaPtBr(previewMediaDireta)} · Faixa de VS:{' '}
                      {formatarNotaPtBr(previewFaixaVsMin)} a{' '}
                      {formatarNotaPtBr(Math.max(0, previewMediaDireta - 0.1))} · Reprovação direta{' '}
                      {'<'} {formatarNotaPtBr(previewFaixaVsMin)} · VS ≥{' '}
                      {formatarNotaPtBr(previewNotaMinimaVs)} aprova.
                    </p>
                  )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="ajustes-media-direta"
                    className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    Média direta
                  </label>
                  <input
                    id="ajustes-media-direta"
                    type="number"
                    step="0.1"
                    min={0}
                    max={10}
                    required
                    value={mediaDireta}
                    onChange={(e) => setMediaDireta(e.target.value)}
                    className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
                  />
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="ajustes-faixa-vs-min"
                    className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    Mínimo para VS
                  </label>
                  <input
                    id="ajustes-faixa-vs-min"
                    type="number"
                    step="0.1"
                    min={0}
                    max={10}
                    required
                    value={faixaVsMin}
                    onChange={(e) => setFaixaVsMin(e.target.value)}
                    className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
                  />
                </div>

                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="ajustes-nota-minima-vs"
                    className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    Nota mínima na VS
                  </label>
                  <input
                    id="ajustes-nota-minima-vs"
                    type="number"
                    step="0.1"
                    min={0}
                    max={10}
                    required
                    value={notaMinimaVs}
                    onChange={(e) => setNotaMinimaVs(e.target.value)}
                    className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
                  />
                </div>
              </div>
            </div>

            {erroCurso && (
              <p
                role="alert"
                className="rounded border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container px-gutter-md py-gutter-sm text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
              >
                {erroCurso}
              </p>
            )}

            <button
              type="submit"
              disabled={salvandoCurso}
              className="w-full rounded bg-navy text-on-navy px-gutter-lg py-gutter-md font-label text-label-lg hover:bg-light-primary transition-colors duration-state-change disabled:opacity-60"
            >
              {salvandoCurso ? 'Salvando...' : 'Salvar configurações'}
            </button>
          </form>
        </section>

        {/* Coluna Direita (5 cols desktop): Aparência, Semestre Ativo e Dados & Backup */}
        <div className="lg:col-span-5 flex flex-col gap-gutter-xl">
          {/* Aparência */}
          <section className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col gap-gutter-md">
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-md">Aparência</h2>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Escolha o tema da interface. A alteração é aplicada imediatamente e salva
                localmente.
              </p>
            </div>
            <div
              role="radiogroup"
              aria-label="Tema da interface"
              className="grid grid-cols-3 gap-gutter-xs p-gutter-xs rounded bg-light-surface-container-high dark:bg-dark-surface-container border border-light-outline-variant dark:border-dark-outline-variant"
            >
              {OPCOES_TEMA.map((opcao) => {
                const ativo = state.preferencias.tema === opcao.id;
                return (
                  <button
                    key={opcao.id}
                    type="button"
                    role="radio"
                    aria-checked={ativo}
                    onClick={() => void handleAlterarTema(opcao.id)}
                    className={`flex items-center justify-center gap-gutter-xs rounded-sm py-gutter-sm font-label text-label-sm transition-colors duration-state-change ${
                      ativo
                        ? 'bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary'
                        : 'text-light-on-surface-variant dark:text-dark-on-surface-variant'
                    }`}
                  >
                    <MaterialIcon name={opcao.icon} className="text-[18px]" />
                    <span>{opcao.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Semestre Ativo (mobile & desktop parity) */}
          {semestreAtivo && (
            <section className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col gap-gutter-md">
              <div className="flex items-baseline justify-between gap-gutter-sm">
                <h2 className="font-headline text-headline-md">Semestre Ativo</h2>
                <span className="font-metric tabular-nums text-metric-sm text-navy dark:text-dark-primary">
                  {semestreAtivo.nome}
                </span>
              </div>

              <form onSubmit={handleSalvarSemestre} className="flex flex-col gap-gutter-md">
                <div className="flex flex-col gap-gutter-xs">
                  <label
                    htmlFor="ajustes-semestre-nome"
                    className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                  >
                    Nome do semestre
                  </label>
                  <input
                    id="ajustes-semestre-nome"
                    type="text"
                    required
                    value={semestreNome}
                    onChange={(e) => setSemestreNome(e.target.value)}
                    placeholder="Ex.: 2026.2"
                    className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
                  />
                </div>

                <div className="grid grid-cols-2 gap-gutter-md">
                  <div className="flex flex-col gap-gutter-xs">
                    <label
                      htmlFor="ajustes-semestre-inicio"
                      className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      Início do semestre
                    </label>
                    <input
                      id="ajustes-semestre-inicio"
                      type="date"
                      required
                      value={semestreInicio}
                      onChange={(e) => setSemestreInicio(e.target.value)}
                      className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
                    />
                  </div>

                  <div className="flex flex-col gap-gutter-xs">
                    <label
                      htmlFor="ajustes-semestre-fim"
                      className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
                    >
                      Término do semestre
                    </label>
                    <input
                      id="ajustes-semestre-fim"
                      type="date"
                      required
                      value={semestreFim}
                      onChange={(e) => setSemestreFim(e.target.value)}
                      className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-metric tabular-nums text-body-md text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:border-navy dark:focus:border-dark-primary"
                    />
                  </div>
                </div>

                {erroSemestre && (
                  <p
                    role="alert"
                    className="rounded border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container px-gutter-md py-gutter-sm text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
                  >
                    {erroSemestre}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={salvandoSemestre}
                  className="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-gutter-lg py-gutter-sm font-label text-label-lg text-navy dark:text-dark-primary hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors duration-state-change disabled:opacity-60"
                >
                  {salvandoSemestre ? 'Salvando...' : 'Salvar semestre'}
                </button>
              </form>

              <div className="border-t border-light-outline-variant dark:border-dark-outline-variant pt-gutter-md">
                <Link
                  href="/semestres/fechar"
                  className="w-full inline-flex items-center justify-center gap-gutter-xs rounded bg-navy text-on-navy px-gutter-lg py-gutter-md font-label text-label-lg hover:bg-light-primary transition-colors duration-state-change"
                >
                  <MaterialIcon name="task_alt" className="text-[20px]" />
                  <span>Fechar Semestre / Iniciar Novo</span>
                </Link>
              </div>
            </section>
          )}

          {/* Dados & Backup */}
          <section className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col gap-gutter-md">
            <div className="flex items-baseline justify-between gap-gutter-sm">
              <h2 className="font-headline text-headline-md">Dados & Backup</h2>
              <span className="font-metric tabular-nums text-metric-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {formatarTamanhoBytes(resumoArmazenamento.tamanhoEstimadoBytes)}
              </span>
            </div>

            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Armazenamento local no navegador (IndexedDB). Exporte seu backup JSON regularmente
              para migrar de dispositivo ou manter uma cópia segura.
            </p>

            {/* Resumo de Armazenamento Local */}
            <div className="grid grid-cols-2 gap-gutter-sm">
              <div className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md flex flex-col gap-gutter-xs">
                <span className="font-metric tabular-nums text-metric-lg text-navy dark:text-dark-primary">
                  {resumoArmazenamento.totalMaterias}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Matérias salvas · {resumoArmazenamento.totalSemestres} semestres
                </span>
              </div>

              <div className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-gutter-md flex flex-col gap-gutter-xs">
                <span className="font-metric tabular-nums text-metric-lg text-navy dark:text-dark-primary">
                  {formatarHoras(resumoArmazenamento.horasConcluidas)}
                </span>
                <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Histórico registrado
                </span>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleSelecionarArquivoBackup}
              className="hidden"
              aria-label="Selecionar arquivo de backup JSON"
            />

            <div className="grid grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                onClick={() => void handleExportarJson()}
                className="flex items-center justify-center gap-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-gutter-md py-gutter-md font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors duration-state-change"
              >
                <MaterialIcon name="upload_file" className="text-[20px]" />
                <span>Exportar JSON</span>
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center justify-center gap-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-gutter-md py-gutter-md font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors duration-state-change"
              >
                <MaterialIcon name="download" className="text-[20px]" />
                <span>Importar JSON</span>
              </button>
            </div>

            {erroBackup && (
              <p
                role="alert"
                className="rounded border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container px-gutter-md py-gutter-sm text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
              >
                {erroBackup}
              </p>
            )}

            <div className="border-t border-light-outline-variant dark:border-dark-outline-variant pt-gutter-md flex flex-col gap-gutter-sm">
              <button
                type="button"
                onClick={() => setResetModalAberto(true)}
                className="w-full flex items-center justify-center gap-gutter-xs rounded border border-light-error dark:border-dark-error bg-light-surface-container-lowest dark:bg-dark-surface px-gutter-md py-gutter-sm font-label text-label-lg text-light-error dark:text-dark-error hover:bg-light-error-container dark:hover:bg-dark-error-container transition-colors duration-state-change"
              >
                <MaterialIcon name="delete_forever" className="text-[20px]" />
                <span>Apagar todos os dados</span>
              </button>
            </div>
          </section>

          {/* Sobre & Novidades */}
          <section className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col gap-gutter-md">
            <div className="flex items-baseline justify-between gap-gutter-sm">
              <h2 className="font-headline text-headline-md">Sobre o Semestra</h2>
              <span className="font-metric tabular-nums text-metric-sm text-navy dark:text-dark-primary">
                v{currentVersion}
              </span>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Consulte as melhorias e correções lançadas em cada versão do aplicativo.
            </p>
            <button
              type="button"
              onClick={abrirHistorico}
              className="w-full flex items-center justify-center gap-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-gutter-md py-gutter-sm font-label text-label-lg text-navy dark:text-dark-primary hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container-high transition-colors duration-state-change"
            >
              <MaterialIcon name="new_releases" className="text-[20px]" />
              <span>Ver novidades</span>
            </button>
          </section>
        </div>
      </div>

      {/* Modal de confirmação de importação de backup */}
      {backupPendente && (
        <ImportarBackupModal
          backup={backupPendente}
          estadoAtual={state}
          mostrarOpcaoBackupAtual={true}
          onExportarAtual={exportarBackupJson}
          onConfirmar={handleConfirmarImportacao}
          onCancelar={() => setBackupPendente(null)}
        />
      )}

      {/* Modal de confirmação explícita para apagar todos os dados */}
      {resetModalAberto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Apagar todos os dados locais"
          className="fixed inset-0 z-40 bg-light-primary/40 flex items-end sm:items-center justify-center p-0 sm:p-gutter-lg"
          onClick={() => {
            if (!limpandoDados) setResetModalAberto(false);
          }}
        >
          <div
            className="w-full max-w-md rounded-t-xl sm:rounded-md bg-light-surface-container-lowest dark:bg-dark-surface-container-low border-t sm:border border-light-outline-variant dark:border-dark-outline-variant p-gutter-xl flex flex-col gap-gutter-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col gap-gutter-xs">
              <h2 className="font-headline text-headline-md text-light-error dark:text-dark-error">
                Apagar todos os dados locais
              </h2>
              <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Esta ação remove permanentemente seu Curso, todos os Semestres ({resumoArmazenamento.totalSemestres}),
                Matérias ({resumoArmazenamento.totalMaterias}), Avaliações, Faltas e Tarefas deste
                dispositivo. Recomendamos exportar um backup JSON antes de continuar.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-gutter-sm">
              <button
                type="button"
                disabled={limpandoDados}
                onClick={() => setResetModalAberto(false)}
                className="rounded border border-light-outline-variant dark:border-dark-outline-variant px-gutter-md py-gutter-md font-label text-label-lg text-light-on-surface dark:text-dark-on-surface"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={limpandoDados}
                onClick={() => void handleConfirmarReset()}
                className="rounded bg-light-error text-light-on-error dark:bg-dark-error dark:text-dark-on-error px-gutter-md py-gutter-md font-label text-label-lg disabled:opacity-60"
              >
                {limpandoDados ? 'Apagando...' : 'Confirmar exclusão'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-30 rounded bg-light-primary text-light-on-primary dark:bg-dark-inverse-surface dark:text-dark-inverse-on-surface px-gutter-lg py-gutter-md font-body text-body-md"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
