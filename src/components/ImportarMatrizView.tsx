'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useSemestra } from '@/context/SemestraProvider';
import { analisarJsonMatrizCurricular } from '@/domain/matriz-io';
import { ImportarMatrizIAPanel } from './ImportarMatrizIAPanel';
import { MaterialIcon } from './MaterialIcon';

export function ImportarMatrizView() {
  const router = useRouter();
  const { state, importarMatrizCurricular } = useSemestra();

  const [jsonTexto, setJsonTexto] = useState('');
  const [erroImportacao, setErroImportacao] = useState<string | null>(null);
  const [importando, setImportando] = useState(false);

  const analise = useMemo(() => {
    if (!jsonTexto.trim()) return null;
    return analisarJsonMatrizCurricular(jsonTexto, state.materias);
  }, [jsonTexto, state.materias]);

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

      <ImportarMatrizIAPanel
        jsonTexto={jsonTexto}
        onJsonTextoChange={(valor) => {
          setJsonTexto(valor);
          setErroImportacao(null);
        }}
        analise={analise}
        mostrarNotasHistorico
      />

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
