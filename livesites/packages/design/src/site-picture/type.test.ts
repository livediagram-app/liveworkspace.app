import { describe, expect, it } from 'vitest';
import { readFont } from './font-file';
import { flatOpacity, outlined, outlinedPicture } from './paint-svg';
import { inter, interFile } from './testing';
import { createTypesetter, drawnFont, matchWeight } from './type';

// Words measured and outlined (docs/specs/030-site/site-picture.md "Type").
const body = { family: 'Inter', weight: 400, size: 100, spacing: 0, italic: false };
const setter = () => {
  const s = createTypesetter();
  s.load([inter()]);
  return s;
};

describe('a face', () => {
  it('is read from its file: its name, weight, letters, widths and pairs', () => {
    const face = inter();
    expect(face).toMatchObject({ family: 'Inter', weight: 400 });
    const [T, o] = ['T', 'o'].map((c) => face.glyph(c.charCodeAt(0))) as [number, number];
    expect(face.advance(T)).toBeGreaterThan(0);
    // "To" sits closer than its two widths.
    expect(face.kern(T, o)).toBeLessThan(0);
    expect(face.contours(o)).toHaveLength(2);
    // An accented letter is made of its letter and its accent.
    expect(face.contours(face.glyph('é'.charCodeAt(0))).length).toBeGreaterThan(
      face.contours(face.glyph('e'.charCodeAt(0))).length,
    );
  });

  it('is none for a file cut short, or no font at all', () => {
    const file = interFile();
    expect(readFont(file.slice(0, file.length / 2))).toBeNull();
    expect(readFont(new Uint8Array(40))).toBeNull();
  });
});

it('measures with kerning and spacing, and outlines words but not the space between them', () => {
  const s = setter();
  const apart = s.width('T', body) + s.width('o', body);
  expect(s.width('To', body)).toBeLessThan(apart);
  expect(s.width('To', { ...body, spacing: 5 }) - s.width('To', body)).toBeCloseTo(10);
  expect(s.path('To', 10, 90, body)).toMatch(/^M10 90m/);
  expect(s.path('  ', 0, 0, body)).toBe('');
});

it('says which characters no face holds, and keeps words when there is no face', () => {
  const s = setter();
  s.path('a漢', 0, 0, body);
  expect([...s.missing]).toEqual(['漢']);
  const bare = createTypesetter();
  bare.load([]);
  expect(bare.path('Hello', 0, 0, body)).toBeNull();
  expect(bare.width('Hello', body)).toBeGreaterThan(100);
});

it('picks the weight and the stand-in a browser would', () => {
  expect(matchWeight([400, 700], 500)).toBe(400);
  expect(matchWeight([400, 700], 600)).toBe(700);
  expect(matchWeight([500, 700], 400)).toBe(500);
  expect(drawnFont("'Fraunces', ui-serif, serif").id).toBe('fraunces');
  expect(drawnFont('Georgia,"Times New Roman",serif').id).toBe('source-serif-4');
  expect(drawnFont('ui-monospace,monospace').id).toBe('ibm-plex-mono');
  expect(drawnFont('system-ui, sans-serif').id).toBe('inter');
});

describe('an inline drawing', () => {
  it('has its words outlined, each line of them where it was', () => {
    const svg =
      '<text x="50" y="20" text-anchor="middle" font-size="10" fill="#123456"><tspan x="50">One</tspan><tspan x="50" dy="12">Two</tspan></text>';
    const out = outlined(svg, 'Inter', setter());
    expect(out).toMatch(/^<path fill="#123456" d="M/);
    expect(out).not.toContain('<text');
    // A size it does not say is the reader's to draw.
    expect(outlined('<text x="1">a</text>', 'Inter', setter())).toContain('<text');
  });

  it('stays a picture when it is one, its words outlined inside it', () => {
    const href = `data:image/svg+xml;base64,${btoa('<svg viewBox="0 0 9 9"><text x="1" y="5" font-size="4">Hi</text></svg>')}`;
    const out = decodeURIComponent(outlinedPicture(href, setter()));
    expect(out).toMatch(/^data:image\/svg\+xml,<svg viewBox="0 0 9 9"><path/);
    expect(outlinedPicture('data:image/png;base64,AA', setter())).toBe('data:image/png;base64,AA');
  });

  it('writes a shape’s opacity as its paint’s, so it needs no layer', () => {
    expect(flatOpacity('<circle r="4" fill="#fff" opacity="0.5" fill-opacity="0.5"/>')).toBe(
      '<circle r="4" fill="#fff" fill-opacity="0.25" stroke-opacity="0.5"/>',
    );
    expect(flatOpacity('<path d="M0 0" opacity="1"/>')).not.toContain(' opacity');
    expect(flatOpacity('<g opacity="0.5"><path d="M0 0"/></g>')).toContain('<g opacity="0.5">');
  });
});
