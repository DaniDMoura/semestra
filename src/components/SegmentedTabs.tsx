'use client';

import React from 'react';
import { motion, useReducedMotion } from 'motion/react';

export interface SegmentedTabItem<T extends string> {
  id: T;
  label: string;
  buttonId?: string;
  controlsId?: string;
}

interface SegmentedTabsProps<T extends string> {
  tabs: readonly SegmentedTabItem<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  layoutId: string;
  layout?: 'grid' | 'inline';
  size?: 'sm' | 'compact' | 'md';
  surface?: 'offwhite' | 'white';
  className?: string;
}

const INDICATOR_SPRING = {
  type: 'spring' as const,
  stiffness: 450,
  damping: 36,
};

const INSTANT_TRANSITION = { duration: 0 };

export function SegmentedTabs<T extends string>({
  tabs,
  value,
  onChange,
  ariaLabel,
  layoutId,
  layout = 'grid',
  size = 'md',
  surface = 'offwhite',
  className = '',
}: SegmentedTabsProps<T>) {
  const prefersReducedMotion = useReducedMotion();

  const layoutClass =
    layout === 'inline'
      ? 'inline-flex items-center'
      : tabs.length === 3
        ? 'grid grid-cols-3'
        : 'grid grid-cols-2';

  const surfaceClass =
    surface === 'white'
      ? 'bg-white border border-outline-light dark:border-transparent dark:bg-charcoal'
      : 'bg-offwhite border border-outline-light dark:border-transparent dark:bg-charcoal';

  const buttonSizeClass =
    size === 'sm'
      ? layout === 'inline'
        ? 'py-2 px-3.5 font-label text-label-sm whitespace-nowrap'
        : 'py-2 px-4 font-label text-label-sm whitespace-nowrap'
      : size === 'compact'
        ? 'py-2 px-4 font-label text-label-lg'
        : 'py-2.5 px-4 font-label text-label-lg';

  return (
    <div
      role="tablist"
      aria-label={ariaLabel}
      className={`${layoutClass} p-1 rounded-full ${surfaceClass} ${className}`.trim()}
    >
      {tabs.map((tab) => {
        const ativa = value === tab.id;
        return (
          <button
            key={tab.id}
            id={tab.buttonId}
            type="button"
            role="tab"
            aria-selected={ativa}
            aria-controls={tab.controlsId}
            onClick={() => onChange(tab.id)}
            className={`relative rounded-full text-center transition-colors duration-state-change ease-state-change ${buttonSizeClass} ${
              ativa
                ? 'text-on-navy dark:text-on-offwhite'
                : 'text-offwhite-muted dark:text-on-charcoal hover:text-navy dark:hover:text-blue-light'
            }`}
          >
            {ativa && (
              <motion.span
                layoutId={prefersReducedMotion ? undefined : layoutId}
                transition={prefersReducedMotion ? INSTANT_TRANSITION : INDICATOR_SPRING}
                className="absolute inset-0 rounded-full bg-navy dark:bg-offwhite"
              />
            )}
            <span className="relative z-10">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );
}
