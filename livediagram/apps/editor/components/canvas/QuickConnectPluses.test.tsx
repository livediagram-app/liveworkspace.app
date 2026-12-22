// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape, type Element } from '@livediagram/document';
import { MindGrowProvider } from './MindGrowContext';
import { QuickConnectPluses } from './QuickConnectPluses';
import type { QuickConnectDirection } from '@/lib/canvas';

// docs/specs/009-elements/mind-node.md "Ghost child and sibling": on a mind node the ghosts are the growth
// control, so there is no "+" on the sides they grow toward and the ring holds Duplicate alone. A flowchart
// step's ring is unchanged.

afterEach(cleanup);

function pluses(
  el: Element,
  mindGhostSides?: ReadonlySet<QuickConnectDirection>,
  open: QuickConnectDirection | null = null,
) {
  const grow = vi.fn();
  render(
    <MindGrowProvider value={{ grow, abandon: () => false }}>
      <QuickConnectPluses
        selectedElement={el}
        bounds={{ x: 0, y: 0, width: 250, height: 80 }}
        zoom={1}
        quickRingOpen={open}
        setQuickRingOpen={vi.fn()}
        openOnHover={false}
        onSpawnConnect={vi.fn()}
        onStartArrow={vi.fn()}
        onStartPencil={vi.fn()}
        onAddTableRow={vi.fn()}
        onAddTableColumn={vi.fn()}
        mindGhostSides={mindGhostSides}
      />
    </MindGrowProvider>,
  );
  return { grow };
}

const sides = () =>
  [...document.querySelectorAll<HTMLElement>('[data-quick-plus]')].map((b) => b.dataset.quickPlus);

describe('QuickConnectPluses on a mind node', () => {
  const mind = { ...createShape('mind-node', 0, 0), id: 'm' } as Element;

  it('leaves out the "+" on each side a ghost grows toward', () => {
    pluses(mind, new Set<QuickConnectDirection>(['right', 'below']));
    expect(sides().sort()).toEqual(['above', 'left']);
  });

  it('offers Duplicate alone on the rest, never Add Child or Add Sibling', async () => {
    pluses(mind, new Set<QuickConnectDirection>(['right']), 'left');
    expect(await screen.findByRole('button', { name: 'Duplicate' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Add Child' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add Sibling' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Arrow' })).toBeNull();
  });

  it('keeps all four sides when no ghost shows', () => {
    pluses(mind);
    expect(sides()).toHaveLength(4);
  });

  it("leaves a flowchart step's ring as it was", async () => {
    const step = { ...createShape('square', 0, 0), id: 's', flowchartId: 'f' } as Element;
    const { grow } = pluses(step, new Set<QuickConnectDirection>(['right']), 'right');
    expect(sides()).toHaveLength(4);
    fireEvent.click(await screen.findByRole('button', { name: 'Add Step' }));
    expect(grow).toHaveBeenCalledWith('s', 'child');
  });
});
