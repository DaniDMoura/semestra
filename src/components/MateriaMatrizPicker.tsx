'use client';

import React, { useMemo } from 'react';
import { ItemMatriz, MatrizCurricular } from '@/domain/types';
import { ItemMatrizResolvido, StatusItemMatriz } from '@/domain/matriz';
import { formatarHoras } from '@/domain/formatters';
import { MaterialIcon } from './MaterialIcon';

interface MateriaMatrizPickerProps {
  matriz: MatrizCurricular;
  itensResolvidos: Map<string, ItemMatrizResolvido>;
  selectedItemId: string | null;
  onSelect: (item: ItemMatriz | null) => void;
}

const ROTULO_STATUS: Record<StatusItemMatriz, string> = {
  concluida: 'Concluída',
  em_curso: 'Em curso',
  planejada: 'Planejada',
  disponivel: 'Disponível',
  bloqueada: 'Bloqueada',
};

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
    const statusLabel = resolvido ? ROTULO_STATUS[resolvido.status] : '';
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
    <section className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-gutter-lg flex flex-col gap-gutter-md">
      <div className="flex flex-col gap-gutter-xs">
        <label
          htmlFor="materia-item-matriz"
          className="font-label text-label-sm uppercase text-light-on-surface-variant dark:text-dark-on-surface-variant"
        >
          Item da Matriz Curricular (opcional)
        </label>
        <select
          id="materia-item-matriz"
          value={selectedItemId ?? ''}
          onChange={handleChange}
          className="rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface dark:bg-dark-surface px-gutter-md py-gutter-sm font-body text-body-md text-light-on-surface dark:text-dark-on-surface"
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
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Selecione um item da matriz para preencher nome e carga horária automaticamente, ou deixe
          como matéria avulsa para cadastrar livremente.
        </p>
      </div>

      {preRequisitosPendentes.length > 0 && (
        <div
          role="status"
          className="rounded-md border border-light-warning/40 border-l-4 border-l-light-warning bg-light-warning-container/60 dark:border-dark-warning/40 dark:border-l-dark-warning dark:bg-dark-warning-container/40 px-gutter-md py-gutter-sm flex items-start gap-gutter-sm"
        >
          <MaterialIcon
            name="warning"
            className="text-[20px] text-light-warning dark:text-dark-warning shrink-0 mt-0.5"
          />
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-lg text-light-on-warning-container dark:text-dark-on-warning-container">
              Pré-requisitos pendentes
            </span>
            <p className="font-body text-body-sm text-light-on-warning-container dark:text-dark-on-warning-container">
              Esta matéria está bloqueada na matriz porque ainda falta concluir:{' '}
              <strong>{preRequisitosPendentes.map((p) => p.nome).join(', ')}</strong>. Você ainda
              pode confirmar a matrícula normalmente (ex.: co-requisito ou dispensa).
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
