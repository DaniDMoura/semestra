import type { Metadata } from 'next';
import { ROUTE_TITLES } from '@/lib/page-title';
import { AjustesView } from '@/components/AjustesView';

export const metadata: Metadata = {
  title: ROUTE_TITLES.ajustes,
};

export default function AjustesPage() {
  return <AjustesView />;
}
