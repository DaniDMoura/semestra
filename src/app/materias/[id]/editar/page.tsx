import type { Metadata } from 'next';
import React from 'react';
import { ROUTE_TITLES } from '@/lib/page-title';
import { EditarMateriaClient } from './EditarMateriaClient';

export const metadata: Metadata = {
  title: ROUTE_TITLES.editarMateria,
};

export default function EditarMateriaPage() {
  return <EditarMateriaClient />;
}
