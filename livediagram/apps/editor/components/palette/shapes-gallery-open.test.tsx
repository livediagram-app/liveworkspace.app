// @vitest-environment jsdom
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { setShapesSide } from '@liveworkspace/workbench/components/palette/shapes-sides';
import { BrowseLayoutContext } from './PaletteCategoryBrowser';
import { paletteCategoriesFor } from './palette-layouts';
import type { PaletteTileDef } from './palette-tile-defs';
import { ShapesCategoryTab } from './ShapesCategoryTab';

// The Shapes gallery stays fast to open with every notation's group (docs/specs/010-palette/
// palette-top-level-categories.md "The Shapes gallery's groups", Work Tracker 1965): Diagram's gallery, its nine
// groups and their sizers drawn, on a CPU-time budget, and its rail naming every group in full.

beforeAll(() => {
  globalThis.ResizeObserver ??= class implements ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
});
afterEach(() => {
  cleanup();
  setShapesSide('basic');
  localStorage.clear();
});

const DIAGRAM_SHAPES: readonly PaletteTileDef[] = paletteCategoriesFor('diagram').find(
  (c) => c.id === 'shapes',
)!.tiles!;

// The editor's tiles as buttons named by their label, each its real glyph, in the category bar's rail browse.
const show = () =>
  render(
    <BrowseLayoutContext.Provider value="rail">
      <ShapesCategoryTab
        tiles={DIAGRAM_SHAPES}
        renderTiles={(shown) => (
          <ul data-grid="">
            {shown.map((t) => (
              <li key={t.id}>
                <button type="button" aria-label={t.label}>
                  {t.icon}
                </button>
              </li>
            ))}
          </ul>
        )}
      />
    </BrowseLayoutContext.Provider>,
  );

describe('Diagram’s Shapes gallery', () => {
  it('opens within its CPU budget with every group drawn', () => {
    show();
    cleanup();
    const spent = cpuMsOf(() => {
      show();
      cleanup();
    });
    expect(spent).toBeLessThan(cpuBudgetMs(250));
  });

  it('names every group in full on the rail, each with a count, and opens each on its own shapes', () => {
    show();
    const rail = screen.getByRole('navigation', { name: 'shapes groups' });
    const labels = [...rail.querySelectorAll('[data-rail-label]')].map((l) => l.textContent);
    expect(labels).toEqual([
      'Basic',
      'Flowchart',
      'BPMN',
      'UML',
      'Entity Relationship',
      'Network',
      'Architecture',
      'Wireframe',
      'Other',
    ]);
    // No label is clipped: the rail's names wrap rather than truncate.
    for (const l of rail.querySelectorAll('[data-rail-label]'))
      expect(l.className).not.toMatch(/truncate|ellipsis/);
    fireEvent.click(screen.getByRole('button', { name: /^UML/ }));
    expect(screen.getAllByRole('button', { name: 'Add Class' }).length).toBeGreaterThan(0);
    fireEvent.click(screen.getByRole('button', { name: /^Entity Relationship/ }));
    expect(screen.getAllByRole('button', { name: 'Add Entity' }).length).toBeGreaterThan(0);
  });
});
