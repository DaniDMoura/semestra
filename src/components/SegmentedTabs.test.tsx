import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MotionProvider } from './MotionProvider';
import { SegmentedTabs } from './SegmentedTabs';

describe('SegmentedTabs', () => {
  it('renderiza tablist acessível, indica aba ativa e dispara onChange ao selecionar outra aba', async () => {
    const user = userEvent.setup({ delay: null });
    const onChange = vi.fn();

    render(
      <MotionProvider>
        <SegmentedTabs
          ariaLabel="Visões de exemplo"
          layoutId="test-tabs-indicator"
          value="primeira"
          onChange={onChange}
          tabs={[
            {
              id: 'primeira',
              label: 'visão geral',
              buttonId: 'tab-primeira',
              controlsId: 'panel-primeira',
            },
            {
              id: 'segunda',
              label: 'matérias',
              buttonId: 'tab-segunda',
              controlsId: 'panel-segunda',
            },
          ]}
        />
      </MotionProvider>,
    );

    const tablist = screen.getByRole('tablist', { name: 'Visões de exemplo' });
    expect(tablist).toBeInTheDocument();

    const tab1 = screen.getByRole('tab', { name: 'visão geral' });
    const tab2 = screen.getByRole('tab', { name: 'matérias' });

    expect(tab1).toHaveAttribute('id', 'tab-primeira');
    expect(tab1).toHaveAttribute('aria-controls', 'panel-primeira');
    expect(tab1).toHaveAttribute('aria-selected', 'true');
    expect(tab2).toHaveAttribute('aria-selected', 'false');

    await user.click(tab2);
    expect(onChange).toHaveBeenCalledWith('segunda');
  });

  it('suporta 3 abas em grid-cols-3 e modo inline', () => {
    render(
      <MotionProvider>
        <SegmentedTabs
          ariaLabel="Três abas"
          layoutId="test-3-tabs"
          value="notas"
          onChange={vi.fn()}
          tabs={[
            { id: 'notas', label: 'notas' },
            { id: 'faltas', label: 'faltas' },
            { id: 'tarefas', label: 'tarefas & info' },
          ]}
        />
      </MotionProvider>,
    );

    const tablist = screen.getByRole('tablist', { name: 'Três abas' });
    expect(tablist.className).toContain('grid-cols-3');
    expect(screen.getAllByRole('tab')).toHaveLength(3);
  });
});
