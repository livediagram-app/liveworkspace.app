// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createShape, type Element } from '@livediagram/document';
import { MindGrowProvider } from './MindGrowContext';
import { QuickConnectPluses } from './QuickConnectPluses';
import type { QuickConnectDirection } from '@/lib/canvas';

// docs/specs/009-elements/mind-node.md "Ghost child and sibling": on a mind node the ghosts are the growth
// control, so there is no "+" on the sides they grow toward and the ring holds Duplicate alone.
// docs/specs/008-canvas/next-item-ghosts.md: no other diagram's "+" offers what its ghost does either.

afterEach(cleanup);

function pluses(
  el: Element,
  ghostSides?: ReadonlySet<QuickConnectDirection>,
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
        onAppendWebRow={vi.fn()}
        ghostSides={ghostSides}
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
});

describe('QuickConnectPluses on a flowchart step', () => {
  const step = { ...createShape('square', 0, 0), id: 's', flowchartId: 'f' } as Element;

  it('leaves the next step to its ghosts, and keeps Add Branch and Duplicate', async () => {
    const { grow } = pluses(step, new Set<QuickConnectDirection>(['below']), 'right');
    expect(sides().sort()).toEqual(['above', 'left', 'right']);
    fireEvent.click(await screen.findByRole('button', { name: 'Add Branch' }));
    expect(grow).toHaveBeenCalledWith('s', 'sibling');
    expect(screen.queryByRole('button', { name: 'Add Step' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Duplicate' })).toBeTruthy();
  });

  it('has its whole ring when it shows no ghost (an end)', async () => {
    const { grow } = pluses(step, undefined, 'right');
    expect(sides()).toHaveLength(4);
    fireEvent.click(await screen.findByRole('button', { name: 'Add Step' }));
    expect(grow).toHaveBeenCalledWith('s', 'child');
  });
});

describe('QuickConnectPluses on a concept graphic', () => {
  const kinds = [
    'layer-stack',
    'pyramid',
    'onion',
    'chevrons',
    'timeline-rail',
    'cycle',
    'hub',
  ] as const;

  it.each(kinds)('%s: its one "+" only while no ghost offers the same add', (kind) => {
    const el = { ...createShape(kind, 0, 0), id: 'c' } as Element;
    pluses(el);
    expect(sides()).toEqual(['below']);
    cleanup();
    pluses(el, new Set<QuickConnectDirection>(['right']));
    expect(sides()).toEqual([]);
  });
});
