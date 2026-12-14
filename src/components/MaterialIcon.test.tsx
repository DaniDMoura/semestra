import fs from 'node:fs';
import path from 'node:path';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { render } from '@testing-library/react';
import { MaterialIcon } from './MaterialIcon';

const GOOGLE_FONTS_MATERIAL_SYMBOLS_CSS = `
.material-symbols-outlined {
  font-family: 'Material Symbols Outlined';
  font-weight: normal;
  font-style: normal;
  font-size: 24px;
  line-height: 1;
  letter-spacing: normal;
  text-transform: none;
  display: inline-block;
  white-space: nowrap;
  word-wrap: normal;
  direction: ltr;
  -webkit-font-feature-settings: 'liga';
  -webkit-font-smoothing: antialiased;
}
`;

describe('MaterialIcon', () => {
  let appStyleEl: HTMLStyleElement;
  let googleFontsStyleEl: HTMLStyleElement;

  beforeAll(async () => {
    const globalsCssPath = path.resolve(process.cwd(), 'src/app/globals.css');
    const globalsCss = fs.readFileSync(globalsCssPath, 'utf8');
    const compiled = await postcss([
      tailwindcss({
        content: [
          path.resolve(process.cwd(), 'src/components/MaterialIcon.tsx'),
          {
            raw: '<span class="text-[14px] text-[16px] text-[18px] text-[20px] text-[22px]"></span>',
            extension: 'html',
          },
        ],
      }),
    ]).process(globalsCss, { from: globalsCssPath });

    appStyleEl = document.createElement('style');
    appStyleEl.textContent = compiled.css;
    document.head.appendChild(appStyleEl);

    // Simula o <link> externo do Google Fonts carregado após o CSS do Next.js no <head>.
    googleFontsStyleEl = document.createElement('style');
    googleFontsStyleEl.textContent = GOOGLE_FONTS_MATERIAL_SYMBOLS_CSS;
    document.head.appendChild(googleFontsStyleEl);
  });

  afterAll(() => {
    appStyleEl?.remove();
    googleFontsStyleEl?.remove();
  });

  it('respeita classes Tailwind de tamanho mesmo com a folha externa do Google Fonts', () => {
    const { container } = render(
      <div>
        <MaterialIcon name="database" className="text-[14px]" />
        <MaterialIcon name="settings" className="text-[18px]" />
        <MaterialIcon name="add" className="text-[18px]" />
        <MaterialIcon name="home" />
      </div>,
    );

    const icons = container.querySelectorAll('span[aria-hidden="true"]');
    expect(icons).toHaveLength(4);
    expect(window.getComputedStyle(icons[0]).fontSize).toBe('14px');
    expect(window.getComputedStyle(icons[1]).fontSize).toBe('18px');
    expect(window.getComputedStyle(icons[2]).fontSize).toBe('18px');
    expect(window.getComputedStyle(icons[3]).fontSize).toBe('24px');
  });

  it('aplica a fonte Material Symbols Outlined e o estado filled quando solicitado', () => {
    const { container } = render(<MaterialIcon name="home" filled className="text-[20px]" />);
    const icon = container.querySelector('span[aria-hidden="true"]');
    expect(icon).not.toBeNull();
    expect(icon?.textContent).toBe('home');
    expect(window.getComputedStyle(icon!).fontFamily).toContain('Material Symbols Outlined');
    expect(icon?.className).toContain('icon-filled');
  });
});
