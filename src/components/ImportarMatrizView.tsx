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
    <div className="max-w-2xl mx-auto flex flex-col gap-gutter-xl pb-24">
      {/* Cabeçalho contextual do fluxo dedicado */}
      <header className="flex items-center gap-gutter-md">
        <Link
          href="/curso"
          aria-label="Voltar para grade curricular"
          className="inline-flex items-center justify-center w-10 h-10 rounded-full border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface dark:text-dark-on-surface shrink-0 hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors duration-state-change"
        >
          <MaterialIcon name="close" className="text-[18px]" />
        </Link>
        <div className="flex flex-col gap-gutter-xs min-w-0">
          <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Grade Curricular · 100% local
          </span>
          <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
            Importar com IA
          </h1>
        </div>
      </header>

      {/* Passo 01: Gere o JSON da grade */}
      <section className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col gap-gutter-md">
        <div className="flex flex-col gap-gutter-xs">
          <div className="flex items-baseline gap-gutter-sm">
            <span className="font-metric tabular-nums text-metric-sm text-navy dark:text-dark-primary">
              01
            </span>
            <h2 className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">
              Gere o JSON da grade
            </h2>
          </div>
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Envie o PDF do seu curso com este prompt em qualquer chatbot de IA.
          </p>
        </div>

        <details className="group rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm">
          <summary className="flex items-center justify-between gap-gutter-sm cursor-pointer list-none">
            <span className="font-label text-label-sm text-light-on-surface dark:text-dark-on-surface">
              Ver esquema JSON esperado
            </span>
            <MaterialIcon
              name="expand_more"
              className="text-[18px] text-light-on-surface-variant dark:text-dark-on-surface-variant transition-transform group-open:rotate-180"
            />
          </summary>
          <pre className="mt-gutter-sm pt-gutter-sm border-t border-light-outline-variant dark:border-dark-outline-variant font-metric text-[11px] leading-relaxed text-light-on-surface-variant dark:text-dark-on-surface-variant overflow-x-auto">
            <code>{ESQUEMA_JSON_MATRIZ_EXEMPLO}</code>
          </pre>
        </details>

        <button
          type="button"
          onClick={handleCopiarPrompt}
          className="w-full rounded bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary py-gutter-md px-gutter-lg inline-flex items-center justify-center gap-gutter-sm font-label text-label-lg hover:bg-light-primary transition-colors duration-state-change"
        >
          <MaterialIcon
            name={promptCopiado ? 'check' : 'content_copy'}
            className="text-[18px]"
          />
          <span>{promptCopiado ? 'Prompt copiado ✓' : 'Copiar prompt'}</span>
        </button>
      </section>

      {/* Passo 02: Cole o JSON gerado ou envie .json */}
      <section className="rounded-lg border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-xl flex flex-col gap-gutter-md">
        <div className="flex items-center justify-between gap-gutter-sm flex-wrap">
          <div className="flex items-baseline gap-gutter-sm">
            <span className="font-metric tabular-nums text-metric-sm text-navy dark:text-dark-primary">
              02
            </span>
            <label
              htmlFor="matriz-json-input"
              className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface"
            >
              Cole o JSON gerado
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
              className="inline-flex items-center gap-gutter-xs rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-gutter-md py-gutter-xs font-label text-label-sm text-navy dark:text-dark-primary hover:bg-light-surface-container-high dark:hover:bg-dark-surface-container-high transition-colors duration-state-change"
            >
              <MaterialIcon name="upload_file" className="text-[16px]" />
              <span>Enviar .json</span>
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
          className="w-full rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface p-gutter-md font-metric text-[12px] leading-relaxed text-light-on-surface dark:text-dark-on-surface focus:outline-none focus:ring-2 focus:ring-navy dark:focus:ring-dark-primary"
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

      {/* Cartão de Validação & Prévia */}
      {analise && (
        <motion.section
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.2, 0, 0, 1] }}
          aria-live="polite"
          className={
            analise.valido
              ? 'rounded-lg bg-navy text-on-navy p-gutter-xl flex flex-col gap-gutter-md border border-navy'
              : 'rounded-lg border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container p-gutter-xl flex flex-col gap-gutter-sm'
          }
        >
          {analise.valido && analise.preview ? (
            <>
              <div className="flex items-center gap-gutter-sm">
                <MaterialIcon
                  name="check_circle"
                  filled
                  className="text-[20px] text-light-on-primary-container shrink-0"
                />
                <span className="font-title text-title-md text-on-navy">
                  Pronto para importar
                </span>
              </div>

              <div className="rounded bg-on-navy/10 grid grid-cols-3 divide-x divide-on-navy/15 py-gutter-md">
                <div className="px-gutter-md flex flex-col gap-gutter-xs">
                  <span className="font-metric tabular-nums text-metric-lg text-on-navy">
                    {analise.preview.totalMaterias}
                  </span>
                  <span className="font-body text-body-sm text-light-on-primary-container">
                    matérias
                  </span>
                </div>
                <div className="px-gutter-md flex flex-col gap-gutter-xs">
                  <span className="font-metric tabular-nums text-metric-lg text-on-navy">
                    {analise.preview.totalPeriodos}
                  </span>
                  <span className="font-body text-body-sm text-light-on-primary-container">
                    períodos
                  </span>
                </div>
                <div className="px-gutter-md flex flex-col gap-gutter-xs">
                  <span className="font-metric tabular-nums text-metric-lg text-on-navy">
                    {analise.preview.totalPreRequisitos}
                  </span>
                  <span className="font-body text-body-sm text-light-on-primary-container">
                    pré-reqs
                  </span>
                </div>
              </div>

              <div className="flex flex-col gap-gutter-xs font-body text-body-sm text-light-on-primary-container">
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
                <span className="font-title text-title-md">JSON inválido · verifique</span>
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
          className="rounded border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container text-light-on-error-container dark:text-dark-on-error-container p-gutter-md font-body text-body-sm"
        >
          {erroImportacao}
        </p>
      )}

      {/* CTA principal */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-gutter-sm">
        <Link
          href="/curso"
          className="inline-flex items-center justify-center rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-lg py-gutter-md font-label text-label-lg text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
        >
          Cancelar
        </Link>
        <button
          type="button"
          disabled={!analise?.valido || importando}
          onClick={handleConfirmarImportacao}
          className="inline-flex items-center justify-center gap-gutter-xs rounded bg-navy text-on-navy dark:bg-dark-primary dark:text-dark-on-primary px-gutter-xl py-gutter-md font-label text-label-lg hover:bg-light-primary disabled:opacity-45 disabled:cursor-not-allowed transition-colors duration-state-change"
        >
          <MaterialIcon name="check" className="text-[18px]" />
          <span>{importando ? 'Importando...' : 'Confirmar importação'}</span>
        </button>
      </div>
    </div>
  );
}
