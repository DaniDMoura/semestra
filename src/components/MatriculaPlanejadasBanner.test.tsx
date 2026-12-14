import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { ItemMatrizResolvido } from '@/domain/matriz';
import { MatriculaPlanejadasBanner } from './MatriculaPlanejadasBanner';

const ITENS_EXEMPLO: ItemMatrizResolvido[] = [
  {
    item: {
      id: 'item_bd',
      nome: 'Banco de Dados',
      cargaHoraria: 60,
      periodo: 3,
      optativa: false,
      preRequisitos: [],
      planejada: true,
      semestrePlanejado: '2027.1',
    },
    status: 'planejada',
    materiasVinculadas: [],
    preRequisitos: [],
    preRequisitosCumpridos: [],
    preRequisitosPendentes: [],
    dependentes: [],
    possuiCicloPreRequisito: false,
  },
  {
    item: {
      id: 'item_proj',
      nome: 'Projeto Integrador',
      cargaHoraria: 1200,
      periodo: 8,
      optativa: false,
      preRequisitos: [],
      planejada: true,
    },
    status: 'planejada',
    materiasVinculadas: [],
    preRequisitos: [],
    preRequisitosCumpridos: [],
    preRequisitosPendentes: [],
    dependentes: [],
    possuiCicloPreRequisito: false,
  },
];

describe('MatriculaPlanejadasBanner', () => {
  it('não renderiza nada quando não há itens planejados', () => {
    const { container } = render(
      <MatriculaPlanejadasBanner
        itensPlanejados={[]}
        matricular={true}
        onToggle={vi.fn()}
        inputId="teste-vazio"
      />,
    );

    expect(container).toBeEmptyDOMElement();
  });

  it('exibe itens planejados com horas em pt-BR, permite alternar seleção e usa apenas tokens v1.1.1', async () => {
    const user = userEvent.setup();
    const onToggle = vi.fn();

    const { container } = render(
      <MatriculaPlanejadasBanner
        itensPlanejados={ITENS_EXEMPLO}
        matricular={true}
        onToggle={onToggle}
        inputId="teste-planejadas"
      />,
    );

    const checkbox = screen.getByRole('checkbox', {
      name: /Matricular 2 matérias planejadas neste semestre/i,
    });
    expect(checkbox).toBeChecked();
    expect(screen.getByText('Banco de Dados')).toBeInTheDocument();
    expect(screen.getByText('60h · no rascunho 2027.1')).toBeInTheDocument();
    expect(screen.getByText('1.200h')).toBeInTheDocument();

    await user.click(checkbox);
    expect(onToggle).toHaveBeenCalledWith(false);

    const html = container.innerHTML;
    expect(html).not.toMatch(/nocturne-|bento-surface|midnight-accent|light-outline-variant|light-on-surface/);
    expect(html).toContain('bg-offwhite');
    expect(html).toContain('dark:bg-charcoal-elevated');
    expect(html).toContain('border-outline-light');
    expect(html).toContain('dark:border-outline-dark');
  });
});
