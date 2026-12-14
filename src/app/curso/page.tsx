import type { Metadata } from 'next';
import React from 'react';
import { ROUTE_TITLES } from '@/lib/page-title';
import { CursoPageClient } from './CursoPageClient';

export const metadata: Metadata = {
  title: ROUTE_TITLES.curso,
};

export default function CursoPage() {
  return <CursoPageClient />;
}
