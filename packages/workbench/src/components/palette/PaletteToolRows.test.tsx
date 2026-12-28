// @vitest-environment jsdom
// A tool row's role: an option only of a list a search box walks, else a plain button that is pressed while armed.
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { createPaletteToolRows } from './PaletteToolRows';

const tiles = [
  { id: 'pen', label: 'Pen', icon: null, action: 'pen' },
  { id: 'text', label: 'Text', icon: null, action: 'text' },
];
const { PaletteToolRows } = createPaletteToolRows<
  (typeof tiles)[number],
  { hasImage: boolean },
  string
>({
  tileActive: (def, pending) => def.id === pending,
  tileHandler: () => () => {},
  visibleTiles: (defs) => defs,
  tileDragStart: () => undefined,
  setPaletteDragPreview: () => {},
});

describe('the palette tool rows', () => {
  it('are buttons, the armed one pressed', () => {
    render(<PaletteToolRows tiles={tiles} actions={{ hasImage: false }} pendingDraw="pen" />);
    expect(screen.queryAllByRole('option')).toHaveLength(0);
    expect(screen.getByRole('button', { name: 'Pen', pressed: true })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Text', pressed: false })).toBeTruthy();
  });

  it('are the options of a list a search box walks', () => {
    Element.prototype.scrollIntoView = () => {};
    render(
      <PaletteToolRows
        tiles={tiles}
        actions={{ hasImage: false }}
        pendingDraw={null}
        activeIndex={1}
        optionIdPrefix="found"
      />,
    );
    const option = screen.getByRole('option', { name: 'Text', selected: true });
    expect(option.id).toBe('found-1');
    expect(option.hasAttribute('aria-pressed')).toBe(false);
    expect(screen.getByRole('listbox').contains(option)).toBe(true);
  });
});
