'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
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
];

const SETTINGS_CARD =
  'rounded-2xl bg-white border border-outline-light dark:border-outline-dark dark:bg-charcoal text-on-offwhite dark:text-on-charcoal';

const SECTION_LABEL_CLASS =
  'font-label text-label-sm lowercase text-navy dark:text-blue-light';

function formatarTamanhoBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1).replace('.', ',')} KB`;
  return `${(kb / 1024).toFixed(2).replace('.', ',')} MB`;
}

export function AjustesView() {
  const {
    state,
    atualizarCurso,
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

  // Estado de Backup e Reset
  const [erroBackup, setErroBackup] = useState<string | null>(null);
  const [backupPendente, setBackupPendente] = useState<SemestraBackup | null>(null);
  const [resetModalAberto, setResetModalAberto] = useState(false);
  const [limpandoDados, setLimpandoDados] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Sincroniza formulário quando o estado carregado ou restaurado muda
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
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-start">
        {/* Coluna Esquerda (7 cols desktop): Meu Curso + Regras de Aprovação */}
        <form
          onSubmit={handleSalvarCurso}
          className="lg:col-span-7 flex flex-col gap-gutter-lg"
        >
          {/* Grupo 1: Meu Curso */}
          <section className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between px-1">
              <h2 className={SECTION_LABEL_CLASS}>meu curso</h2>
              <span className="font-metric text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                v{currentVersion} PWA · Armazenamento local
              </span>
            </div>

            <div
              className={`${SETTINGS_CARD} px-gutter-lg py-1 flex flex-col divide-y divide-outline-light dark:divide-outline-dark`}
            >
              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-gutter-md">
                <label
                  htmlFor="ajustes-faculdade"
                  className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted shrink-0"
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
                  className="bg-transparent border-0 p-0 sm:text-right font-body text-body-md text-on-offwhite dark:text-on-charcoal focus:outline-none focus:ring-0 w-full"
                />
              </div>

              <div className="py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-gutter-md">
                <label
                  htmlFor="ajustes-curso"
                  className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted shrink-0"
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
                  className="bg-transparent border-0 p-0 sm:text-right font-body text-body-md text-on-offwhite dark:text-on-charcoal focus:outline-none focus:ring-0 w-full"
                />
              </div>

              <div className="py-3 flex items-center justify-between gap-gutter-md">
                <label
                  htmlFor="ajustes-inicio-curso"
                  className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted shrink-0"
                >
                  Início do curso
                </label>
                <input
                  id="ajustes-inicio-curso"
                  type="date"
                  value={inicioCurso}
                  onChange={(e) => setInicioCurso(e.target.value)}
                  className="bg-transparent border-0 p-0 text-right font-metric tabular-nums text-metric-sm text-navy dark:text-blue-tint focus:outline-none focus:ring-0"
                />
              </div>

              <div className="py-3 flex items-center justify-between gap-gutter-md">
                <label
                  htmlFor="ajustes-previsao-termino"
                  className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted shrink-0"
                >
                  Previsão de término
                </label>
                <input
                  id="ajustes-previsao-termino"
                  type="date"
                  value={previsaoTermino}
                  onChange={(e) => setPrevisaoTermino(e.target.value)}
                  className="bg-transparent border-0 p-0 text-right font-metric tabular-nums text-metric-sm text-navy dark:text-blue-tint focus:outline-none focus:ring-0"
                />
              </div>

              <div className="py-3 flex items-center justify-between gap-gutter-md">
                <label
                  htmlFor="ajustes-carga-horaria"
                  className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted shrink-0"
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
                  className="bg-transparent border-0 p-0 text-right font-metric tabular-nums text-metric-sm text-navy dark:text-blue-tint focus:outline-none focus:ring-0 w-24"
                />
              </div>

              <div className="py-3 flex items-center justify-between gap-gutter-md">
                <label
                  htmlFor="ajustes-meta-complementares"
                  className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted shrink-0"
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
                  className="bg-transparent border-0 p-0 text-right font-metric tabular-nums text-metric-sm text-navy dark:text-blue-tint focus:outline-none focus:ring-0 w-24"
                />
              </div>

              <div className="py-3 flex items-center justify-between gap-gutter-md">
                <label
                  htmlFor="ajustes-limite-faltas"
                  className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted shrink-0"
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
                  className="bg-transparent border-0 p-0 text-right font-metric tabular-nums text-metric-sm text-navy dark:text-blue-tint focus:outline-none focus:ring-0 w-24"
                />
              </div>
            </div>
          </section>

          {/* Grupo 2: Regras de Aprovação (média, faixa VS e nota mínima na VS editáveis) */}
          <section className="flex flex-col gap-gutter-sm">
            <h2 className={`${SECTION_LABEL_CLASS} px-1`}>regras de aprovação</h2>

            <div className="grid grid-cols-3 gap-gutter-xs sm:gap-gutter-sm">
              <div className="rounded-xl bg-white border border-outline-light dark:border-outline-dark dark:bg-charcoal text-on-offwhite dark:text-on-charcoal p-3 flex flex-col gap-1 items-center">
                <label
                  htmlFor="ajustes-media-direta"
                  className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted text-center"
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
                  className="bg-transparent border-0 p-0 text-center font-metric tabular-nums text-metric-lg text-navy dark:text-on-charcoal focus:outline-none focus:ring-0 w-full"
                />
              </div>

              <div className="rounded-xl bg-white border border-outline-light dark:border-outline-dark dark:bg-charcoal text-on-offwhite dark:text-on-charcoal p-3 flex flex-col gap-1 items-center">
                <label
                  htmlFor="ajustes-faixa-vs-min"
                  className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted text-center"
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
                  className="bg-transparent border-0 p-0 text-center font-metric tabular-nums text-metric-lg text-navy dark:text-on-charcoal focus:outline-none focus:ring-0 w-full"
                />
              </div>

              <div className="rounded-xl bg-white border border-outline-light dark:border-outline-dark dark:bg-charcoal text-on-offwhite dark:text-on-charcoal p-3 flex flex-col gap-1 items-center">
                <label
                  htmlFor="ajustes-nota-minima-vs"
                  className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted text-center"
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
                  className="bg-transparent border-0 p-0 text-center font-metric tabular-nums text-metric-lg text-navy dark:text-on-charcoal focus:outline-none focus:ring-0 w-full"
                />
              </div>
            </div>

            {Number.isFinite(previewMediaDireta) &&
              Number.isFinite(previewFaixaVsMin) &&
              Number.isFinite(previewNotaMinimaVs) && (
                <p className="px-1 font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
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
                className="rounded-xl border border-danger-light dark:border-danger bg-light-error-container dark:bg-dark-error-container px-gutter-md py-gutter-sm text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
              >
                {erroCurso}
              </motion.p>
            )}
          </AnimatePresence>

          <button
            type="submit"
            disabled={salvandoCurso}
            className="w-full rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite py-3.5 px-6 font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change disabled:opacity-60"
          >
            {salvandoCurso ? 'Salvando...' : 'Salvar configurações'}
          </button>
        </form>

        {/* Coluna Direita (5 cols desktop): Aparência & Dados + Novidades */}
        <div className="lg:col-span-5 flex flex-col gap-gutter-lg">
          {/* Grupo 3: Aparência & Dados */}
          <section className="flex flex-col gap-gutter-sm">
            <div className="flex items-center justify-between px-1">
              <h2 className={SECTION_LABEL_CLASS}>aparência &amp; dados</h2>
              <span className="font-metric tabular-nums text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                {formatarTamanhoBytes(resumoArmazenamento.tamanhoEstimadoBytes)}
              </span>
            </div>

            <div
              className={`${SETTINGS_CARD} px-gutter-lg py-1 flex flex-col divide-y divide-outline-light dark:divide-outline-dark`}
            >
              {/* Seletor de Tema: Claro | Escuro */}
              <div className="py-3.5 flex items-center justify-between gap-gutter-md">
                <span className="font-body text-body-md text-on-offwhite dark:text-on-charcoal">
                  Tema
                </span>
                <div
                  role="radiogroup"
                  aria-label="Tema da interface"
                  className="inline-flex p-0.5 rounded-full bg-offwhite dark:bg-canvas border border-outline-light dark:border-outline-dark"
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
                        className={`relative inline-flex items-center justify-center gap-1.5 rounded-full px-3 py-1 font-label text-label-sm transition-colors duration-state-change ease-state-change ${
                          ativo
                            ? 'text-on-navy dark:text-on-offwhite'
                            : 'text-offwhite-muted dark:text-on-canvas-muted hover:text-on-offwhite dark:hover:text-on-canvas'
                        }`}
                      >
                        {ativo && (
                          <motion.span
                            layoutId="ajustes-tema-indicator"
                            transition={{ type: 'spring', stiffness: 450, damping: 36 }}
                            className="absolute inset-0 rounded-full bg-navy dark:bg-offwhite"
                          />
                        )}
                        <MaterialIcon name={opcao.icon} className="relative z-10 text-[15px]" />
                        <span className="relative z-10">{opcao.label}</span>
                      </button>
                    );
                  })}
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

              {/* Exportar Backup JSON */}
              <button
                type="button"
                onClick={() => void handleExportarJson()}
                className="py-3.5 flex items-center justify-between text-left font-body text-body-md text-on-offwhite dark:text-on-charcoal hover:text-navy dark:hover:text-blue-tint transition-colors duration-state-change ease-state-change"
              >
                <span>Exportar backup JSON</span>
                <MaterialIcon
                  name="download"
                  className="text-[18px] text-navy dark:text-blue-light"
                />
              </button>

              {/* Importar Backup JSON */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="py-3.5 flex items-center justify-between text-left font-body text-body-md text-on-offwhite dark:text-on-charcoal hover:text-navy dark:hover:text-blue-tint transition-colors duration-state-change ease-state-change"
              >
                <span>Importar backup JSON</span>
                <MaterialIcon
                  name="upload"
                  className="text-[18px] text-navy dark:text-blue-light"
                />
              </button>

              {/* Resumo discreto do armazenamento local */}
              <div className="py-3 flex items-center justify-between gap-gutter-sm text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                <span>
                  {resumoArmazenamento.totalMaterias}{' '}
                  {resumoArmazenamento.totalMaterias === 1 ? 'matéria' : 'matérias'} ·{' '}
                  {resumoArmazenamento.totalSemestres}{' '}
                  {resumoArmazenamento.totalSemestres === 1 ? 'semestre' : 'semestres'}
                </span>
                <span className="font-metric tabular-nums">
                  {formatarHoras(resumoArmazenamento.horasConcluidas)} concluídas
                </span>
              </div>

              {/* Ação discreta de limpeza total no rodapé de Aparência & Dados */}
              <button
                type="button"
                onClick={() => setResetModalAberto(true)}
                className="py-3.5 flex items-center justify-between text-left font-body text-body-md text-danger-light dark:text-danger hover:opacity-80 transition-opacity duration-state-change ease-state-change"
              >
                <span>Limpar todos os dados</span>
                <MaterialIcon name="delete_forever" className="text-[18px]" />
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
                  className="rounded-xl border border-danger-light dark:border-danger bg-light-error-container dark:bg-dark-error-container px-gutter-md py-gutter-sm text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
                >
                  {erroBackup}
                </motion.p>
              )}
            </AnimatePresence>
          </section>

          {/* Grupo 4: Novidades */}
          <section className={`${SETTINGS_CARD} p-gutter-lg flex flex-col gap-gutter-md`}>
            <div className="flex items-baseline justify-between gap-gutter-sm">
              <h2 className="font-title text-title-md text-on-offwhite dark:text-on-charcoal">
                novidades
              </h2>
              <span className="font-metric tabular-nums text-metric-sm text-navy dark:text-blue-light">
                v{currentVersion}
              </span>
            </div>
            <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
              Consulte as melhorias e correções lançadas em cada versão do aplicativo.
            </p>
            <button
              type="button"
              onClick={abrirHistorico}
              className="w-full flex items-center justify-center gap-gutter-xs rounded-full border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-3 font-label text-label-lg text-navy dark:text-on-charcoal hover:bg-bar-inactive/60 dark:hover:bg-navy transition-colors duration-state-change ease-state-change"
            >
              <MaterialIcon
                name="verified"
                className="text-[18px] text-navy dark:text-blue-light"
              />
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

      {/* Modal de confirmação explícita para limpar todos os dados */}
      <AnimatePresence>
        {resetModalAberto && (
          <motion.div
            key="ajustes-reset-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Limpar todos os dados locais"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16, ease: 'easeOut' }}
            className="fixed inset-0 z-40 bg-canvas/70 flex items-end sm:items-center justify-center p-0 sm:p-gutter-lg"
            onClick={() => {
              if (!limpandoDados) setResetModalAberto(false);
            }}
          >
            <motion.div
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
              className="w-full max-w-md rounded-t-2xl sm:rounded-2xl bg-white text-on-offwhite dark:bg-charcoal dark:text-on-charcoal border-t sm:border border-outline-light dark:border-outline-dark p-gutter-xl flex flex-col gap-gutter-lg"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex flex-col gap-gutter-xs">
                <h2 className="font-headline text-headline-md text-danger-light dark:text-danger">
                  Limpar todos os dados locais
                </h2>
                <p className="font-body text-body-md text-offwhite-muted dark:text-on-canvas-muted">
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
                  className="rounded-full border border-outline-light dark:border-outline-dark bg-offwhite dark:bg-charcoal-elevated px-gutter-md py-3 font-label text-label-lg text-on-offwhite dark:text-on-charcoal hover:bg-bar-inactive/60 dark:hover:bg-blue-mid transition-colors duration-state-change ease-state-change"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={limpandoDados}
                  onClick={() => void handleConfirmarReset()}
                  className="rounded-full bg-danger-light text-white dark:bg-danger dark:text-on-offwhite px-gutter-md py-3 font-label text-label-lg disabled:opacity-60"
                >
                  {limpandoDados ? 'Limpando...' : 'Confirmar exclusão'}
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
            className="fixed bottom-20 lg:bottom-6 left-1/2 -translate-x-1/2 z-30 rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-gutter-lg py-2.5 font-body text-body-md"
          >
            {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
