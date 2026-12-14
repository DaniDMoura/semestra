import type { Metadata } from 'next';
import React from 'react';
import { ROUTE_TITLES } from '@/lib/page-title';
import { HistoricoView } from '@/components/HistoricoView';

export const metadata: Metadata = {
  title: ROUTE_TITLES.historico,
};

export default function HistoricoPage() {
  return <HistoricoView />;
}
