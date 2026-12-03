'use client';

import { useEffect } from 'react';

const SEMESTRA_CACHE_PREFIX = 'semestra-offline-';

export function PwaRegistrar() {
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!('serviceWorker' in navigator)) return;

    if (process.env.NODE_ENV !== 'production') {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) =>
          Promise.all(registrations.map((registration) => registration.unregister())),
        )
        .catch(() => {
          // Ignora falhas de limpeza em ambientes sem suporte completo a SW
        });

      if ('caches' in window) {
        window.caches
          .keys()
          .then((keys) =>
            Promise.all(
              keys
                .filter((key) => key.startsWith(SEMESTRA_CACHE_PREFIX))
                .map((key) => window.caches.delete(key)),
            ),
          )
          .catch(() => {
            // Ignora falhas ao limpar Cache Storage em desenvolvimento
          });
      }
      return;
    }

    const register = () => {
      navigator.serviceWorker.register('/sw.js', { scope: '/' }).catch(() => {
        // Ignora falhas de registro em ambientes sem suporte completo a SW
      });
    };

    if (document.readyState === 'complete') {
      register();
      return;
    }

    window.addEventListener('load', register, { once: true });
    return () => window.removeEventListener('load', register);
  }, []);

  return null;
}
