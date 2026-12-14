import { describe, it, expect, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { IDBFactory } from 'fake-indexeddb';
import { createSemestraRepository } from '@/storage/semestra-repository';
import { SemestraProvider } from '@/context/SemestraProvider';
import { AppShell } from './AppShell';
import { DashboardView } from './DashboardView';

vi.mock('next/navigation', () => ({
  usePathname: () => '/',
  useRouter: () => ({ push: vi.fn() }),
}));

const DATA_QUARTA = new Date(2026, 11, 2, 9, 0);

async function renderInicioNoShell(dbName: string) {
  const idb = new IDBFactory();
  const repository = createSemestraRepository({ indexedDB: idb, dbName });
  await repository.carregarDadosDemonstracao();

  return render(
    <SemestraProvider repository={repository}>
      <AppShell>
        <DashboardView dataReferencia={DATA_QUARTA} />
      </AppShell>
    </SemestraProvider>,
  );
}

describe('DashboardView — Alinhamento Stitch v1.1.1 (#43)', () => {
  it('posiciona o switcher visão geral | matérias inline no header desktop via DesktopHeaderSlot e mantém o mobile em lg:hidden', async () => {
    const user = userEvent.setup();
    await renderInicioNoShell('ui-test-inicio-43-header-slot');

    const titleHeading = await screen.findByRole('heading', { level: 1, name: /resumo/i });
    const header = titleHeading.closest('header')!;
    const desktopTablist = await within(header).findByRole('tablist', {
      name: /Visões do painel/i,
    });
    const tabVisaoGeralDesktop = within(desktopTablist).getByRole('tab', {
      name: /visão geral/i,
    });
    const tabMateriasDesktop = within(desktopTablist).getByRole('tab', {
      name: /matérias/i,
    });

    expect(tabVisaoGeralDesktop).toHaveAttribute('aria-selected', 'true');
    expect(tabMateriasDesktop).toHaveAttribute('aria-selected', 'false');

    // Mobile switcher fica fora do banner e oculto no desktop (lg:hidden)
    const allTablists = screen.getAllByRole('tablist', { name: /Visões do painel/i });
    expect(allTablists).toHaveLength(2);
    const mobileTablist = allTablists.find((el) => !header.contains(el))!;
    expect(mobileTablist.closest('.lg\\:hidden')).not.toBeNull();

    // Alternar pelo switcher do header desktop muda o painel ativo
    await user.click(tabMateriasDesktop);
    expect(tabMateriasDesktop).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByRole('tabpanel', { name: /matérias/i })).toBeInTheDocument();
  });

  it('alinha a faixa de status do semestre com "semestre 2026.2 · 88% concluído" em destaque seguido de datas e alertas', async () => {
    await renderInicioNoShell('ui-test-inicio-43-status-strip');

    const hero = await screen.findByRole('region', { name: /Progresso do Curso/i });
    const statusText = within(hero).getByText(/10\/08 a 18\/12/).parentElement!;
    // Na faixa desktop, "10/08 a 18/12" precede os alertas ativos
    expect(statusText.textContent).toMatch(/10\/08 a 18\/12\s*·\s*\d+\s*alerta/i);
    // "88% concluído" está agrupado junto de "semestre 2026.2" em destaque (font-title text-title-md)
    const progressoEl = within(hero).getByText(/concluído/i);
    expect(progressoEl).toHaveClass('font-title', 'text-title-md');
    expect(progressoEl).not.toHaveClass('lg:font-body');
  });

  it('remove o ícone circular de triângulo em onde focar agora e a pílula intermediária aulas de hoje · N matérias do Focus Card', async () => {
    await renderInicioNoShell('ui-test-inicio-43-focus-card');

    const ondeFocar = await screen.findByRole('region', { name: /Onde focar agora/i });
    const alertas = within(ondeFocar).getAllByTestId('alerta-foco-item');
    expect(alertas.length).toBeGreaterThan(0);
    for (const alerta of alertas) {
      expect(within(alerta).queryByText('warning')).not.toBeInTheDocument();
      expect(within(alerta).queryByText('priority_high')).not.toBeInTheDocument();
    }

    const aulasHoje = screen.getByRole('region', { name: /Aulas de Hoje/i });
    expect(within(aulasHoje).queryByText(/aulas de hoje\s*·/i)).not.toBeInTheDocument();
    expect(within(aulasHoje).queryByText('flare')).not.toBeInTheDocument();
    expect(within(aulasHoje).getAllByTestId('aula-hoje-item')).toHaveLength(2);
    expect(
      within(aulasHoje).getByRole('button', { name: /faltei o dia todo/i }),
    ).toBeInTheDocument();
  });

  it('remove Próximas Avaliações e container escuro matérias em curso, exibindo cards individuais bg-offwhite no mobile (lg:hidden no desktop)', async () => {
    await renderInicioNoShell('ui-test-inicio-43-lower-list');

    await screen.findByRole('region', { name: /Aulas de Hoje/i });

    expect(screen.queryByRole('region', { name: /Próximas Avaliações/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/matérias em curso/i)).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /expandir/i })).not.toBeInTheDocument();

    const materiasSection = screen.getByRole('region', { name: /Minhas Matérias/i });
    // No desktop, a visão geral encerra após o bento 7/5 (lista inferior é lg:hidden)
    expect(materiasSection.closest('.lg\\:hidden')).not.toBeNull();
    // Sem container escuro bg-charcoal envolvendo a seção
    expect(materiasSection).not.toHaveClass('dark:bg-charcoal');

    const linkEd2 = within(materiasSection).getByRole('link', { name: /Estruturas de Dados II/i });
    expect(linkEd2).toHaveClass('dark:bg-offwhite');
    const notaEd2 = within(linkEd2).getByText('5,4');
    expect(notaEd2).toHaveClass('text-metric-lg');
  });

  it('mantém proporção de cápsula vertical nas barras ativas de sua semana, linhas 2x2 equilibradas e separador de milhar pt-BR nas horas', async () => {
    await renderInicioNoShell('ui-test-inicio-43-sua-semana-metrics');

    const hero = await screen.findByRole('region', { name: /Progresso do Curso/i });
    expect(within(hero).getByText(/120h \/ 3\.200h/)).toBeInTheDocument();

    const semanaRegion = screen.getByRole('region', { name: /Sua semana/i });
    const barras = within(semanaRegion).getAllByTestId('barra-dia-semana');
    expect(barras).toHaveLength(6);

    // A barra mais alta (dia com maior carga) tem altura de cápsula vertical (>= 64px) e largura máxima controlada
    const alturas = barras.map((barra) => {
      const pill = barra.firstElementChild as HTMLElement;
      return {
        height: parseInt(pill.style.height, 10),
        className: pill.className,
      };
    });
    expect(Math.max(...alturas.map((a) => a.height))).toBeGreaterThanOrEqual(64);
    for (const item of alturas) {
      expect(item.className).toContain('max-w-');
    }

    // As duas linhas do grid 2x2 à esquerda no desktop usam flex-1 para equilíbrio de altura
    const crAtualRow = screen.getByRole('heading', { name: /cr atual/i }).closest('article')!
      .parentElement!;
    const crProjetadoRow = screen.getByRole('heading', { name: /cr projetado/i }).closest('article')!
      .parentElement!;
    expect(crAtualRow).toHaveClass('flex-1');
    expect(crProjetadoRow).toHaveClass('flex-1');
    expect(crAtualRow).not.toBe(crProjetadoRow);
  });
});
