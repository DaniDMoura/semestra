import type { Metadata, Viewport } from 'next';
import './globals.css';
import { SemestraProvider } from '@/context/SemestraProvider';
import { AppShell } from '@/components/AppShell';

export const metadata: Metadata = {
  title: 'Semestra — Planejador Acadêmico',
  description:
    'Planejador acadêmico 100% local-first para acompanhar progresso do Curso, CR, Faltas, Avaliações, Grade Semanal e Agenda.',
};

export const viewport: Viewport = {
  themeColor: '#071732',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Crimson+Pro:ital,wght@0,500;0,600;0,700;1,500&family=Lato:wght@400;700&family=Spline+Sans+Mono:wght@500;600&display=swap"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200"
        />
      </head>
      <body className="font-body bg-light-surface text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface min-h-screen">
        <SemestraProvider>
          <AppShell>{children}</AppShell>
        </SemestraProvider>
      </body>
    </html>
  );
}
