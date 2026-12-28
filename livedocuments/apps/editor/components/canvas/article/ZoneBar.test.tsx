// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ZoneBar, ZoneResizeGrips } from './ZoneBar';

// docs/specs/007-editor/article-pages.md "Zones": the bar under a zone, and a drawing's grips, by keyboard and finger.
afterEach(cleanup);

const rect = { x: 40, y: 60, width: 320, height: 200 };

const showBar = () =>
  render(
    <ZoneBar
      fit="inline"
      align="center"
      drawing
      rect={rect}
      zoom={0.5}
      onFit={vi.fn()}
      onAlign={vi.fn()}
      onRemove={vi.fn()}
      onMoveStart={vi.fn()}
      onMoveStep={vi.fn()}
    />,
  );
const showGrips = () => {
  const onResize = vi.fn();
  render(<ZoneResizeGrips zoneId="z" rect={rect} zoom={1} onResize={onResize} />);
  return onResize;
};

describe('the zone bar', () => {
  it('gives every control a focus ring, and a finger 44px without covering its neighbour', () => {
    showBar();
    const controls = screen.getAllByRole('button');
    // The grip, four fits, three alignments and Delete Drawing.
    expect(controls).toHaveLength(9);
    for (const c of controls) {
      expect(c.className).toContain('focus-visible:outline-2');
      // The pad stands behind the controls: positioned, in the stacking context the bar's transform makes.
      expect(c.className).toMatch(/\brelative\b/);
      expect(c.className).toContain('touch-target-packed');
    }
    expect(screen.getByRole('toolbar').style.transform).not.toBe('');
  });
});

describe('a drawing zone’s grips', () => {
  it('are focus stops with a ring, a finger’s reach and a value read out', () => {
    showGrips();
    const grips = screen.getAllByRole('separator');
    expect(grips.map((g) => g.getAttribute('aria-label'))).toEqual([
      'Drawing height',
      'Drawing width',
      'Drawing size',
    ]);
    for (const g of grips) {
      expect(g.tabIndex).toBe(0);
      expect(g.className).toContain('focus-visible:outline-2');
      expect(g.className).toMatch(/\btouch-target\b/);
      expect(g.getAttribute('aria-valuenow')).toMatch(/^\d+$/);
    }
    // The corner sizes both ways, so both are read.
    expect(grips[2]!.getAttribute('aria-valuetext')).toBe('320 by 200');
  });

  it('size the drawing by the arrow keys, the corner both ways', () => {
    const onResize = showGrips();
    const corner = screen.getByRole('separator', { name: 'Drawing size' });
    fireEvent.keyDown(corner, { key: 'ArrowRight' });
    fireEvent.keyDown(corner, { key: 'ArrowUp', shiftKey: true });
    fireEvent.keyDown(screen.getByRole('separator', { name: 'Drawing height' }), {
      key: 'ArrowRight',
    });
    expect(onResize.mock.calls).toEqual([[{ width: 328 }], [{ height: 120 }]]);
  });
});
