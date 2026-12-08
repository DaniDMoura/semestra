'use client';

import React from 'react';
import { motion } from 'motion/react';
import { FILTROS_STATUS_MATRIZ, FiltroStatusMatriz } from '@/domain/matriz';

interface CursoFiltroPillsProps {
  filtroAtivo: FiltroStatusMatriz;
  onSelecionar: (filtro: FiltroStatusMatriz) => void;
}

export function CursoFiltroPills({ filtroAtivo, onSelecionar }: CursoFiltroPillsProps) {
  return (
    <div
      role="group"
      aria-label="Filtrar matérias por status"
      className="flex flex-wrap items-center gap-gutter-sm"
    >
      {FILTROS_STATUS_MATRIZ.map((filtro) => {
        const ativo = filtroAtivo === filtro.id;
        return (
          <motion.button
            key={filtro.id}
            type="button"
            aria-pressed={ativo}
            whileTap={{ scale: 0.97 }}
            onClick={() => onSelecionar(filtro.id)}
            className={`relative rounded-full px-gutter-md py-gutter-xs font-label text-label-sm transition-colors duration-state-change ${
              ativo
                ? 'text-on-navy dark:text-dark-on-primary'
                : 'border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface'
            }`}
          >
            {ativo && (
              <motion.span
                layoutId="curso-filtro-pill-ativo"
                transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
                className="absolute inset-0 rounded-full bg-navy dark:bg-dark-primary"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10">{filtro.label}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
