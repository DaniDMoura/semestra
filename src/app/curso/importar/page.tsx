import type { Metadata } from 'next';
import React from 'react';
import { ROUTE_TITLES } from '@/lib/page-title';
import { ImportarMatrizView } from '@/components/ImportarMatrizView';

export const metadata: Metadata = {
  title: ROUTE_TITLES.importarMatriz,
};

export default function ImportarMatrizPage() {
  return <ImportarMatrizView />;
}
