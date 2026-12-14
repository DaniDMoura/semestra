'use client';

import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { ItemMatriz, MatrizCurricular } from '@/domain/types';
import { ItemMatrizResolvido, ROTULO_STATUS_ITEM_MATRIZ } from '@/domain/matriz';
import { formatarHoras } from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';

interface MateriaMatrizPickerProps {
  matriz: MatrizCurricular;
  itensResolvidos: Map<string, ItemMatrizResolvido>;
  selectedItemId: string | null;
  onSelect: (item: ItemMatriz | null) => void;
}

export function MateriaMatrizPicker({
  matriz,
  itensResolvidos,
  selectedItemId,
  onSelect,
}: MateriaMatrizPickerProps) {
  const { gruposPeriodos, optativas, itemPorId } = useMemo(() => {
    const mapa = new Map<string, ItemMatriz>();
    for (const item of matriz.itens) {
      mapa.set(item.id, item);
    }

    const periodosOrdenados = [...matriz.periodos].sort((a, b) => a.numero - b.numero);
    const numerosConhecidos = new Set(periodosOrdenados.map((p) => p.numero));

    const grupos = periodosOrdenados
      .map((periodo) => ({
        key: `periodo-${periodo.numero}`,
        label: periodo.nome
          ? `${periodo.numero}º período — ${periodo.nome}`
          : `${periodo.numero}º período`,
        itens: matriz.itens.filter((item) => !item.optativa && item.periodo === periodo.numero),
      }))
      .filter((grupo) => grupo.itens.length > 0);

    const opt = matriz.itens.filter(
      (item) => item.optativa || item.periodo === null || !numerosConhecidos.has(item.periodo),
    );

    return { gruposPeriodos: grupos, optativas: opt, itemPorId: mapa };
  }, [matriz]);

  function formatarOpcao(item: ItemMatriz): string {
    const resolvido = itensResolvidos.get(item.id);
    const statusLabel = resolvido ? ROTULO_STATUS_ITEM_MATRIZ[resolvido.status].singular : '';
    return statusLabel
      ? `${item.nome} (${formatarHoras(item.cargaHoraria)}) · ${statusLabel}`
      : `${item.nome} (${formatarHoras(item.cargaHoraria)})`;
  }

  function handleChange(e: React.ChangeEvent<HTMLSelectElement>) {
    const valor = e.target.value;
    if (!valor) {
      onSelect(null);
      return;
    }
    const item = itemPorId.get(valor) ?? null;
    onSelect(item);
  }

  const resolvidoSelecionado = selectedItemId ? itensResolvidos.get(selectedItemId) ?? null : null;
  const preRequisitosPendentes =
    resolvidoSelecionado &&
    !resolvidoSelecionado.materiaConcluida &&
    !resolvidoSelecionado.materiaAtiva
      ? resolvidoSelecionado.preRequisitosPendentes
      : [];

  return (
    <section className="flex flex-col gap-gutter-sm pb-gutter-md border-b border-outline-light dark:border-outline-dark">
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="materia-item-matriz"
          className="font-label text-label-sm text-navy dark:text-blue-light"
        >
          item da matriz curricular (opcional)
        </label>
        <div className="relative">
          <select
            id="materia-item-matriz"
            value={selectedItemId ?? ''}
            onChange={handleChange}
            className="w-full appearance-none rounded-xl border border-outline-light dark:border-0 bg-white dark:bg-charcoal pl-4 pr-10 py-3 font-body text-body-md text-on-offwhite dark:text-on-charcoal focus:border-navy dark:focus:ring-1 dark:focus:ring-blue-light focus:outline-none transition-colors duration-state-change ease-state-change"
          >
            <option value="">Matéria avulsa (não vinculada à matriz)</option>
            {gruposPeriodos.map((grupo) => (
              <optgroup key={grupo.key} label={grupo.label}>
                {grupo.itens.map((item) => (
                  <option key={item.id} value={item.id}>
                    {formatarOpcao(item)}
                  </option>
                ))}
              </optgroup>
            ))}
            {optativas.length > 0 && (
              <optgroup label="Optativas">
                {optativas.map((item) => (
                  <option key={item.id} value={item.id}>
                    {formatarOpcao(item)}
                  </option>
                ))}
              </optgroup>
            )}
          </select>
          <MaterialIcon
            name="expand_more"
            className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-[20px] text-offwhite-muted dark:text-on-canvas-muted"
          />
        </div>
        <p className="font-body text-body-sm text-offwhite-muted dark:text-on-canvas-muted">
          Selecione um item da matriz para preencher nome e carga horária automaticamente, ou deixe
          como matéria avulsa.
        </p>
      </div>

      {preRequisitosPendentes.length > 0 && (
        <motion.div
          role="status"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
          className="rounded-xl border border-light-warning/40 border-l-4 border-l-light-warning bg-light-warning-container/60 dark:border-blue-mid dark:border-l-blue-tint dark:bg-blue-deep px-gutter-md py-gutter-sm flex items-start gap-gutter-sm"
        >
          <MaterialIcon
            name="warning"
            className="text-[20px] text-light-warning dark:text-blue-tint shrink-0 mt-0.5"
          />
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-lg text-light-on-warning-container dark:text-on-navy">
              Pré-requisitos pendentes
            </span>
            <p className="font-body text-body-sm text-light-on-warning-container dark:text-blue-light">
              Esta matéria está bloqueada na matriz porque ainda falta concluir:{' '}
              <strong className="text-light-on-warning-container dark:text-on-navy">
                {preRequisitosPendentes.map((p) => p.nome).join(', ')}
              </strong>
              . Você ainda pode confirmar a matrícula normalmente (ex.: co-requisito ou dispensa).
            </p>
          </div>
        </motion.div>
      )}
    </section>
  );
}
