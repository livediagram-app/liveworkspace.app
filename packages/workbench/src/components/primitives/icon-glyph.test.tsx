// @vitest-environment jsdom
// A glyph acting as a shape (livediagram/docs/specs/004-interface-design/iconography.md "Acts as a shape") draws its
// ink box over the whole element box, its closed outlines filled, as the export does (svgIconShape).
import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { iconShapeViewBox } from '@liveworkspace/icons';

import { ensureIconCatalogs } from '../../lib/icon-registry';
import { getIcon } from '../../lib/icons';
import { IconGlyph } from './icon-glyph';

beforeAll(async () => {
  await ensureIconCatalogs();
});

afterEach(cleanup);

describe('IconGlyph', () => {
  it('draws a glyph in its 0..24 grid, unfilled, as an icon', () => {
    const { container } = render(<IconGlyph iconId="folder" stroke="#123" hasLabel />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
    expect(svg.getAttribute('fill')).toBe('none');
    expect(svg.parentElement!.className).not.toContain('inset-0');
  });

  it('draws a glyph acting as a shape edge to edge over the box, filled, keeping its aspect when locked', () => {
    const { container } = render(
      <IconGlyph
        iconId="folder"
        stroke="#123"
        hasLabel
        shape={{ fill: '#abc', keepAspect: true }}
      />,
    );
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('viewBox')).toBe(iconShapeViewBox(getIcon('folder').prims));
    expect(svg.getAttribute('viewBox')).not.toBe('0 0 24 24');
    expect(svg.getAttribute('fill')).toBe('#abc');
    expect(svg.getAttribute('stroke')).toBe('#123');
    expect(svg.getAttribute('preserveAspectRatio')).toBe('xMidYMid meet');
    expect(svg.parentElement!.className).toContain('inset-0');
  });

  it('stretches when unlocked and leaves open lines unfilled', () => {
    const { container } = render(
      <IconGlyph iconId="minus" stroke="#123" shape={{ fill: '#abc', keepAspect: false }} />,
    );
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('preserveAspectRatio')).toBe('none');
    expect(container.querySelector('g[fill="none"]')).not.toBeNull();
  });
});
