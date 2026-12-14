import type { Metadata } from 'next';
import React from 'react';
import { ROUTE_TITLES } from '@/lib/page-title';
import { FecharSemestreWizard } from '@/components/FecharSemestreWizard';

export const metadata: Metadata = {
  title: ROUTE_TITLES.fecharSemestre,
};

export default function FecharSemestrePage() {
  return <FecharSemestreWizard />;
}
