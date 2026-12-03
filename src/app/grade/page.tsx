'use client';

import React, { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { GradeAgendaView } from '@/components/GradeAgendaView';

function GradePageContent() {
  const searchParams = useSearchParams();
  const tab = searchParams.get('tab');
  const nova = searchParams.get('nova');

  return (
    <GradeAgendaView
      abaInicial={tab === 'agenda' ? 'agenda' : 'grade'}
      abrirNovaTarefaInicial={nova === '1'}
    />
  );
}

export default function GradePage() {
  return (
    <Suspense fallback={null}>
      <GradePageContent />
    </Suspense>
  );
}
