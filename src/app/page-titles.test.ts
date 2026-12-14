import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, it, expect } from 'vitest';
import type { Metadata } from 'next';
import { resolveDocumentTitle } from '@/lib/page-title';
import { metadata as rootMetadata } from './layout';
import * as inicioPage from './page';
import * as gradePage from './grade/page';
import * as cursoPage from './curso/page';
import * as importarMatrizPage from './curso/importar/page';
import * as historicoPage from './historico/page';
import * as ajustesPage from './ajustes/page';
import * as novaMateriaPage from './materias/nova/page';
import * as detalheMateriaPage from './materias/[id]/page';
import * as editarMateriaPage from './materias/[id]/editar/page';
import * as fecharSemestrePage from './semestres/fechar/page';

function getMetadata(mod: Record<string, unknown>): Metadata | undefined {
  return mod.metadata as Metadata | undefined;
}

function collectPageFiles(dir: string): string[] {
  const results: string[] = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectPageFiles(full));
    } else if (entry.isFile() && entry.name === 'page.tsx') {
      results.push(full);
    }
  }
  return results.sort();
}

function pageFileToSampleRoute(appDir: string, filePath: string): string {
  const relDir = path.relative(appDir, path.dirname(filePath));
  if (!relDir) {
    return '/';
  }
  const normalized = relDir
    .split(path.sep)
    .map((segment) => (segment.startsWith('[') && segment.endsWith(']') ? 'sample-id' : segment))
    .join('/');
  return `/${normalized}`;
}

describe('Metadados de título das rotas Next.js', () => {
  it('configura título padrão "Semestra" e template "Semestra - %s" no layout raiz', () => {
    expect(rootMetadata.title).toEqual({
      default: 'Semestra',
      template: 'Semestra - %s',
    });
  });

  it('mantém a página inicial usando apenas "Semestra"', () => {
    const meta = getMetadata(inicioPage);
    expect(meta?.title).toBeUndefined();
  });

  it('define metadados de título para todas as abas e rotas secundárias', () => {
    expect(getMetadata(gradePage)?.title).toBe('Grade & Agenda');
    expect(getMetadata(cursoPage)?.title).toBe('Curso');
    expect(getMetadata(importarMatrizPage)?.title).toBe('Importar Matriz');
    expect(getMetadata(historicoPage)?.title).toBe('Histórico');
    expect(getMetadata(ajustesPage)?.title).toBe('Ajustes');
    expect(getMetadata(novaMateriaPage)?.title).toBe('Nova Matéria');
    expect(getMetadata(detalheMateriaPage)?.title).toBe('Matéria');
    expect(getMetadata(editarMateriaPage)?.title).toBe('Editar Matéria');
    expect(getMetadata(fecharSemestrePage)?.title).toBe('Fechar Semestre');
  });

  it('garante que toda página não-raiz em src/app/**/page.tsx exporta metadata.title e resolve subtítulo no cliente', async () => {
    const appDir = path.resolve(process.cwd(), 'src/app');
    const pageFiles = collectPageFiles(appDir);

    expect(pageFiles.length).toBeGreaterThan(1);

    for (const filePath of pageFiles) {
      const sampleRoute = pageFileToSampleRoute(appDir, filePath);
      if (sampleRoute === '/') {
        continue;
      }

      const mod = (await import(pathToFileURL(filePath).href)) as Record<string, unknown>;
      const title = getMetadata(mod)?.title;
      expect(
        typeof title === 'string' && title.trim().length > 0,
        `${path.relative(process.cwd(), filePath)} deve exportar metadata.title não vazio`,
      ).toBe(true);

      const resolved = resolveDocumentTitle(sampleRoute, { onboardingConcluido: true });
      expect(
        resolved,
        `resolveDocumentTitle("${sampleRoute}") deve corresponder ao metadata.title`,
      ).toBe(`Semestra - ${String(title)}`);
    }
  });
});
