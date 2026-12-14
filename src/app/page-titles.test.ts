import { describe, it, expect } from 'vitest';
import type { Metadata } from 'next';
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
});
