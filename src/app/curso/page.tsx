'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { CursoView } from '@/components/CursoView';

function CursoPageContent() {
  const searchParams = useSearchParams();
  const tab = searchParams.get('tab');

  return <CursoView abaInicial={tab === 'complementares' ? 'complementares' : 'grade'} />;
}

export default function CursoPage() {
  return (
    <Suspense fallback={null}>
      <CursoPageContent />
    </Suspense>
  );
}
