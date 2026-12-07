import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { ReleasesProvider, ULTIMA_VERSAO_VISTA_KEY } from '@/context/ReleasesProvider';
import { AppShell } from './AppShell';
import { AjustesView } from './AjustesView';
import { GITHUB_RELEASES_URL, type ReleaseEntry } from '@/domain/releases';

vi.mock('next/navigation', () => ({
  usePathname: () => '/ajustes',
  useRouter: () => ({ push: vi.fn() }),
}));

const MOCK_RELEASES: ReleaseEntry[] = [
  {
    version: '1.2.0',
    date: '2026-12-20',
    url: 'https://github.com/DaniDMoura/semestra/compare/v1.1.0...v1.2.0',
    sections: [
      {
        title: 'Features',
        items: ['add release notes modal'],
      },
    ],
  },
  {
    version: '1.1.0',
    date: '2026-12-10',
    url: 'https://github.com/DaniDMoura/semestra/compare/v1.0.0...v1.1.0',
    sections: [
      {
        title: 'Bug Fixes',
        items: ['fix CR calculation edge case'],
      },
    ],
  },
  {
    version: '1.0.0',
    date: '2026-12-07',
    url: 'https://github.com/DaniDMoura/semestra/releases/tag/v1.0.0',
    sections: [
      {
        title: 'Features',
        items: ['initial Semestra release'],
      },
    ],
  },
];

beforeEach(() => {
  window.localStorage.clear();
});

describe('Experiência de Novidades (Releases) no App', () => {
  it('abre automaticamente o modal de Novidades para usuário recorrente mostrando todas as versões perdidas e salva a versão ao fechar', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(ULTIMA_VERSAO_VISTA_KEY, '1.0.0');

    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-test-novidades-auto' });
    await repository.carregarDadosDemonstracao();

    render(
      <SemestraProvider repository={repository}>
        <ReleasesProvider currentVersion="1.2.0" releases={MOCK_RELEASES}>
          <AppShell>
            <div>Conteúdo principal</div>
          </AppShell>
        </ReleasesProvider>
      </SemestraProvider>,
    );

    const dialog = await screen.findByRole('dialog', { name: /Novidades/i });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByText('add release notes modal')).toBeInTheDocument();
    expect(screen.getByText('fix CR calculation edge case')).toBeInTheDocument();
    expect(screen.queryByText('initial Semestra release')).not.toBeInTheDocument();

    const githubLink = screen.getByRole('link', { name: /Ver no GitHub/i });
    expect(githubLink).toHaveAttribute('href', GITHUB_RELEASES_URL);

    await user.click(screen.getByRole('button', { name: /Entendi/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Novidades/i })).not.toBeInTheDocument();
      expect(window.localStorage.getItem(ULTIMA_VERSAO_VISTA_KEY)).toBe('1.2.0');
    });
  });

  it('não interrompe o Onboarding inicial e registra a versão atual silenciosamente', async () => {
    const user = userEvent.setup();
    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-test-novidades-onboarding' });

    render(
      <SemestraProvider repository={repository}>
        <ReleasesProvider currentVersion="1.2.0" releases={MOCK_RELEASES}>
          <AppShell>
            <div>Conteúdo principal</div>
          </AppShell>
        </ReleasesProvider>
      </SemestraProvider>,
    );

    expect(
      await screen.findByText(/Seu semestre sob controle, sem planilhas/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: /Novidades/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Pular por agora/i }));

    expect(await screen.findByText('Conteúdo principal')).toBeInTheDocument();
    await waitFor(() => {
      expect(window.localStorage.getItem(ULTIMA_VERSAO_VISTA_KEY)).toBe('1.2.0');
    });
    expect(screen.queryByRole('dialog', { name: /Novidades/i })).not.toBeInTheDocument();
  });

  it('permite abrir o histórico completo de versões pelo botão dedicado em Ajustes', async () => {
    const user = userEvent.setup();
    window.localStorage.setItem(ULTIMA_VERSAO_VISTA_KEY, '1.2.0');

    const idb = new IDBFactory();
    const repository = createSemestraRepository({ indexedDB: idb, dbName: 'ui-test-novidades-ajustes' });
    await repository.carregarDadosDemonstracao();

    render(
      <SemestraProvider repository={repository}>
        <ReleasesProvider currentVersion="1.2.0" releases={MOCK_RELEASES}>
          <AppShell>
            <AjustesView />
          </AppShell>
        </ReleasesProvider>
      </SemestraProvider>,
    );

    expect(await screen.findByText(/v1\.2\.0 PWA · Armazenamento local/i)).toBeInTheDocument();
    expect(screen.queryByRole('dialog', { name: /Novidades|Histórico de versões/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Ver novidades/i }));

    expect(await screen.findByRole('dialog', { name: /Histórico de versões/i })).toBeInTheDocument();
    expect(screen.getByText('add release notes modal')).toBeInTheDocument();
    expect(screen.getByText('fix CR calculation edge case')).toBeInTheDocument();
    expect(screen.getByText('initial Semestra release')).toBeInTheDocument();
  });
});
