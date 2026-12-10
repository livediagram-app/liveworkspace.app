// @vitest-environment jsdom

// The stat row's change line (docs/specs/009-elements/stat-row.md): the change edits in place and takes its trend's
// colour.

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  applyShapeVariant,
  createShape,
  type ShapeElement,
  type WebRows,
} from '@liveknowledge/document';
import { StatRowFace } from './StatRowFace';

afterEach(cleanup);

const big = applyShapeVariant(createShape('stat-row', 0, 0), 'big-number');

function face(element: ShapeElement, opts: { editable?: boolean } = {}) {
  const onSetRows = vi.fn<(rows: WebRows) => void>();
  const view = render(
    <StatRowFace
      element={element}
      labelNode={null}
      accent="#4f46e5"
      fill="#ffffff"
      textColor="#334155"
      fontFamily={undefined}
      editable={opts.editable ?? true}
      onSetRows={onSetRows}
      onSetHeading={vi.fn()}
    />,
  );
  return { onSetRows, view };
}

describe('the change line', () => {
  it('shows the change, coloured by its trend, and edits it in place', () => {
    const { onSetRows, view } = face(big);
    expect(view.container.querySelector('[data-stat-trend="up"]')).not.toBeNull();
    const line = screen.getByRole('textbox', { name: 'Stat 1 change' });
    expect(line.textContent).toBe('▲ 24% on last year');
    fireEvent.focus(line);
    line.textContent = '▼ 3%';
    fireEvent.keyDown(line, { key: 'Enter' });
    fireEvent.blur(line);
    expect(onSetRows).toHaveBeenCalledWith({
      stats: [{ value: '86k', caption: 'Active teams', change: '▼ 3%' }],
    });
  });

  it('a row with no change draws no change line', () => {
    face(createShape('stat-row', 0, 0));
    expect(screen.queryByRole('textbox', { name: /change/ })).toBeNull();
  });
});
