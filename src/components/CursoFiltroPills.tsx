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
      className="flex items-center gap-1.5 overflow-x-auto pb-0.5 lg:flex-wrap"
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
            className={`relative shrink-0 rounded-full px-3.5 py-1.5 font-label text-label-sm lowercase transition-colors duration-state-change ease-state-change ${
              ativo
                ? 'text-on-navy dark:text-navy'
                : 'bg-white border border-outline-light text-offwhite-muted hover:text-on-offwhite dark:bg-charcoal dark:border-transparent dark:text-on-canvas-muted dark:hover:text-on-canvas'
            }`}
          >
            {ativo && (
              <motion.span
                layoutId="curso-filtro-pill-ativo"
                transition={{ duration: 0.16, ease: [0.2, 0, 0, 1] }}
                className="absolute inset-0 rounded-full bg-navy dark:bg-blue-tint"
                aria-hidden="true"
              />
            )}
            <span className="relative z-10">{filtro.label.toLowerCase()}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
