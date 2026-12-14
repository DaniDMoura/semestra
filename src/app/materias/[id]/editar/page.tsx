import type { Metadata } from 'next';
import React from 'react';
import { ROUTE_TITLES } from '@/lib/page-title';
import { MateriaForm } from '@/components/MateriaForm';

export const metadata: Metadata = {
  title: ROUTE_TITLES.editarMateria,
};

export default async function EditarMateriaPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return <MateriaForm materiaId={id} />;
}
