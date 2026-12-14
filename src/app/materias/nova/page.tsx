import type { Metadata } from 'next';
import React from 'react';
import { ROUTE_TITLES } from '@/lib/page-title';
import { MateriaForm } from '@/components/MateriaForm';

export const metadata: Metadata = {
  title: ROUTE_TITLES.novaMateria,
};

export default function NovaMateriaPage() {
  return <MateriaForm />;
}
