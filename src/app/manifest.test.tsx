import { describe, it, expect, vi } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import manifest from './manifest';
import { PwaRegistrar } from '@/components/PwaRegistrar';

describe('PWA — Web App Manifest e Registro de Service Worker', () => {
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

  it('registra o Service Worker /sw.js quando suportado pelo navegador', async () => {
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
});
