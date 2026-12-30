import { describe, expect, it } from 'vitest';
import { renderElementsToSvg } from '@livediagram/document';
import { resolveIconExportArt, resolveStickerArt } from '@liveworkspace/icons/resolve';
import { arrow, box, image, tab } from '../testing/review-fixtures';
import { MARK_STYLES, reviewSvg } from './review-picture';

// A tab drawn for a review (docs/specs/027-repositories/blueprints/link-review.md "Marks", RL47).

const flow = tab('flow', 'Flow', [box('a', 'Cart', 0), box('b', 'Pay', 200), arrow('x', 'a', 'b')]);
const plain = (t = flow) =>
  renderElementsToSvg(t, { resolveIconArt: resolveIconExportArt, resolveStickerArt });

// A drawing without its root tag and end: what a review's picture holds unchanged above the key.
const inside = (svg: string) => svg.slice(svg.indexOf('>') + 1, svg.lastIndexOf('</svg>'));
const sizeOf = (svg: string) => /width="(\S+)" height="(\S+)"/.exec(svg)!.slice(1).map(Number);

describe('reviewSvg', () => {
  it('is the shared renderer’s picture, the key below it, when nothing is marked', () => {
    const svg = reviewSvg(flow, []);
    expect(svg).toContain(`${inside(plain())}<g data-review-key="">`);
    expect(svg).not.toContain('data-review-marks');
    for (const word of ['Added', 'Changed', 'Removed']) expect(svg).toContain(`>${word}</text>`);
    for (const { stroke } of Object.values(MARK_STYLES))
      expect(svg).toContain(`stroke="${stroke}"`);
    const [was, now] = [sizeOf(plain()), sizeOf(svg)];
    expect(now[0]).toBe(was[0]);
    expect(now[1]).toBeCloseTo(was[1]! + 8 * 2.4, 1);
  });

  it('widens a picture narrower than its key, and grows the key with a wide one', () => {
    const narrow = tab('n', 'N', [box('a', 'A', 0, { width: 40 })]);
    expect(sizeOf(reviewSvg(narrow, []))[0]).toBeCloseTo(8 * 24.9, 1);
    const wide = tab('w', 'W', [box('a', 'A', 0), box('b', 'B', 5000)]);
    expect(reviewSvg(wide, [])).toContain(
      `font-size="${Math.round((sizeOf(plain(wide))[0]! / 60) * 100) / 100}"`,
    );
  });

  it('draws an image it is given, and each other as a placeholder with a picture sign and no text', () => {
    const pictures = tab('p', 'P', [
      image('i1', 'saved', { alt: 'saved.png' }),
      image('i2', 'gone', { alt: 'a long file name.png', x: 100 }),
      image('i3', null, { x: 200, height: 20 }),
    ]);
    const svg = reviewSvg(pictures, [], new Map([['saved', 'data:image/png;base64,AAAA']]));
    expect(svg).toContain('data:image/png;base64,AAAA');
    expect(svg).not.toContain('file name.png</');
    const placeholders = [...svg.matchAll(/data:image\/svg\+xml;base64,([^"]+)"/g)].map((m) =>
      atob(m[1]!),
    );
    expect(placeholders).toHaveLength(2);
    expect(placeholders[0]).toContain('width="80" height="60"');
    expect(placeholders[1]).toContain('width="80" height="20"');
  });

  it('outlines each marked element over everything, 6 px out, in its kind’s colour and line', () => {
    const svg = reviewSvg(flow, [
      { id: 'a', kind: 'added' },
      { id: 'b', kind: 'changed' },
      { id: 'x', kind: 'removed' },
    ]);
    expect(svg).toContain(`${inside(plain())}<g data-review-marks="">`);
    expect(svg.endsWith('</g>\n</svg>')).toBe(true);
    expect(svg).toContain(
      `<rect x="-6" y="-6" width="172" height="72" rx="6" fill="none" stroke="${MARK_STYLES.added.stroke}" stroke-width="3"/>`,
    );
    expect(svg).toContain(
      `<rect x="194" y="-6" width="172" height="72" rx="6" fill="none" stroke="#9a6700" stroke-width="3" stroke-dasharray="8 5" stroke-linecap="round"/>`,
    );
    expect(svg).toContain('stroke="#cf222e" stroke-width="3" stroke-dasharray="2 5"');
  });

  it('leaves out a mark on an element no layer shows, or one the tab lacks', () => {
    const layered = tab(
      'flow',
      'Flow',
      [box('a', 'Cart', 0, { layerId: 'l1' }), box('b', 'Pay', 200)],
      {
        layers: [{ id: 'l1', name: 'Hidden', visible: false }],
      },
    );
    expect(
      reviewSvg(layered, [
        { id: 'a', kind: 'added' },
        { id: 'zz', kind: 'changed' },
      ]),
    ).toBe(reviewSvg(layered, []));
  });
});
