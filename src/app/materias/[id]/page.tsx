import type { Metadata } from 'next';
import React from 'react';
import { ROUTE_TITLES } from '@/lib/page-title';
import { DetalheMateriaClient } from './DetalheMateriaClient';

export const metadata: Metadata = {
  title: ROUTE_TITLES.detalheMateria,
};

export default function DetalheMateriaPage() {
  return <DetalheMateriaClient />;
}
