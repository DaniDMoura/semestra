import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import manifest from './manifest';
import { metadata } from './layout';
import { PwaRegistrar } from '@/components/PwaRegistrar';

function readPngDimensions(filePath: string): { width: number; height: number } {
  const buf = readFileSync(filePath);
  // PNG signature: 89 50 4E 47 0D 0A 1A 0A
  expect(buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(
    true,
  );
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

describe('PWA — Web App Manifest e Registro de Service Worker', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('expõe manifest PWA instalável em modo standalone com paleta Forest Green e ícones PNG válidos', () => {
    const config = manifest();

    expect(config.name).toMatch(/Semestra/i);
    expect(config.short_name).toBe('Semestra');
    expect(config.display).toBe('standalone');
    expect(config.theme_color).toBe('#0A291E');
    expect(config.background_color).toBe('#090D0B');
    expect(config.start_url).toBe('/');
    expect(Array.isArray(config.icons)).toBe(true);

    const icons = config.icons ?? [];
    expect(icons.some((i) => i.sizes === '192x192' && i.type === 'image/png')).toBe(true);
    expect(
      icons.some((i) => i.sizes === '512x512' && i.type === 'image/png' && i.purpose === 'any'),
    ).toBe(true);
    expect(
      icons.some(
        (i) => i.sizes === '512x512' && i.type === 'image/png' && i.purpose === 'maskable',
      ),
    ).toBe(true);
    expect(icons.some((i) => i.src.endsWith('.svg') || i.type === 'image/svg+xml')).toBe(false);

    const publicDir = join(process.cwd(), 'public');
    for (const icon of icons) {
      const filePath = join(publicDir, icon.src.replace(/^\//, ''));
      expect(existsSync(filePath), `Ícone ausente em public/: ${icon.src}`).toBe(true);
      const [expectedWidth, expectedHeight] = String(icon.sizes).split('x').map(Number);
      expect(readPngDimensions(filePath)).toEqual({
        width: expectedWidth,
        height: expectedHeight,
      });
    }

    expect(existsSync(join(publicDir, 'icons', 'icon.svg'))).toBe(false);
    expect(existsSync(join(publicDir, 'favicon.ico'))).toBe(true);
    expect(readPngDimensions(join(publicDir, 'icons', 'apple-touch-icon.png'))).toEqual({
      width: 180,
      height: 180,
    });
  });

  it('expõe metadados de ícones no layout sem o ícone SVG legado', () => {
    const icons = metadata.icons as {
      icon?: Array<{ url: string; type?: string }>;
      apple?: Array<{ url: string; sizes?: string }>;
    };

    expect(icons?.icon?.some((i) => i.url.includes('icon.svg'))).toBe(false);
    expect(icons?.icon?.some((i) => i.url === '/favicon.ico')).toBe(true);
    expect(icons?.icon?.some((i) => i.url === '/icons/icon-192.png')).toBe(true);
    expect(icons?.apple?.some((i) => i.url === '/icons/apple-touch-icon.png')).toBe(true);
  });

  it('registra o Service Worker /sw.js em produção quando suportado pelo navegador', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const register = vi.fn().mockResolvedValue({});
    Object.defineProperty(window.navigator, 'serviceWorker', {
      configurable: true,
      value: { register },
    });

    render(<PwaRegistrar />);

    await waitFor(() => {
      expect(register).toHaveBeenCalledWith('/sw.js', { scope: '/' });
    });
  });

  it('não registra o Service Worker em desenvolvimento e limpa SW e caches antigos do Semestra', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    const register = vi.fn().mockResolvedValue({});
    const unregister = vi.fn().mockResolvedValue(true);
    const getRegistrations = vi.fn().mockResolvedValue([{ unregister }]);
    Object.defineProperty(window.navigator, 'serviceWorker', {
      configurable: true,
      value: { register, getRegistrations },
    });

    const deleteCache = vi.fn().mockResolvedValue(true);
    const keys = vi.fn().mockResolvedValue(['semestra-offline-v1', 'other-app-cache']);
    Object.defineProperty(window, 'caches', {
      configurable: true,
      value: { keys, delete: deleteCache },
    });

    render(<PwaRegistrar />);

    await waitFor(() => {
      expect(getRegistrations).toHaveBeenCalled();
      expect(unregister).toHaveBeenCalled();
      expect(deleteCache).toHaveBeenCalledWith('semestra-offline-v1');
    });

    expect(register).not.toHaveBeenCalled();
    expect(deleteCache).not.toHaveBeenCalledWith('other-app-cache');
  });
});
