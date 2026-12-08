import type { Metadata, Viewport } from 'next';
import './globals.css';
import { SemestraProvider } from '@/context/SemestraProvider';
import { ReleasesProvider } from '@/context/ReleasesProvider';
import { AppShell } from '@/components/AppShell';
import { MotionProvider } from '@/components/MotionProvider';
import { PwaRegistrar } from '@/components/PwaRegistrar';
import { loadReleasesData } from '@/lib/releases-server';

export const metadata: Metadata = {
  title: 'Semestra — Planejador Acadêmico',
  description:
    'Planejador acadêmico 100% local-first para acompanhar progresso do Curso, CR, Faltas, Avaliações, Grade Semanal e Agenda.',
  manifest: '/manifest.webmanifest',
  appleWebApp: {
    capable: true,
    title: 'Semestra',
    statusBarStyle: 'default',
  },
  icons: {
    icon: [
      { url: '/icons/icon.svg', type: 'image/svg+xml' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#071732',
};

const THEME_INIT_SCRIPT = `
(function() {
  try {
    var tema = window.localStorage.getItem('semestra:tema') || 'system';
    var root = document.documentElement;
    if (tema === 'dark') {
      root.classList.add('dark');
    } else if (tema === 'light') {
      root.classList.remove('dark');
    } else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  } catch (e) {}
})();
`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const { currentVersion, releases } = loadReleasesData();

  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Crimson+Pro:ital,wght@0,500;0,600;0,700;1,500&family=Lato:wght@400;700&family=Spline+Sans+Mono:wght@500;600&display=swap"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap"
        />
      </head>
      <body className="font-body bg-light-surface text-light-on-surface dark:bg-dark-surface dark:text-dark-on-surface min-h-screen">
        <PwaRegistrar />
        <MotionProvider>
          <SemestraProvider>
            <ReleasesProvider currentVersion={currentVersion} releases={releases}>
              <AppShell>{children}</AppShell>
            </ReleasesProvider>
          </SemestraProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
