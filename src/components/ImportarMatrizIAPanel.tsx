'use client';

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ESQUEMA_JSON_MATRIZ_EXEMPLO,
  PROMPT_IMPORTAR_MATRIZ_IA,
  ResultadoParseMatrizJson,
} from '@/domain/matriz-io';
import { formatarHoras } from '@/domain/formatters';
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

export interface ImportarMatrizIAPanelProps {
  jsonTexto: string;
  onJsonTextoChange: (valor: string) => void;
  analise: ResultadoParseMatrizJson | null;
  mostrarNotasHistorico?: boolean;
  compacto?: boolean;
  textareaId?: string;
  fileInputId?: string;
}

export function ImportarMatrizIAPanel({
  jsonTexto,
  onJsonTextoChange,
  analise,
  mostrarNotasHistorico = true,
  compacto = false,
  textareaId = 'matriz-json-input',
  fileInputId = 'matriz-json-file',
}: ImportarMatrizIAPanelProps) {
  const [promptCopiado, setPromptCopiado] = useState(false);
  const [erroUpload, setErroUpload] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const copyTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimeoutRef.current) clearTimeout(copyTimeoutRef.current);
    };
  }, []);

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
    try {
      const conteudo = await lerArquivoComoTexto(file);
      onJsonTextoChange(conteudo);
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

  const temMetadadosCurso = Boolean(
    analise?.valido &&
      analise.preview &&
      (analise.preview.cursoNome !== undefined ||
        analise.preview.cargaHorariaTotal !== undefined ||
        analise.preview.metaHorasComplementares !== undefined),
  );

  return (
    <div className="flex flex-col gap-gutter-md">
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

        <details className="group">
          <summary className="flex items-center justify-between gap-2 cursor-pointer list-none rounded-full bg-offwhite dark:bg-white px-4 py-3">
            <span className="font-label text-label-sm text-on-white">
              ver esquema json esperado
            </span>
            <MaterialIcon
              name="expand_more"
              className="text-[18px] text-offwhite-muted transition-transform duration-state-change ease-state-change group-open:rotate-180"
            />
          </summary>
          <pre className="mt-2 rounded-2xl bg-offwhite dark:bg-white p-3.5 border border-outline-light font-metric text-[11px] leading-relaxed text-offwhite-muted overflow-x-auto">
            <code>{ESQUEMA_JSON_MATRIZ_EXEMPLO}</code>
          </pre>
        </details>

        <button
          type="button"
          onClick={handleCopiarPrompt}
          className="w-full rounded-full bg-navy text-on-navy dark:bg-canvas dark:text-on-canvas py-3.5 px-5 inline-flex items-center justify-center gap-2 font-label text-label-lg hover:bg-blue-mid dark:hover:bg-charcoal-elevated transition-colors duration-state-change ease-state-change"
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
              htmlFor={textareaId}
              className="font-title text-title-md text-on-offwhite dark:text-on-charcoal"
            >
              cole o json gerado
            </label>
          </div>

          <div className="flex items-center gap-gutter-xs">
            <input
              ref={fileInputRef}
              id={fileInputId}
              type="file"
              accept=".json,application/json"
              aria-label="Enviar arquivo JSON da matriz"
              onChange={handleUploadArquivo}
              className="sr-only"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-full bg-offwhite text-navy dark:bg-charcoal-elevated dark:text-blue-light px-3.5 py-1.5 font-label text-label-sm hover:bg-bar-inactive dark:hover:bg-blue-mid dark:hover:text-on-blue-mid transition-colors duration-state-change ease-state-change"
            >
              <MaterialIcon name="upload_file" className="text-[16px]" />
              <span>enviar .json</span>
            </button>
          </div>
        </div>

        <textarea
          id={textareaId}
          rows={compacto ? 5 : 7}
          value={jsonTexto}
          onChange={(e) => {
            onJsonTextoChange(e.target.value);
            setErroUpload(null);
          }}
          placeholder='{"curso": "Engenharia de Software", "periodos": [...]}'
          className="w-full rounded-xl bg-offwhite dark:bg-canvas border border-outline-light dark:border-outline-dark p-3.5 font-metric text-[12px] leading-relaxed text-on-offwhite dark:text-blue-tint focus:outline-none focus:ring-1 focus:ring-navy dark:focus:ring-blue-tint"
        />

        {erroUpload && (
          <p
            role="alert"
            className="font-body text-body-sm text-danger-light dark:text-danger"
          >
            {erroUpload}
          </p>
        )}
      </section>

      {/* Passo 03: Forest Green Validation & Unified Preview */}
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

              {temMetadadosCurso && (
                <div className="rounded-xl bg-blue-deep px-3.5 py-2.5 flex flex-col gap-1.5">
                  {analise.preview.cursoNome && (
                    <div className="flex items-baseline justify-between gap-2">
                      <span className="font-label text-label-sm text-blue-light">curso</span>
                      <span className="font-title text-title-md text-on-navy text-right truncate">
                        {analise.preview.cursoNome}
                      </span>
                    </div>
                  )}
                  {(analise.preview.cargaHorariaTotal !== undefined ||
                    analise.preview.metaHorasComplementares !== undefined) && (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 border-t border-blue-mid/60">
                      {analise.preview.cargaHorariaTotal !== undefined && (
                        <span className="font-body text-body-sm text-blue-light">
                          carga total:{' '}
                          <strong className="font-metric tabular-nums text-blue-tint font-medium">
                            {formatarHoras(analise.preview.cargaHorariaTotal)}
                          </strong>
                        </span>
                      )}
                      {analise.preview.metaHorasComplementares !== undefined && (
                        <span className="font-body text-body-sm text-blue-light">
                          horas complementares:{' '}
                          <strong className="font-metric tabular-nums text-blue-tint font-medium">
                            {formatarHoras(analise.preview.metaHorasComplementares)}
                          </strong>
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}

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
                {mostrarNotasHistorico &&
                  (analise.preview.materiasVinculadasHistorico > 0 ? (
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
                  ))}

                {mostrarNotasHistorico && analise.preview.materiasHistoricoComoOptativas > 0 && (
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
    </div>
  );
}
