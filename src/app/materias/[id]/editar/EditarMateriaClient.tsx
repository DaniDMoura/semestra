'use client';

import React from 'react';
import { useParams } from 'next/navigation';
import { MateriaForm } from '@/components/MateriaForm';

export function EditarMateriaClient() {
  const params = useParams<{ id: string }>();
  const materiaId = typeof params?.id === 'string' ? params.id : '';

  return <MateriaForm materiaId={materiaId} />;
}
