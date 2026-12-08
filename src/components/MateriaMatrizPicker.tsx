'use client';

import React, { useMemo } from 'react';
import { motion } from 'motion/react';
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
    <section className="rounded-2xl border border-light-outline-variant/60 dark:border-[#2C2E33] bg-light-surface-container-lowest dark:bg-[#18191C] p-gutter-lg flex flex-col gap-gutter-md">
      <div className="flex flex-col gap-1.5">
        <label
          htmlFor="materia-item-matriz"
          className="font-label text-label-sm text-navy dark:text-[#B8C6EA]"
        >
          Item da Matriz Curricular (opcional)
        </label>
        <select
          id="materia-item-matriz"
          value={selectedItemId ?? ''}
          onChange={handleChange}
          className="rounded-xl border border-light-outline-variant dark:border-[#2C2E33] bg-light-surface dark:bg-[#23252A] px-4 py-3 font-body text-body-md text-light-on-surface dark:text-[#F2F1EE] focus:border-navy dark:focus:border-[#B8C6EA] focus:outline-none transition-colors duration-state-change"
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
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-[#A1A1A6]">
          Selecione um item da matriz para preencher nome e carga horária automaticamente, ou deixe
          como matéria avulsa para cadastrar livremente.
        </p>
      </div>

      {preRequisitosPendentes.length > 0 && (
        <motion.div
          role="status"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
          className="rounded-xl border border-light-warning/40 border-l-4 border-l-light-warning bg-light-warning-container/60 dark:border-[#22304C] dark:border-l-[#D8E2FF] dark:bg-[#0B1B36] px-gutter-md py-gutter-sm flex items-start gap-gutter-sm"
        >
          <MaterialIcon
            name="warning"
            className="text-[20px] text-light-warning dark:text-[#D8E2FF] shrink-0 mt-0.5"
          />
          <div className="flex flex-col gap-0.5">
            <span className="font-label text-label-lg text-light-on-warning-container dark:text-[#F2F1EE]">
              Pré-requisitos pendentes
            </span>
            <p className="font-body text-body-sm text-light-on-warning-container dark:text-[#B8C6EA]">
              Esta matéria está bloqueada na matriz porque ainda falta concluir:{' '}
              <strong className="text-light-on-warning-container dark:text-[#F2F1EE]">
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
