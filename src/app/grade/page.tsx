import type { Metadata } from 'next';
import React from 'react';
import { ROUTE_TITLES } from '@/lib/page-title';
import { GradePageClient } from './GradePageClient';

export const metadata: Metadata = {
  title: ROUTE_TITLES.grade,
};

export default function GradePage() {
  return <GradePageClient />;
}
