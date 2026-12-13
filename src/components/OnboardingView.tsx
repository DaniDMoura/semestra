'use client';

import React, { useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useSemestra } from '@/context/SemestraProvider';
import { ItemMatriz, SemestraBackup } from '@/domain/types';
import { validarBackupJson } from '@/domain/backup';
import { analisarJsonMatrizCurricular } from '@/domain/matriz-io';
import { MaterialIcon } from './MaterialIcon';
import { ImportarBackupModal, lerArquivoComoTexto } from './ImportarBackupModal';
import { ImportarMatrizIAPanel } from './ImportarMatrizIAPanel';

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

function parseNumeroDecimal(valor: string): number {
  const normalizado = valor.trim().replace(',', '.').replace('%', '');
  if (!normalizado) return Number.NaN;
  return Number(normalizado);
}

const INPUT_CLASS =
  'w-full rounded-xl border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal text-on-offwhite dark:text-on-charcoal px-4 py-3 font-body text-body-md placeholder:text-offwhite-muted/70 dark:placeholder:text-on-canvas-muted/70 focus:outline-none focus:border-navy dark:focus:border-blue-light transition-colors duration-state-change ease-state-change';

const LABEL_CLASS = 'font-label text-label-sm text-navy dark:text-blue-light';

type EtapaOnboarding = 1 | 2 | 3;
type ModoConfiguracaoGrade = 'ai' | 'manual';

export function OnboardingView() {
  const { state, concluirOnboarding, carregarDemonstracao, importarBackupJson } = useSemestra();

  const defaults = useMemo(() => defaultsDoSemestreAtual(), []);

  const [etapa, setEtapa] = useState<EtapaOnboarding>(1);

  // Etapa 1
  const [faculdade, setFaculdade] = useState('');
  const [nomeCurso, setNomeCurso] = useState('');
  const [semestreNome, setSemestreNome] = useState(defaults.nome);
  const [limiteFaltas, setLimiteFaltas] = useState('25');

  // Etapa 2
  const [modo, setModo] = useState<ModoConfiguracaoGrade>('ai');
  const [jsonMatrizTexto, setJsonMatrizTexto] = useState('');
  const [mediaAprovacao, setMediaAprovacao] = useState('6,0');
  const [minimoVs, setMinimoVs] = useState('4,0');

  // Etapa 3
  const [selecionadosIds, setSelecionadosIds] = useState<string[]>([]);
  const [marcarAnterioresDispensados, setMarcarAnterioresDispensados] = useState(false);

  // Feedback & backup
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [backupPendente, setBackupPendente] = useState<SemestraBackup | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const analiseMatriz = useMemo(() => {
    if (!jsonMatrizTexto.trim()) return null;
    return analisarJsonMatrizCurricular(jsonMatrizTexto, []);
  }, [jsonMatrizTexto]);

  const matrizImportada = analiseMatriz?.valido ? analiseMatriz.matriz ?? null : null;

  const selecionadosSet = useMemo(() => new Set(selecionadosIds), [selecionadosIds]);

  const gruposPeriodos = useMemo(() => {
    if (!matrizImportada) return [];
    const periodosOrdenados = [...matrizImportada.periodos].sort((a, b) => a.numero - b.numero);
    return periodosOrdenados.map((periodo) => ({
      numero: periodo.numero,
      titulo: periodo.nome?.trim() || `${periodo.numero}º período`,
      itens: matrizImportada.itens.filter(
        (item) => !item.optativa && item.periodo === periodo.numero,
      ),
    }));
  }, [matrizImportada]);

  const itensOptativas = useMemo(() => {
    if (!matrizImportada) return [];
    return matrizImportada.itens.filter((item) => item.optativa || item.periodo === null);
  }, [matrizImportada]);

  const menorPeriodoSelecionado = useMemo(() => {
    if (!matrizImportada) return null;
    let menor: number | null = null;
    for (const item of matrizImportada.itens) {
      if (!selecionadosSet.has(item.id)) continue;
      if (item.optativa || item.periodo === null) continue;
      if (menor === null || item.periodo < menor) {
        menor = item.periodo;
      }
    }
    return menor;
  }, [matrizImportada, selecionadosSet]);

  const itensPeriodosAnteriores = useMemo(() => {
    if (!matrizImportada || menorPeriodoSelecionado === null) return [];
    return matrizImportada.itens.filter(
      (item) =>
        !item.optativa &&
        item.periodo !== null &&
        item.periodo < menorPeriodoSelecionado &&
        !selecionadosSet.has(item.id),
    );
  }, [matrizImportada, menorPeriodoSelecionado, selecionadosSet]);

  const dispensadosPreviewSet = useMemo(() => {
    if (!marcarAnterioresDispensados) return new Set<string>();
    return new Set(itensPeriodosAnteriores.map((item) => item.id));
  }, [marcarAnterioresDispensados, itensPeriodosAnteriores]);

  const resumoSelecionados = useMemo(() => {
    if (!matrizImportada) return { quantidade: 0, horas: 0 };
    let quantidade = 0;
    let horas = 0;
    for (const item of matrizImportada.itens) {
      if (selecionadosSet.has(item.id)) {
        quantidade += 1;
        horas += item.cargaHoraria;
      }
    }
    return { quantidade, horas };
  }, [matrizImportada, selecionadosSet]);

  const cursoExibido = analiseMatriz?.preview?.cursoNome || nomeCurso.trim() || 'Meu Curso';

  function validarEtapa1(): number | null {
    if (!faculdade.trim() || !nomeCurso.trim() || !semestreNome.trim()) {
      setErro('Preencha faculdade, curso e semestre atual para continuar.');
      return null;
    }
    const limite = parseNumeroDecimal(limiteFaltas);
    if (!Number.isFinite(limite) || limite <= 0 || limite > 100) {
      setErro('Informe um limite de faltas válido entre 1% e 100%.');
      return null;
    }
    return limite;
  }

  function validarRegrasEtapa2(): { mediaDireta: number; faixaVsMin: number } | null {
    const media = parseNumeroDecimal(mediaAprovacao);
    const minVs = parseNumeroDecimal(minimoVs);
    if (!Number.isFinite(media) || media <= 0 || media > 10) {
      setErro('Informe uma média de aprovação válida entre 0,1 e 10,0.');
      return null;
    }
    if (!Number.isFinite(minVs) || minVs < 0 || minVs > media) {
      setErro('O mínimo para VS deve ser entre 0,0 e a média de aprovação.');
      return null;
    }
    return { mediaDireta: media, faixaVsMin: minVs };
  }

  function handleAvancarEtapa1(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErro(null);
    if (validarEtapa1() === null) return;
    setEtapa(2);
  }

  async function handleFinalizarOnboarding(comMatriz: boolean) {
    setErro(null);
    const limite = validarEtapa1();
    if (limite === null) return;
    const regras = validarRegrasEtapa2();
    if (!regras) return;

    setSalvando(true);
    try {
      const dispensadosIds =
        comMatriz && marcarAnterioresDispensados
          ? itensPeriodosAnteriores.map((item) => item.id)
          : [];

      await concluirOnboarding({
        faculdade: faculdade.trim(),
        nomeCurso: nomeCurso.trim(),
        limiteFaltasPercentual: limite,
        regrasAprovacao: {
          mediaDireta: regras.mediaDireta,
          faixaVsMin: regras.faixaVsMin,
          notaMinimaVs: regras.mediaDireta,
        },
        semestreNome: semestreNome.trim(),
        ...(comMatriz && analiseMatriz?.valido
          ? {
              matrizCurricularJson: jsonMatrizTexto,
              itensMatrizMatriculadosIds: selecionadosIds,
              itensMatrizDispensadosIds: dispensadosIds,
            }
          : {}),
      });
    } catch (err) {
      setErro(
        err instanceof Error
          ? err.message
          : 'Não foi possível salvar seus dados localmente. Tente novamente.',
      );
    } finally {
      setSalvando(false);
    }
  }

  async function handleAvancarEtapa2() {
    setErro(null);
    if (!validarRegrasEtapa2()) return;

    if (modo === 'manual') {
      await handleFinalizarOnboarding(false);
      return;
    }

    if (!analiseMatriz?.valido || !analiseMatriz.matriz) {
      setErro('Cole ou envie um JSON válido da Matriz Curricular para continuar.');
      return;
    }

    setEtapa(3);
  }

  function alternarItemSelecionado(itemId: string) {
    setSelecionadosIds((prev) =>
      prev.includes(itemId) ? prev.filter((id) => id !== itemId) : [...prev, itemId],
    );
  }

  function alternarPeriodoInteiro(itens: ItemMatriz[]) {
    const idsPeriodo = itens.map((i) => i.id);
    const todosSelecionados = idsPeriodo.every((id) => selecionadosSet.has(id));
    setSelecionadosIds((prev) => {
      if (todosSelecionados) {
        const remover = new Set(idsPeriodo);
        return prev.filter((id) => !remover.has(id));
      }
      const combinado = new Set(prev);
      for (const id of idsPeriodo) combinado.add(id);
      return Array.from(combinado);
    });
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

  const labelPeriodosAnteriores = useMemo(() => {
    if (menorPeriodoSelecionado === null || menorPeriodoSelecionado <= 1) return '';
    const ultimoAnterior = menorPeriodoSelecionado - 1;
    return ultimoAnterior === 1 ? '1º período' : `1º ao ${ultimoAnterior}º período`;
  }, [menorPeriodoSelecionado]);

  return (
    <div className="min-h-screen bg-canvas-light text-on-offwhite dark:bg-canvas dark:text-on-canvas flex flex-col justify-between px-gutter-lg py-gutter-xl">
      <div className="w-full max-w-md mx-auto flex-1 flex flex-col justify-between gap-gutter-xl">
        {/* Top Progress & Brand */}
        <header className="flex flex-col gap-gutter-md">
          <div className="flex items-center justify-between">
            <span className="font-label text-label-sm text-navy dark:text-blue-light">
              semestra · v1.1
            </span>
            <span className="font-metric text-metric-sm tabular-nums text-offwhite-muted dark:text-on-canvas-muted">
              {etapa} / 3
            </span>
          </div>
          <div className="grid grid-cols-3 gap-1.5" aria-label={`Etapa ${etapa} de 3`}>
            {[1, 2, 3].map((passo) => (
              <div
                key={passo}
                className={`h-1 rounded-full transition-colors duration-state-change ease-state-change ${
                  passo <= etapa
                    ? 'bg-navy dark:bg-blue-tint'
                    : 'bg-bar-inactive dark:bg-charcoal-elevated'
                }`}
              />
            ))}
          </div>
        </header>

        {/* Main Content per Step */}
        {etapa === 1 && (
          <motion.form
            key="onboarding-etapa-1"
            onSubmit={handleAvancarEtapa1}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
            className="flex flex-col gap-gutter-xl flex-1 justify-between"
          >
              <main className="flex flex-col gap-gutter-xl flex-1 justify-center">
                <section className="flex flex-col gap-gutter-sm">
                  <h1 className="font-display text-display-lg-mobile sm:text-display-lg tracking-tight text-on-offwhite dark:text-on-canvas">
                    Seu semestre sem surpresas.
                  </h1>
                  <p className="font-body text-body-md text-offwhite-muted dark:text-on-canvas-muted">
                    Configure seu curso e semestre atual para calcular faltas, médias e CR
                    automaticamente.
                  </p>
                </section>

                <section className="flex flex-col gap-gutter-md">
                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="onboarding-faculdade" className={LABEL_CLASS}>
                      faculdade
                    </label>
                    <input
                      id="onboarding-faculdade"
                      type="text"
                      required
                      placeholder="Ex.: Universidade Federal Fluminense"
                      value={faculdade}
                      onChange={(e) => {
                        setFaculdade(e.target.value);
                        setErro(null);
                      }}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="flex flex-col gap-1.5">
                    <label htmlFor="onboarding-curso" className={LABEL_CLASS}>
                      curso
                    </label>
                    <input
                      id="onboarding-curso"
                      type="text"
                      required
                      placeholder="Ex.: Engenharia de Software"
                      value={nomeCurso}
                      onChange={(e) => {
                        setNomeCurso(e.target.value);
                        setErro(null);
                      }}
                      className={INPUT_CLASS}
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-gutter-sm">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="onboarding-semestre" className={LABEL_CLASS}>
                        semestre atual
                      </label>
                      <input
                        id="onboarding-semestre"
                        type="text"
                        required
                        placeholder="2026.2"
                        value={semestreNome}
                        onChange={(e) => {
                          setSemestreNome(e.target.value);
                          setErro(null);
                        }}
                        className={`${INPUT_CLASS} font-metric text-metric-sm tabular-nums`}
                      />
                    </div>

                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="onboarding-limite-faltas" className={LABEL_CLASS}>
                        limite de faltas (%)
                      </label>
                      <input
                        id="onboarding-limite-faltas"
                        type="number"
                        min={1}
                        max={100}
                        required
                        value={limiteFaltas}
                        onChange={(e) => {
                          setLimiteFaltas(e.target.value);
                          setErro(null);
                        }}
                        className={`${INPUT_CLASS} font-metric text-metric-sm tabular-nums`}
                      />
                    </div>
                  </div>

                  {erro && (
                    <p
                      role="alert"
                      className="rounded-xl border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container px-gutter-md py-gutter-sm text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
                    >
                      {erro}
                    </p>
                  )}
                </section>
              </main>

              <footer className="flex flex-col gap-gutter-md pt-gutter-md">
                <button
                  type="submit"
                  disabled={salvando}
                  className="w-full rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite py-3.5 px-6 flex items-center justify-center gap-2 font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change disabled:opacity-50"
                >
                  <span>continuar</span>
                  <MaterialIcon name="arrow_forward" className="text-[18px]" />
                </button>

                {/* Atalhos discretos no rodapé */}
                <div className="flex items-center justify-center gap-3 flex-wrap text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/json,.json"
                    onChange={handleImportFile}
                    className="sr-only"
                    aria-label="Selecionar arquivo de backup JSON"
                  />
                  <button
                    type="button"
                    disabled={salvando}
                    onClick={() => fileInputRef.current?.click()}
                    className="underline underline-offset-4 hover:text-on-offwhite dark:hover:text-on-canvas transition-colors duration-state-change ease-state-change"
                  >
                    importar backup json
                  </button>
                  <span aria-hidden="true">·</span>
                  <button
                    type="button"
                    disabled={salvando}
                    onClick={() => void carregarDemonstracao()}
                    className="underline underline-offset-4 hover:text-on-offwhite dark:hover:text-on-canvas transition-colors duration-state-change ease-state-change"
                  >
                    explorar demonstração
                  </button>
                </div>
              </footer>
            </motion.form>
          )}

          {etapa === 2 && (
            <motion.div
              key="onboarding-etapa-2"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
              className="flex flex-col gap-gutter-xl flex-1 justify-between"
            >
              <main className="flex flex-col gap-gutter-lg flex-1">
                <section className="flex flex-col gap-gutter-sm">
                  <h1 className="font-display text-display-lg-mobile sm:text-display-lg tracking-tight text-on-offwhite dark:text-on-canvas">
                    Monte sua grade em segundos.
                  </h1>
                  <p className="font-body text-body-md text-offwhite-muted dark:text-on-canvas-muted">
                    Escolha como trazer a matriz do seu curso e defina os critérios de aprovação.
                  </p>
                </section>

                <section className="flex flex-col gap-gutter-md">
                  {/* Opção 1: Importar com IA */}
                  <button
                    type="button"
                    aria-pressed={modo === 'ai'}
                    onClick={() => {
                      setModo('ai');
                      setErro(null);
                    }}
                    className={`text-left rounded-xl p-gutter-lg flex flex-col gap-2 transition-colors duration-state-change ease-state-change ${
                      modo === 'ai'
                        ? 'bg-navy text-on-navy'
                        : 'bg-white border border-outline-light text-on-offwhite hover:bg-offwhite dark:border-transparent dark:bg-charcoal dark:text-on-charcoal dark:hover:bg-charcoal-elevated'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <span
                          className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                            modo === 'ai'
                              ? 'bg-blue-deep text-blue-tint'
                              : 'bg-offwhite text-navy dark:bg-charcoal-elevated dark:text-on-canvas-muted'
                          }`}
                        >
                          <MaterialIcon name="auto_awesome" className="text-[18px]" />
                        </span>
                        <span className="font-title text-title-md">Importar grade com IA</span>
                      </div>
                      <span
                        className={`font-label text-label-sm px-2.5 py-0.5 rounded-full shrink-0 ${
                          modo === 'ai'
                            ? 'bg-blue-tint text-on-blue-tint'
                            : 'bg-offwhite text-navy dark:bg-charcoal-elevated dark:text-blue-light'
                        }`}
                      >
                        recomendado
                      </span>
                    </div>
                    <p
                      className={`font-body text-body-sm ${
                        modo === 'ai'
                          ? 'text-blue-light'
                          : 'text-offwhite-muted dark:text-on-canvas-muted'
                      }`}
                    >
                      Use o prompt pronto em qualquer chatbot de IA para extrair matérias, horas e
                      pré-requisitos.
                    </p>
                  </button>

                  {/* Fluxo inline de importação com IA */}
                  {modo === 'ai' && (
                    <ImportarMatrizIAPanel
                      jsonTexto={jsonMatrizTexto}
                      onJsonTextoChange={(valor) => {
                        setJsonMatrizTexto(valor);
                        setSelecionadosIds([]);
                        setMarcarAnterioresDispensados(false);
                        setErro(null);
                      }}
                      analise={analiseMatriz}
                      mostrarNotasHistorico={false}
                      compacto
                      textareaId="onboarding-matriz-json-input"
                      fileInputId="onboarding-matriz-json-file"
                    />
                  )}

                  {/* Opção 2: Adicionar matérias depois */}
                  <button
                    type="button"
                    aria-pressed={modo === 'manual'}
                    onClick={() => {
                      setModo('manual');
                      setErro(null);
                    }}
                    className={`text-left rounded-xl p-gutter-lg flex flex-col gap-2 transition-colors duration-state-change ease-state-change ${
                      modo === 'manual'
                        ? 'bg-navy text-on-navy'
                        : 'bg-white border border-outline-light text-on-offwhite hover:bg-offwhite dark:border-transparent dark:bg-charcoal dark:text-on-charcoal dark:hover:bg-charcoal-elevated'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                          modo === 'manual'
                            ? 'bg-blue-deep text-blue-tint'
                            : 'bg-offwhite text-navy dark:bg-charcoal-elevated dark:text-on-canvas-muted'
                        }`}
                      >
                        <MaterialIcon name="edit_note" className="text-[18px]" />
                      </span>
                      <span className="font-title text-title-md">Adicionar matérias depois</span>
                    </div>
                    <p
                      className={`font-body text-body-sm ${
                        modo === 'manual'
                          ? 'text-blue-light'
                          : 'text-offwhite-muted dark:text-on-canvas-muted'
                      }`}
                    >
                      Comece com o painel limpo e cadastre suas matérias manualmente quando quiser.
                    </p>
                  </button>

                  {/* Regras de aprovação */}
                  <div className="grid grid-cols-2 gap-gutter-sm pt-1">
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="onboarding-media-aprovacao" className={LABEL_CLASS}>
                        média aprovação
                      </label>
                      <input
                        id="onboarding-media-aprovacao"
                        type="text"
                        inputMode="decimal"
                        value={mediaAprovacao}
                        onChange={(e) => {
                          setMediaAprovacao(e.target.value);
                          setErro(null);
                        }}
                        className={`${INPUT_CLASS} font-metric text-metric-sm tabular-nums`}
                      />
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <label htmlFor="onboarding-minimo-vs" className={LABEL_CLASS}>
                        mínimo para VS
                      </label>
                      <input
                        id="onboarding-minimo-vs"
                        type="text"
                        inputMode="decimal"
                        value={minimoVs}
                        onChange={(e) => {
                          setMinimoVs(e.target.value);
                          setErro(null);
                        }}
                        className={`${INPUT_CLASS} font-metric text-metric-sm tabular-nums`}
                      />
                    </div>
                  </div>

                  {erro && (
                    <p
                      role="alert"
                      className="rounded-xl border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container px-gutter-md py-gutter-sm text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
                    >
                      {erro}
                    </p>
                  )}
                </section>
              </main>

              <footer className="flex items-center gap-gutter-sm pt-gutter-md">
                <button
                  type="button"
                  disabled={salvando}
                  aria-label="Voltar para etapa 1"
                  onClick={() => {
                    setErro(null);
                    setEtapa(1);
                  }}
                  className="inline-flex items-center justify-center w-12 h-12 rounded-full border border-outline-light bg-white text-on-offwhite hover:bg-offwhite dark:border-transparent dark:bg-charcoal-elevated dark:text-on-charcoal-elevated shrink-0 dark:hover:bg-blue-mid transition-colors duration-state-change ease-state-change"
                >
                  <MaterialIcon name="arrow_back" className="text-[20px]" />
                </button>
                <button
                  type="button"
                  disabled={salvando || (modo === 'ai' && !analiseMatriz?.valido)}
                  onClick={() => void handleAvancarEtapa2()}
                  className="flex-1 rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite py-3.5 px-6 flex items-center justify-center gap-2 font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change disabled:opacity-45 disabled:cursor-not-allowed"
                >
                  <span>
                    {salvando
                      ? 'salvando...'
                      : modo === 'manual'
                        ? 'começar semestre'
                        : 'continuar'}
                  </span>
                  <MaterialIcon name="arrow_forward" className="text-[18px]" />
                </button>
              </footer>
            </motion.div>
          )}

          {etapa === 3 && matrizImportada && (
            <motion.div
              key="onboarding-etapa-3"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
              className="flex flex-col gap-gutter-xl flex-1 justify-between"
            >
              <main className="flex flex-col gap-gutter-lg flex-1">
                <section className="flex flex-col gap-gutter-sm">
                  <h1 className="font-display text-display-lg-mobile sm:text-display-lg tracking-tight text-on-offwhite dark:text-on-canvas">
                    Tudo pronto para {semestreNome.trim()}.
                  </h1>
                  <p className="font-body text-body-md text-offwhite-muted dark:text-on-canvas-muted">
                    Selecione as matérias que você está cursando neste semestre. Os encontros podem
                    ser adicionados depois.
                  </p>
                </section>

                {/* Summary Pill */}
                <section className="rounded-full bg-navy text-on-navy px-gutter-lg py-gutter-md flex items-center justify-between gap-gutter-md">
                  <span className="font-body text-body-sm text-blue-light truncate">
                    {cursoExibido} · {faculdade.trim()}
                  </span>
                  <span className="font-metric text-metric-sm tabular-nums text-blue-tint shrink-0">
                    {resumoSelecionados.quantidade}{' '}
                    {resumoSelecionados.quantidade === 1 ? 'matéria' : 'matérias'} ·{' '}
                    {resumoSelecionados.horas}h
                  </span>
                </section>

                {/* Atalho opcional para marcar períodos anteriores como Dispensado */}
                {itensPeriodosAnteriores.length > 0 && (
                  <div className="rounded-xl border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal p-gutter-md flex items-center justify-between gap-gutter-md">
                    <div className="flex flex-col gap-0.5 min-w-0">
                      <span className="font-title text-title-md text-on-offwhite dark:text-on-charcoal">
                        Marcar períodos anteriores como concluídos
                      </span>
                      <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
                        {labelPeriodosAnteriores} ({itensPeriodosAnteriores.length}{' '}
                        {itensPeriodosAnteriores.length === 1 ? 'matéria' : 'matérias'}) como
                        Dispensado, sem exigir notas.
                      </span>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={marcarAnterioresDispensados}
                      aria-label="Marcar períodos anteriores como concluídos (Dispensado)"
                      onClick={() => setMarcarAnterioresDispensados((prev) => !prev)}
                      className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors duration-state-change ease-state-change ${
                        marcarAnterioresDispensados
                          ? 'bg-navy dark:bg-blue-tint'
                          : 'bg-bar-inactive dark:bg-charcoal-elevated'
                      }`}
                    >
                      <span
                        className={`inline-block h-5 w-5 rounded-full transition-transform duration-state-change ease-state-change ${
                          marcarAnterioresDispensados
                            ? 'translate-x-6 bg-on-navy dark:bg-on-blue-tint'
                            : 'translate-x-1 bg-white dark:bg-on-canvas-muted'
                        }`}
                      />
                    </button>
                  </div>
                )}

                {/* Lista agrupada por Período */}
                <section className="flex flex-col gap-gutter-md">
                  {gruposPeriodos.map((grupo) => {
                    const todosMarcados =
                      grupo.itens.length > 0 &&
                      grupo.itens.every((item) => selecionadosSet.has(item.id));
                    return (
                      <div key={grupo.numero} className="flex flex-col gap-gutter-xs">
                        <div className="flex items-center justify-between gap-2 px-1">
                          <h2 className="font-label text-label-sm uppercase tracking-wider text-navy dark:text-blue-light">
                            {grupo.titulo}
                          </h2>
                          {grupo.itens.length > 0 && (
                            <button
                              type="button"
                              onClick={() => alternarPeriodoInteiro(grupo.itens)}
                              className="font-label text-label-sm text-offwhite-muted dark:text-on-canvas-muted hover:text-on-offwhite dark:hover:text-on-canvas transition-colors duration-state-change ease-state-change"
                            >
                              {todosMarcados ? 'desmarcar' : 'selecionar período'}
                            </button>
                          )}
                        </div>

                        {grupo.itens.map((item) => {
                          const selecionado = selecionadosSet.has(item.id);
                          const dispensado = dispensadosPreviewSet.has(item.id);
                          return (
                            <button
                              key={item.id}
                              type="button"
                              aria-pressed={selecionado}
                              onClick={() => alternarItemSelecionado(item.id)}
                              className={`rounded-xl px-gutter-lg py-3 flex items-center justify-between gap-gutter-md text-left transition-colors duration-state-change ease-state-change ${
                                selecionado
                                  ? 'bg-navy text-on-navy'
                                  : 'bg-white border border-outline-light text-on-offwhite hover:bg-offwhite dark:border-transparent dark:bg-charcoal dark:text-on-charcoal dark:hover:bg-charcoal-elevated'
                              }`}
                            >
                              <div className="flex flex-col min-w-0">
                                <span className="font-title text-title-md truncate">
                                  {item.nome}
                                </span>
                                <span
                                  className={`font-body text-body-sm ${
                                    selecionado
                                      ? 'text-blue-light'
                                      : 'text-offwhite-muted dark:text-on-canvas-muted'
                                  }`}
                                >
                                  {item.cargaHoraria}h
                                  {dispensado ? ' · será marcada como Dispensado' : ''}
                                </span>
                              </div>
                              <span
                                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                                  selecionado
                                    ? 'bg-blue-tint text-on-blue-tint'
                                    : dispensado
                                      ? 'bg-offwhite text-navy dark:bg-blue-mid dark:text-on-blue-mid'
                                      : 'bg-offwhite text-offwhite-muted dark:bg-charcoal-elevated dark:text-on-canvas-muted'
                                }`}
                              >
                                {selecionado ? (
                                  <MaterialIcon name="check" className="text-[16px]" />
                                ) : dispensado ? (
                                  <MaterialIcon name="done_all" className="text-[14px]" />
                                ) : null}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    );
                  })}

                  {itensOptativas.length > 0 && (
                    <div className="flex flex-col gap-gutter-xs">
                      <h2 className="font-label text-label-sm uppercase tracking-wider text-navy dark:text-blue-light px-1">
                        optativas
                      </h2>
                      {itensOptativas.map((item) => {
                        const selecionado = selecionadosSet.has(item.id);
                        return (
                          <button
                            key={item.id}
                            type="button"
                            aria-pressed={selecionado}
                            onClick={() => alternarItemSelecionado(item.id)}
                            className={`rounded-xl px-gutter-lg py-3 flex items-center justify-between gap-gutter-md text-left transition-colors duration-state-change ease-state-change ${
                              selecionado
                                ? 'bg-navy text-on-navy'
                                : 'bg-white border border-outline-light text-on-offwhite hover:bg-offwhite dark:border-transparent dark:bg-charcoal dark:text-on-charcoal dark:hover:bg-charcoal-elevated'
                            }`}
                          >
                            <div className="flex flex-col min-w-0">
                              <span className="font-title text-title-md truncate">{item.nome}</span>
                              <span
                                className={`font-body text-body-sm ${
                                  selecionado
                                    ? 'text-blue-light'
                                    : 'text-offwhite-muted dark:text-on-canvas-muted'
                                }`}
                              >
                                {item.cargaHoraria}h · optativa
                              </span>
                            </div>
                            <span
                              className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                                selecionado
                                  ? 'bg-blue-tint text-on-blue-tint'
                                  : 'bg-offwhite text-offwhite-muted dark:bg-charcoal-elevated dark:text-on-canvas-muted'
                              }`}
                            >
                              {selecionado ? (
                                <MaterialIcon name="check" className="text-[16px]" />
                              ) : null}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </section>

                {erro && (
                  <p
                    role="alert"
                    className="rounded-xl border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container px-gutter-md py-gutter-sm text-body-sm text-light-on-error-container dark:text-dark-on-error-container"
                  >
                    {erro}
                  </p>
                )}
              </main>

              <footer className="flex items-center gap-gutter-sm pt-gutter-md">
                <button
                  type="button"
                  disabled={salvando}
                  aria-label="Voltar para etapa 2"
                  onClick={() => {
                    setErro(null);
                    setEtapa(2);
                  }}
                  className="inline-flex items-center justify-center w-12 h-12 rounded-full border border-outline-light bg-white text-on-offwhite hover:bg-offwhite dark:border-transparent dark:bg-charcoal-elevated dark:text-on-charcoal-elevated shrink-0 dark:hover:bg-blue-mid transition-colors duration-state-change ease-state-change"
                >
                  <MaterialIcon name="arrow_back" className="text-[20px]" />
                </button>
                <button
                  type="button"
                  disabled={salvando}
                  onClick={() => void handleFinalizarOnboarding(true)}
                  className="flex-1 rounded-full bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite py-3.5 px-6 flex items-center justify-center gap-2 font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white transition-colors duration-state-change ease-state-change disabled:opacity-50"
                >
                  <span>{salvando ? 'salvando...' : 'começar semestre'}</span>
                  <MaterialIcon name="arrow_forward" className="text-[18px]" />
                </button>
              </footer>
            </motion.div>
          )}
      </div>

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
