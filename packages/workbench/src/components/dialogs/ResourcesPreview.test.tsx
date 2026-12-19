// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import type { ElementPicture } from '../../lib/element-picture';
import type { ResourceOption } from '../palette/element-resources';
import { ResourcesPreview } from './ResourcesPreview';

// Each product's docs/specs/008-canvas/element-menu-quick-bar.md "Resources": the picture over the list is the element
// itself, as its canvas draws it, with a stand-in card until there is one.
afterEach(cleanup);

const OPTIONS = [
  { key: 'link', on: true, icon: <svg data-icon="link" /> },
  { key: 'note', on: false, icon: <svg data-icon="note" /> },
] as unknown as ResourceOption[];

const PICTURE: ElementPicture = {
  markup: '<ellipse cx="50" cy="30" rx="50" ry="30" fill="#ef4444"/><script>alert(1)</script>',
  viewBox: '-8 -8 116 76',
  width: 145,
  height: 84,
  paper: '#0f172a',
};

const stage = () => document.querySelector<HTMLElement>('[data-resources-preview]')!;

describe('ResourcesPreview', () => {
  it('draws the element the editor handed in, on its canvas colour, sanitised', () => {
    render(<ResourcesPreview elementName="Ellipse" options={OPTIONS} picture={PICTURE} />);
    expect(stage().getAttribute('data-resources-preview')).toBe('element');
    expect(stage().style.backgroundColor).toBe('rgb(15, 23, 42)');
    const svg = document.querySelector('[data-preview-picture]')!;
    expect(svg.getAttribute('viewBox')).toBe('-8 -8 116 76');
    expect(svg.getAttribute('width')).toBe('145');
    expect(svg.getAttribute('height')).toBe('84');
    expect(svg.querySelector('ellipse')?.getAttribute('fill')).toBe('#ef4444');
    expect(svg.querySelector('script')).toBeNull();
    // Not the stand-in: no name card.
    expect(stage().textContent).not.toContain('Ellipse');
  });

  it("rings the picture's badges in the colour behind them", () => {
    render(<ResourcesPreview elementName="Ellipse" options={OPTIONS} picture={PICTURE} />);
    const badges = [...document.querySelectorAll<HTMLElement>('[data-preview-badge]')];
    expect(badges.map((b) => b.getAttribute('data-preview-badge'))).toEqual(['link']);
    expect(badges[0]!.style.boxShadow).toContain('rgb(15, 23, 42)');
    expect(stage().textContent).toContain('1 attached');
  });

  it('holds the place with a stand-in card named for the element until there is a picture', () => {
    render(<ResourcesPreview elementName="Square" options={[]} picture={null} />);
    expect(stage().getAttribute('data-resources-preview')).toBe('stand-in');
    expect(stage().style.backgroundColor).toBe('');
    expect(document.querySelector('[data-preview-picture]')).toBeNull();
    expect(stage().textContent).toContain('Square');
    expect(stage().textContent).toContain('Nothing attached yet');
  });
});
