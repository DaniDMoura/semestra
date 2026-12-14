import type { Metadata, Viewport } from 'next';
import './globals.css';
import { SemestraProvider } from '@/context/SemestraProvider';
import { ReleasesProvider } from '@/context/ReleasesProvider';
import { AppShell } from '@/components/AppShell';
import { MotionProvider } from '@/components/MotionProvider';
import { PwaRegistrar } from '@/components/PwaRegistrar';
import { loadReleasesData } from '@/lib/releases-server';
import { APP_TITLE, APP_TITLE_TEMPLATE } from '@/lib/page-title';

export const metadata: Metadata = {
  title: {
    default: APP_TITLE,
    template: APP_TITLE_TEMPLATE,
  },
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
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icons/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  themeColor: '#0A291E', // conventions-ignore
};

const THEME_INIT_SCRIPT = `
(function() {
  try {
    var raw = window.localStorage.getItem('semestra:tema');
    var tema = raw === 'light' ? 'light' : 'dark';
    if (raw === 'system') {
      var prefersLight = window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches;
      tema = prefersLight ? 'light' : 'dark';
      window.localStorage.setItem('semestra:tema', tema);
    }
    var root = document.documentElement;
    if (tema === 'dark') {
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
    <html lang="pt-BR" className="dark" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Mulish:wght@400;500;600;700&family=Radio+Canada+Big:wght@400;500;600;700&family=Spline+Sans+Mono:wght@400;500;600&display=swap"
        />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:opsz,wght,FILL,GRAD@20..48,100..700,0..1,-50..200&display=swap"
        />
      </head>
      <body className="font-body antialiased bg-canvas-light text-on-offwhite dark:bg-canvas dark:text-on-canvas min-h-screen">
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
