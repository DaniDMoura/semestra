import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import manifest from './manifest';
import { PwaRegistrar } from '@/components/PwaRegistrar';

describe('PWA — Web App Manifest e Registro de Service Worker', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('expõe manifest PWA instalável em modo standalone com cor Navy #071732 e ícones', () => {
    const config = manifest();

    expect(config.name).toMatch(/Semestra/i);
    expect(config.short_name).toBe('Semestra');
    expect(config.display).toBe('standalone');
    expect(config.theme_color).toBe('#071732');
    expect(config.start_url).toBe('/');
    expect(Array.isArray(config.icons)).toBe(true);
    expect(config.icons?.some((i) => i.sizes === '192x192')).toBe(true);
    expect(config.icons?.some((i) => i.sizes === '512x512')).toBe(true);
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
