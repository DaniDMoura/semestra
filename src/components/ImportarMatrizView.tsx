'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { motion } from 'motion/react';
import { useSemestra } from '@/context/SemestraProvider';
import {
  analisarJsonMatrizCurricular,
  ESQUEMA_JSON_MATRIZ_EXEMPLO,
  PROMPT_IMPORTAR_MATRIZ_IA,
} from '@/domain/matriz-io';
import { lerArquivoComoTexto } from './ImportarBackupModal';
import { MaterialIcon } from './MaterialIcon';

async function copiarParaAreaTransferencia(texto: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(texto);
      return true;
    } catch {
      // Fall through to legacy execCommand fallback
    }
  }
  if (typeof document !== 'undefined') {
    const textarea = document.createElement('textarea');
    textarea.value = texto;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand?.('copy') ?? false;
    document.body.removeChild(textarea);
    return ok;
  }
  return false;
}

export function ImportarMatrizView() {
  const router = useRouter();
  const { state, importarMatrizCurricular } = useSemestra();

  const [jsonTexto, setJsonTexto] = useState('');
  const [promptCopiado, setPromptCopiado] = useState(false);
  const [erroUpload, setErroUpload] = useState<string | null>(null);
  const [erroImportacao, setErroImportacao] = useState<string | null>(null);
  const [importando, setImportando] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
    };
  }, []);

  const analise = useMemo(() => {
    if (!jsonTexto.trim()) return null;
    return analisarJsonMatrizCurricular(jsonTexto, state.materias);
  }, [jsonTexto, state.materias]);

  async function handleCopiarPrompt() {
    const ok = await copiarParaAreaTransferencia(PROMPT_IMPORTAR_MATRIZ_IA);
    if (ok) {
      setPromptCopiado(true);
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
      copyTimeoutRef.current = setTimeout(() => {
        setPromptCopiado(false);
      }, 3000);
    }
  }

  async function handleUploadArquivo(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setErroUpload(null);
    setErroImportacao(null);
    try {
      const conteudo = await lerArquivoComoTexto(file);
      setJsonTexto(conteudo);
    } catch (err) {
      setErroUpload(
        err instanceof Error ? err.message : 'Não foi possível ler o arquivo .json selecionado.',
      );
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  }

  async function handleConfirmarImportacao() {
    if (!analise?.valido || importando) return;
    setErroImportacao(null);
    setImportando(true);
    try {
      await importarMatrizCurricular(jsonTexto);
      router.push('/curso');
    } catch (err) {
      setErroImportacao(
        err instanceof Error ? err.message : 'Não foi possível importar a Matriz Curricular.',
      );
    } finally {
      setImportando(false);
    }
  }

  return (
    <div className="max-w-2xl mx-auto flex flex-col gap-gutter-md pb-24">
      {/* Cabeçalho contextual do fluxo dedicado */}
      <header className="flex items-center gap-gutter-sm pb-gutter-xs">
        <Link
          href="/curso"
          aria-label="Voltar para grade curricular"
          className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-offwhite dark:bg-charcoal text-on-offwhite dark:text-on-charcoal shrink-0 hover:bg-bar-inactive dark:hover:bg-charcoal-elevated transition-colors duration-state-change ease-state-change"
        >
          <MaterialIcon name="close" className="text-[18px]" />
        </Link>
        <div className="flex flex-col gap-0.5 min-w-0">
          <span className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
            grade curricular · 100% local
          </span>
          <h1 className="font-headline text-headline-md text-on-offwhite dark:text-on-canvas tracking-tight">
            importar com ia
          </h1>
        </div>
      </header>

      {/* Passo 01: Warm Off-White Hero Block */}
      <section className="rounded-2xl bg-white border border-outline-light dark:border-transparent dark:bg-offwhite text-on-offwhite p-gutter-lg flex flex-col gap-gutter-md">
        <div className="flex flex-col gap-1">
          <div className="flex items-baseline gap-2">
            <span className="font-metric tabular-nums text-metric-sm text-offwhite-muted">
              01
            </span>
            <h2 className="font-title text-title-lg text-on-offwhite">
              gere o json da grade
            </h2>
          </div>
          <p className="font-body text-body-sm text-offwhite-muted">
            Envie o PDF do seu curso com este prompt em qualquer chatbot de IA.
          </p>
        </div>

        <details className="group rounded-xl bg-offwhite dark:bg-white px-3.5 py-2.5">
          <summary className="flex items-center justify-between gap-2 cursor-pointer list-none">
            <span className="font-label text-label-sm text-on-white">
              ver esquema json esperado
            </span>
            <MaterialIcon
              name="expand_more"
              className="text-[18px] text-offwhite-muted transition-transform group-open:rotate-180"
            />
          </summary>
          <pre className="mt-2.5 pt-2.5 border-t border-outline-light font-metric text-[11px] leading-relaxed text-offwhite-muted overflow-x-auto">
            <code>{ESQUEMA_JSON_MATRIZ_EXEMPLO}</code>
          </pre>
        </details>

        <button
          type="button"
          onClick={handleCopiarPrompt}
          className="w-full rounded-xl bg-navy text-on-navy dark:bg-canvas dark:text-on-canvas py-3 px-4 inline-flex items-center justify-center gap-2 font-label text-label-lg hover:bg-blue-mid dark:hover:bg-charcoal-elevated transition-colors duration-state-change ease-state-change"
        >
          <MaterialIcon
            name={promptCopiado ? 'check' : 'content_copy'}
            className="text-[18px]"
          />
          <span>{promptCopiado ? 'prompt copiado ✓' : 'copiar prompt'}</span>
        </button>
      </section>

      {/* Passo 02: Charcoal Input Block */}
      <section className="rounded-2xl bg-white border border-outline-light dark:bg-charcoal dark:border-outline-dark p-gutter-lg flex flex-col gap-gutter-sm">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-baseline gap-2">
            <span className="font-metric tabular-nums text-metric-sm text-navy dark:text-blue-light">
              02
            </span>
            <label
              htmlFor="matriz-json-input"
              className="font-title text-title-md text-on-offwhite dark:text-on-charcoal"
            >
              cole o json gerado
            </label>
          </div>

          <div className="flex items-center gap-gutter-xs">
            <input
              ref={fileInputRef}
              id="matriz-json-file"
              type="file"
              accept=".json,application/json"
              aria-label="Enviar arquivo JSON da matriz"
              onChange={handleUploadArquivo}
              className="sr-only"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-offwhite text-navy dark:bg-charcoal-elevated dark:text-blue-light px-3 py-1.5 font-label text-label-sm hover:bg-bar-inactive dark:hover:bg-blue-mid dark:hover:text-on-blue-mid transition-colors duration-state-change ease-state-change"
            >
              <MaterialIcon name="upload_file" className="text-[16px]" />
              <span>enviar .json</span>
            </button>
          </div>
        </div>

        <textarea
          id="matriz-json-input"
          rows={7}
          value={jsonTexto}
          onChange={(e) => {
            setJsonTexto(e.target.value);
            setErroUpload(null);
            setErroImportacao(null);
          }}
          placeholder='{"curso": "Engenharia de Software", "periodos": [...]}'
          className="w-full rounded-xl bg-offwhite dark:bg-canvas border border-outline-light dark:border-outline-dark p-3.5 font-metric text-[12px] leading-relaxed text-on-offwhite dark:text-blue-tint focus:outline-none focus:ring-1 focus:ring-navy dark:focus:ring-blue-tint"
        />

        {erroUpload && (
          <p
            role="alert"
            className="font-body text-body-sm text-light-error dark:text-dark-error"
          >
            {erroUpload}
          </p>
        )}
      </section>

      {/* Passo 03: Midnight Blue Validation & Summary */}
      {analise && (
        <motion.section
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
          aria-live="polite"
          className={
            analise.valido
              ? 'rounded-2xl bg-navy text-on-navy p-gutter-lg flex flex-col gap-gutter-md'
              : 'rounded-2xl border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container p-gutter-lg flex flex-col gap-gutter-sm'
          }
        >
          {analise.valido && analise.preview ? (
            <>
              <div className="flex items-center gap-2 min-w-0">
                <MaterialIcon
                  name="check_circle"
                  filled
                  className="text-[20px] text-blue-tint shrink-0"
                />
                <span className="font-title text-title-md text-on-navy">
                  pronto para importar
                </span>
              </div>

              <div className="rounded-xl bg-blue-deep grid grid-cols-3 divide-x divide-blue-mid py-3">
                <div className="px-3 flex flex-col gap-0.5">
                  <span className="font-metric tabular-nums text-metric-lg text-on-navy">
                    {analise.preview.totalMaterias}
                  </span>
                  <span className="font-body text-body-sm text-blue-light">
                    matérias
                  </span>
                </div>
                <div className="px-3 flex flex-col gap-0.5">
                  <span className="font-metric tabular-nums text-metric-lg text-on-navy">
                    {analise.preview.totalPeriodos}
                  </span>
                  <span className="font-body text-body-sm text-blue-light">
                    períodos
                  </span>
                </div>
                <div className="px-3 flex flex-col gap-0.5">
                  <span className="font-metric tabular-nums text-metric-lg text-on-navy">
                    {analise.preview.totalPreRequisitos}
                  </span>
                  <span className="font-body text-body-sm text-blue-light">
                    pré-reqs
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-1 font-body text-body-sm text-blue-light">
                {analise.preview.materiasVinculadasHistorico > 0 ? (
                  <p>
                    {analise.preview.materiasVinculadasHistorico}{' '}
                    {analise.preview.materiasVinculadasHistorico === 1
                      ? 'matéria já cursada será vinculada'
                      : 'matérias já cursadas serão vinculadas'}{' '}
                    ao seu histórico.
                  </p>
                ) : (
                  <p>
                    Seus semestres, notas e faltas atuais serão preservados integralmente.
                  </p>
                )}

                {analise.preview.materiasHistoricoComoOptativas > 0 && (
                  <p>
                    {analise.preview.materiasHistoricoComoOptativas}{' '}
                    {analise.preview.materiasHistoricoComoOptativas === 1
                      ? 'matéria do histórico sem correspondência será mantida'
                      : 'matérias do histórico sem correspondência serão mantidas'}{' '}
                    em Optativas.
                  </p>
                )}

                {analise.preview.totalOptativas > 0 && (
                  <p>
                    Inclui {analise.preview.totalOptativas}{' '}
                    {analise.preview.totalOptativas === 1 ? 'optativa' : 'optativas'} no catálogo.
                  </p>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="flex items-center gap-gutter-sm">
                <MaterialIcon name="error" filled className="text-[20px] shrink-0" />
                <span className="font-title text-title-md">json inválido · verifique</span>
              </div>
              <ul className="list-disc pl-gutter-xl flex flex-col gap-gutter-xs font-body text-body-sm">
                {analise.erros.map((erro, index) => (
                  <li key={`${index}-${erro}`}>{erro}</li>
                ))}
              </ul>
            </>
          )}
        </motion.section>
      )}

      {erroImportacao && (
        <p
          role="alert"
          className="rounded-xl border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container p-gutter-md font-body text-body-sm"
        >
          {erroImportacao}
        </p>
      )}

      {/* Sticky Bottom Primary CTA */}
      <div className="fixed bottom-0 inset-x-0 z-30 bg-white dark:bg-canvas border-t border-outline-light dark:border-outline-dark px-gutter-sm py-3">
        <div className="max-w-2xl mx-auto flex items-center gap-gutter-sm">
          <Link
            href="/curso"
            className="inline-flex items-center justify-center rounded-xl border border-outline-light dark:border-outline-dark bg-white dark:bg-charcoal px-gutter-lg py-3 font-label text-label-lg text-on-offwhite dark:text-on-charcoal hover:bg-offwhite dark:hover:bg-charcoal-elevated transition-colors duration-state-change ease-state-change"
          >
            cancelar
          </Link>
          <button
            type="button"
            disabled={!analise?.valido || importando}
            onClick={handleConfirmarImportacao}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-navy text-on-navy dark:bg-offwhite dark:text-on-offwhite px-5 py-3.5 font-label text-label-lg hover:bg-blue-mid dark:hover:bg-white disabled:opacity-45 disabled:cursor-not-allowed transition-colors duration-state-change ease-state-change"
          >
            <MaterialIcon name="check" className="text-[18px]" />
            <span>{importando ? 'importando...' : 'confirmar importação'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
