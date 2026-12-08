'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'motion/react';
import { useSemestra } from '@/context/SemestraProvider';
import { useReleases } from '@/context/ReleasesProvider';
import { REGRAS_APROVACAO_PADRAO, SemestraBackup, TemaPreferencia } from '@/domain/types';
import { calcularProgressoSemestre } from '@/domain/calculations';
import { calcularResumoArmazenamento, validarBackupJson } from '@/domain/backup';
import { formatarDataDDMMYYYY, formatarHoras, formatarNotaPtBr } from '@/domain/formatters';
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

const CARD_CLASS =
  'rounded-2xl bg-bento-surface text-bento-ink dark:bg-nocturne-surface dark:text-nocturne-ink border border-light-outline-variant/40 dark:border-nocturne-border';

const SECTION_LABEL_CLASS =
  'font-label text-label-sm uppercase tracking-wider text-navy dark:text-midnight-accent';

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

  const materiasSemestreAtivo = useMemo(
    () =>
      semestreAtivo ? state.materias.filter((m) => m.semestreId === semestreAtivo.id) : [],
    [state.materias, semestreAtivo],
  );

  const horasSemestreAtivo = useMemo(
    () => materiasSemestreAtivo.reduce((acc, m) => acc + m.cargaHoraria, 0),
    [materiasSemestreAtivo],
  );

  const progressoSemestre = useMemo(
    () => calcularProgressoSemestre(semestreAtivo),
    [semestreAtivo],
  );

  const subtituloHeader = [
    semestreAtivo?.nome,
    state.curso?.faculdade,
    state.curso?.nome,
  ]
    .filter(Boolean)
    .join(' · ');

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
    <div className="flex flex-col gap-gutter-lg">
      {/* Page Header */}
      <header className="flex flex-wrap items-end justify-between gap-gutter-sm border-b border-light-outline-variant/60 dark:border-nocturne-border pb-gutter-md">
        <div className="flex flex-col gap-0.5">
          {subtituloHeader && (
            <span className="font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted">
              semestra · {subtituloHeader}
            </span>
          )}
          <h1 className="font-display text-display-lg-mobile lg:text-display-lg tracking-tight text-light-on-surface dark:text-nocturne-ink">
            Ajustes
          </h1>
        </div>
        <span className="font-metric text-metric-sm text-light-on-surface-variant dark:text-nocturne-muted">
          v{currentVersion} PWA · Armazenamento local
        </span>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Coluna Esquerda (7 cols desktop): Meu Curso + Regras de Aprovação */}
        <form
          onSubmit={handleSalvarCurso}
          className="lg:col-span-7 flex flex-col gap-gutter-lg"
        >
          {/* Grupo 1: Meu Curso */}
          <section className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between px-1">
              <h2 className={SECTION_LABEL_CLASS}>Meu Curso</h2>
              <span className="font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted">
                v{currentVersion} PWA
              </span>
            </div>

            <div className={`${CARD_CLASS} px-gutter-lg py-1 flex flex-col divide-y divide-light-outline-variant/50 dark:divide-nocturne-border`}>
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-gutter-md">
                <label
                  htmlFor="ajustes-faculdade"
                  className="font-body text-body-sm text-bento-muted dark:text-nocturne-muted shrink-0"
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
                  className="bg-transparent border-0 p-0 sm:text-right font-body text-body-md text-bento-ink dark:text-nocturne-ink focus:outline-none focus:ring-0 w-full"
                />
              </div>

              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-gutter-md">
                <label
                  htmlFor="ajustes-curso"
                  className="font-body text-body-sm text-bento-muted dark:text-nocturne-muted shrink-0"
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
                  className="bg-transparent border-0 p-0 sm:text-right font-body text-body-md text-bento-ink dark:text-nocturne-ink focus:outline-none focus:ring-0 w-full"
                />
              </div>

              <div className="py-3 flex items-center justify-between gap-gutter-md">
                <label
                  htmlFor="ajustes-inicio-curso"
                  className="font-body text-body-sm text-bento-muted dark:text-nocturne-muted shrink-0"
                >
                  Início do curso
                </label>
                <input
                  id="ajustes-inicio-curso"
                  type="date"
                  value={inicioCurso}
                  onChange={(e) => setInicioCurso(e.target.value)}
                  className="bg-transparent border-0 p-0 text-right font-metric tabular-nums text-metric-sm text-navy dark:text-midnight-ice focus:outline-none focus:ring-0"
                />
              </div>

              <div className="py-3 flex items-center justify-between gap-gutter-md">
                <label
                  htmlFor="ajustes-previsao-termino"
                  className="font-body text-body-sm text-bento-muted dark:text-nocturne-muted shrink-0"
                >
                  Previsão de término
                </label>
                <input
                  id="ajustes-previsao-termino"
                  type="date"
                  value={previsaoTermino}
                  onChange={(e) => setPrevisaoTermino(e.target.value)}
                  className="bg-transparent border-0 p-0 text-right font-metric tabular-nums text-metric-sm text-navy dark:text-midnight-ice focus:outline-none focus:ring-0"
                />
              </div>

              <div className="py-3 flex items-center justify-between gap-gutter-md">
                <label
                  htmlFor="ajustes-carga-horaria"
                  className="font-body text-body-sm text-bento-muted dark:text-nocturne-muted shrink-0"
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
                  className="bg-transparent border-0 p-0 text-right font-metric tabular-nums text-metric-sm text-navy dark:text-midnight-ice focus:outline-none focus:ring-0 w-24"
                />
              </div>

              <div className="py-3 flex items-center justify-between gap-gutter-md">
                <label
                  htmlFor="ajustes-meta-complementares"
                  className="font-body text-body-sm text-bento-muted dark:text-nocturne-muted shrink-0"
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
                  className="bg-transparent border-0 p-0 text-right font-metric tabular-nums text-metric-sm text-navy dark:text-midnight-ice focus:outline-none focus:ring-0 w-24"
                />
              </div>

              <div className="py-3 flex items-center justify-between gap-gutter-md">
                <label
                  htmlFor="ajustes-limite-faltas"
                  className="font-body text-body-sm text-bento-muted dark:text-nocturne-muted shrink-0"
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
                  className="bg-transparent border-0 p-0 text-right font-metric tabular-nums text-metric-sm text-navy dark:text-midnight-ice focus:outline-none focus:ring-0 w-24"
                />
              </div>
            </div>
          </section>

          {/* Grupo 2: Regras de Aprovação (v1.0 rules only) */}
          <section className="flex flex-col gap-gutter-sm">
            <h2 className={`${SECTION_LABEL_CLASS} px-1`}>Regras de aprovação</h2>

            <div className="grid grid-cols-3 gap-gutter-xs sm:gap-gutter-sm">
              <div className="rounded-xl bg-bento-surface dark:bg-nocturne-surface border border-light-outline-variant/50 dark:border-nocturne-border p-3 flex flex-col gap-1 items-center">
                <label
                  htmlFor="ajustes-media-direta"
                  className="font-body text-body-sm text-bento-muted dark:text-nocturne-muted text-center"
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
                  className="bg-transparent border-0 p-0 text-center font-metric tabular-nums text-metric-lg text-bento-ink dark:text-nocturne-ink focus:outline-none focus:ring-0 w-full"
                />
              </div>

              <div className="rounded-xl bg-bento-surface dark:bg-nocturne-surface border border-light-outline-variant/50 dark:border-nocturne-border p-3 flex flex-col gap-1 items-center">
                <label
                  htmlFor="ajustes-faixa-vs-min"
                  className="font-body text-body-sm text-bento-muted dark:text-nocturne-muted text-center"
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
                  className="bg-transparent border-0 p-0 text-center font-metric tabular-nums text-metric-lg text-bento-ink dark:text-nocturne-ink focus:outline-none focus:ring-0 w-full"
                />
              </div>

              <div className="rounded-xl bg-bento-surface dark:bg-nocturne-surface border border-light-outline-variant/50 dark:border-nocturne-border p-3 flex flex-col gap-1 items-center">
                <label
                  htmlFor="ajustes-nota-minima-vs"
                  className="font-body text-body-sm text-bento-muted dark:text-nocturne-muted text-center"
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
                  className="bg-transparent border-0 p-0 text-center font-metric tabular-nums text-metric-lg text-bento-ink dark:text-nocturne-ink focus:outline-none focus:ring-0 w-full"
                />
              </div>
            </div>

            {Number.isFinite(previewMediaDireta) &&
              Number.isFinite(previewFaixaVsMin) &&
              Number.isFinite(previewNotaMinimaVs) && (
                <p className="px-1 font-body text-body-sm text-light-on-surface-variant dark:text-nocturne-muted">
                  Aprovado direto ≥ {formatarNotaPtBr(previewMediaDireta)} · Faixa de VS:{' '}
                  {formatarNotaPtBr(previewFaixaVsMin)} a{' '}
                  {formatarNotaPtBr(Math.max(0, previewMediaDireta - 0.1))} · Reprovação direta{' '}
                  {'<'} {formatarNotaPtBr(previewFaixaVsMin)} · VS ≥{' '}
                  {formatarNotaPtBr(previewNotaMinimaVs)} aprova.
                </p>
              )}
          </section>

          <AnimatePresence initial={false}>
            {erroCurso && (
              <motion.p
                key="erro-curso"
                role="alert"
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.16, ease: 'easeOut' }}
                className="rounded-xl border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container px-gutter-md py-gutter-sm text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
              >
                {erroCurso}
              </motion.p>
            )}
          </AnimatePresence>

          <button
            type="submit"
            disabled={salvandoCurso}
            className="w-full rounded-full bg-navy text-on-navy dark:bg-bento-surface dark:text-bento-ink py-3.5 px-6 font-label text-label-lg hover:bg-light-primary dark:hover:bg-white transition-colors duration-state-change disabled:opacity-60"
          >
            {salvandoCurso ? 'Salvando...' : 'Salvar configurações'}
          </button>
        </form>

        {/* Coluna Direita (5 cols desktop): Semestre Ativo, Aparência, Dados & Backup e Sobre */}
        <div className="lg:col-span-5 flex flex-col gap-gutter-md">
          {/* Semestre Ativo (Featured Navy Bento Card) */}
          {semestreAtivo && (
            <section className="rounded-2xl bg-navy text-on-navy p-gutter-xl flex flex-col gap-gutter-md">
              <div className="flex items-center justify-between gap-gutter-sm">
                <h2 className="font-title text-title-md text-on-navy">Semestre Ativo</h2>
                <span className="font-metric tabular-nums text-metric-sm text-midnight-ice">
                  {semestreAtivo.nome}
                </span>
              </div>

              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between text-midnight-accent">
                  <span className="font-body text-body-sm font-metric tabular-nums">
                    {formatarDataDDMMYYYY(semestreAtivo.dataInicio)} a{' '}
                    {formatarDataDDMMYYYY(semestreAtivo.dataFim)}
                  </span>
                  <span className="font-label text-label-sm font-metric tabular-nums text-midnight-ice">
                    {progressoSemestre}%
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-midnight-surface overflow-hidden">
                  <motion.div
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: Math.max(0, Math.min(100, progressoSemestre)) / 100 }}
                    transition={{ duration: 0.3, ease: [0.2, 0, 0, 1] }}
                    style={{ transformOrigin: 'left' }}
                    className="h-full w-full rounded-full bg-midnight-ice"
                  />
                </div>
                <span className="font-body text-body-sm text-midnight-accent">
                  {materiasSemestreAtivo.length}{' '}
                  {materiasSemestreAtivo.length === 1 ? 'matéria' : 'matérias'} ·{' '}
                  {formatarHoras(horasSemestreAtivo)} em andamento
                </span>
              </div>

              <form
                onSubmit={handleSalvarSemestre}
                className="border-t border-midnight-elevated pt-gutter-md flex flex-col gap-gutter-sm"
              >
                <div className="flex flex-col gap-1">
                  <label
                    htmlFor="ajustes-semestre-nome"
                    className="font-label text-label-sm text-midnight-accent"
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
                    className="rounded-xl border border-midnight-elevated bg-midnight-surface px-3 py-2 font-metric tabular-nums text-body-md text-on-navy placeholder:text-midnight-subtle/60 focus:outline-none focus:border-midnight-ice"
                  />
                </div>

                <div className="grid grid-cols-2 gap-gutter-xs">
                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="ajustes-semestre-inicio"
                      className="font-label text-label-sm text-midnight-accent"
                    >
                      Início do semestre
                    </label>
                    <input
                      id="ajustes-semestre-inicio"
                      type="date"
                      required
                      value={semestreInicio}
                      onChange={(e) => setSemestreInicio(e.target.value)}
                      className="rounded-xl border border-midnight-elevated bg-midnight-surface px-3 py-2 font-metric tabular-nums text-body-sm text-on-navy focus:outline-none focus:border-midnight-ice"
                    />
                  </div>

                  <div className="flex flex-col gap-1">
                    <label
                      htmlFor="ajustes-semestre-fim"
                      className="font-label text-label-sm text-midnight-accent"
                    >
                      Término do semestre
                    </label>
                    <input
                      id="ajustes-semestre-fim"
                      type="date"
                      required
                      value={semestreFim}
                      onChange={(e) => setSemestreFim(e.target.value)}
                      className="rounded-xl border border-midnight-elevated bg-midnight-surface px-3 py-2 font-metric tabular-nums text-body-sm text-on-navy focus:outline-none focus:border-midnight-ice"
                    />
                  </div>
                </div>

                <AnimatePresence initial={false}>
                  {erroSemestre && (
                    <motion.p
                      key="erro-semestre"
                      role="alert"
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16, ease: 'easeOut' }}
                      className="rounded-xl border border-dark-error bg-dark-error-container px-3 py-2 text-body-sm text-dark-on-error-container"
                    >
                      {erroSemestre}
                    </motion.p>
                  )}
                </AnimatePresence>

                <button
                  type="submit"
                  disabled={salvandoSemestre}
                  className="w-full rounded-full border border-navy-muted bg-midnight-elevated px-gutter-lg py-2.5 font-label text-label-lg text-on-navy hover:bg-navy-muted transition-colors duration-state-change disabled:opacity-60"
                >
                  {salvandoSemestre ? 'Salvando...' : 'Salvar semestre'}
                </button>
              </form>

              <Link
                href="/semestres/fechar"
                className="w-full inline-flex items-center justify-center gap-gutter-xs rounded-full bg-bento-surface text-bento-ink px-gutter-lg py-3 font-label text-label-lg hover:bg-white transition-colors duration-state-change"
              >
                <MaterialIcon name="task_alt" className="text-[18px]" />
                <span>Fechar Semestre / Iniciar Novo</span>
              </Link>
            </section>
          )}

          {/* Aparência */}
          <section className={`${CARD_CLASS} p-gutter-lg flex flex-col gap-gutter-md`}>
            <div className="flex flex-col gap-0.5">
              <h2 className="font-title text-title-md text-bento-ink dark:text-nocturne-ink">
                Aparência
              </h2>
              <p className="font-body text-body-sm text-bento-muted dark:text-nocturne-muted">
                Escolha o tema da interface. A alteração é aplicada imediatamente e salva
                localmente.
              </p>
            </div>
            <div
              role="radiogroup"
              aria-label="Tema da interface"
              className="grid grid-cols-3 p-1 rounded-full bg-white/80 dark:bg-nocturne-canvas border border-light-outline-variant/50 dark:border-nocturne-border"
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
                    className={`relative flex items-center justify-center gap-gutter-xs rounded-full py-2 font-label text-label-sm transition-colors duration-state-change ${
                      ativo
                        ? 'text-on-navy dark:text-bento-ink'
                        : 'text-bento-muted dark:text-nocturne-muted hover:text-bento-ink dark:hover:text-nocturne-ink'
                    }`}
                  >
                    {ativo && (
                      <motion.span
                        layoutId="ajustes-tema-indicator"
                        transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                        className="absolute inset-0 rounded-full bg-navy dark:bg-bento-surface"
                      />
                    )}
                    <MaterialIcon name={opcao.icon} className="relative z-10 text-[16px]" />
                    <span className="relative z-10">{opcao.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Dados & Backup */}
          <section className={`${CARD_CLASS} p-gutter-lg flex flex-col gap-gutter-md`}>
            <div className="flex items-baseline justify-between gap-gutter-sm">
              <h2 className="font-title text-title-md text-bento-ink dark:text-nocturne-ink">
                Dados &amp; Backup
              </h2>
              <span className="font-metric tabular-nums text-metric-sm text-bento-muted dark:text-nocturne-muted">
                {formatarTamanhoBytes(resumoArmazenamento.tamanhoEstimadoBytes)}
              </span>
            </div>

            {/* Resumo de Armazenamento Local */}
            <div className="grid grid-cols-2 gap-gutter-xs">
              <div className="rounded-xl border border-light-outline-variant/50 dark:border-nocturne-border bg-white/80 dark:bg-nocturne-canvas p-gutter-md flex flex-col gap-0.5">
                <span className="font-metric tabular-nums text-metric-lg text-navy dark:text-midnight-ice">
                  {resumoArmazenamento.totalMaterias}
                </span>
                <span className="font-body text-body-sm text-bento-muted dark:text-nocturne-muted">
                  Matérias salvas · {resumoArmazenamento.totalSemestres} semestres
                </span>
              </div>

              <div className="rounded-xl border border-light-outline-variant/50 dark:border-nocturne-border bg-white/80 dark:bg-nocturne-canvas p-gutter-md flex flex-col gap-0.5">
                <span className="font-metric tabular-nums text-metric-lg text-navy dark:text-midnight-ice">
                  {formatarHoras(resumoArmazenamento.horasConcluidas)}
                </span>
                <span className="font-body text-body-sm text-bento-muted dark:text-nocturne-muted">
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

            <div className="flex flex-col divide-y divide-light-outline-variant/50 dark:divide-nocturne-border border-t border-light-outline-variant/50 dark:border-nocturne-border">
              <button
                type="button"
                onClick={() => void handleExportarJson()}
                className="py-3 flex items-center justify-between text-left font-body text-body-md text-bento-ink dark:text-nocturne-ink hover:text-navy dark:hover:text-midnight-ice transition-colors duration-state-change"
              >
                <span>Exportar JSON</span>
                <MaterialIcon
                  name="upload_file"
                  className="text-[18px] text-navy dark:text-midnight-accent"
                />
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="py-3 flex items-center justify-between text-left font-body text-body-md text-bento-ink dark:text-nocturne-ink hover:text-navy dark:hover:text-midnight-ice transition-colors duration-state-change"
              >
                <span>Importar JSON</span>
                <MaterialIcon
                  name="download"
                  className="text-[18px] text-navy dark:text-midnight-accent"
                />
              </button>
            </div>

            <AnimatePresence initial={false}>
              {erroBackup && (
                <motion.p
                  key="erro-backup"
                  role="alert"
                  initial={{ opacity: 0, y: -4 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -4 }}
                  transition={{ duration: 0.16, ease: 'easeOut' }}
                  className="rounded-xl border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container px-gutter-md py-gutter-sm text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
                >
                  {erroBackup}
                </motion.p>
              )}
            </AnimatePresence>

            <button
              type="button"
              onClick={() => setResetModalAberto(true)}
              className="w-full flex items-center justify-center gap-gutter-xs rounded-full border border-light-error/70 dark:border-dark-error/70 bg-white/70 dark:bg-nocturne-canvas px-gutter-md py-2.5 font-label text-label-lg text-light-error dark:text-dark-error hover:bg-light-error-container dark:hover:bg-dark-error-container transition-colors duration-state-change"
            >
              <MaterialIcon name="delete_forever" className="text-[18px]" />
              <span>Apagar todos os dados</span>
            </button>
          </section>

          {/* Sobre & Novidades */}
          <section className={`${CARD_CLASS} p-gutter-lg flex flex-col gap-gutter-md`}>
            <div className="flex items-baseline justify-between gap-gutter-sm">
              <h2 className="font-title text-title-md text-bento-ink dark:text-nocturne-ink">
                Sobre o Semestra
              </h2>
              <span className="font-metric tabular-nums text-metric-sm text-navy dark:text-midnight-accent">
                v{currentVersion}
              </span>
            </div>
            <p className="font-body text-body-sm text-bento-muted dark:text-nocturne-muted">
              Consulte as melhorias e correções lançadas em cada versão do aplicativo.
            </p>
            <button
              type="button"
              onClick={abrirHistorico}
              className="w-full flex items-center justify-center gap-gutter-xs rounded-full border border-light-outline-variant/60 dark:border-nocturne-border bg-white/80 dark:bg-nocturne-surface-elevated px-gutter-md py-2.5 font-label text-label-lg text-navy dark:text-midnight-ice hover:bg-white dark:hover:bg-nocturne-border transition-colors duration-state-change"
            >
              <MaterialIcon name="new_releases" className="text-[18px]" />
              <span>Ver novidades</span>
            </button>
          </section>
        </div>
      </div>

      {/* Modal de confirmação de importação de backup */}
      <AnimatePresence>
        {backupPendente && (
          <ImportarBackupModal
            key="ajustes-import-modal"
            backup={backupPendente}
            estadoAtual={state}
            mostrarOpcaoBackupAtual={true}
            onExportarAtual={exportarBackupJson}
            onConfirmar={handleConfirmarImportacao}
            onCancelar={() => setBackupPendente(null)}
          />
        )}
      </AnimatePresence>

      {/* Modal de confirmação explícita para apagar todos os dados */}
      <AnimatePresence>
        {resetModalAberto && (
          <motion.div
            key="ajustes-reset-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Apagar todos os dados locais"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="fixed inset-0 z-40 bg-bento-ink/60 flex items-end sm:items-center justify-center p-0 sm:p-gutter-lg"
            onClick={() => {
              if (!limpandoDados) setResetModalAberto(false);
            }}
          >
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
              className="w-full max-w-md rounded-t-2xl sm:rounded-2xl bg-bento-surface text-bento-ink dark:bg-nocturne-surface dark:text-nocturne-ink border-t sm:border border-light-outline-variant/60 dark:border-nocturne-border p-gutter-xl flex flex-col gap-gutter-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-headline text-headline-md text-light-error dark:text-dark-error">
                  Apagar todos os dados locais
                </h2>
                <p className="font-body text-body-md text-bento-muted dark:text-nocturne-muted">
                  Esta ação remove permanentemente seu Curso, todos os Semestres (
                  {resumoArmazenamento.totalSemestres}), Matérias (
                  {resumoArmazenamento.totalMaterias}), Avaliações, Faltas e Tarefas deste
                  dispositivo. Recomendamos exportar um backup JSON antes de continuar.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-gutter-sm">
                <button
                  type="button"
                  disabled={limpandoDados}
                  onClick={() => setResetModalAberto(false)}
                  className="rounded-full border border-light-outline-variant/60 dark:border-nocturne-border bg-white/80 dark:bg-nocturne-surface-elevated px-gutter-md py-3 font-label text-label-lg text-bento-ink dark:text-nocturne-ink hover:bg-white dark:hover:bg-nocturne-border transition-colors duration-state-change"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={limpandoDados}
                  onClick={() => void handleConfirmarReset()}
                  className="rounded-full bg-light-error text-light-on-error dark:bg-dark-error dark:text-dark-on-error px-gutter-md py-3 font-label text-label-lg disabled:opacity-60"
                >
                  {limpandoDados ? 'Apagando...' : 'Confirmar exclusão'}
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            key="ajustes-toast"
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 8 }}
            transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
            className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-30 rounded-full bg-navy text-on-navy dark:bg-bento-surface dark:text-bento-ink px-gutter-lg py-2.5 font-body text-body-md"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
