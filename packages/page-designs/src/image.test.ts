import { describe, expect, it } from 'vitest';
import { PAGE_DESIGNS } from './catalogue';
import type { DesignPalette, LayerMotion } from './draw-kit';
import { designMoves, motionMarkup, pageDesignDocument, svgDataUrl } from './image';
import { paintPageDesign } from './render';

const palette: DesignPalette = {
  a: '#2563eb',
  b: '#1c4ab0',
  c: '#143681',
  ink: '#0f172a',
  base: '#ffffff',
  dark: false,
};
const size = { width: 200, height: 100 };

describe('a design as a picture (liveworkspace/docs/specs/011-workbench/page-designs.md "As a picture")', () => {
  it('moves each kind of layer by SMIL, from rest, at its own pace', () => {
    const at = (m: LayerMotion) => motionMarkup('<rect/>', m, size);
    expect(at({ kind: 'drift', seconds: 10, x: 4, y: -2 })).toContain(
      'type="translate" values="0 0;4 -2;0 0"',
    );
    // There and back is one loop of the screen's alternate drift each way.
    expect(at({ kind: 'drift', seconds: 10 })).toContain('dur="20s"');
    expect(at({ kind: 'pan', seconds: 8, x: 50 })).toContain('values="0 0;50 0" dur="8s"');
    expect(at({ kind: 'spin', seconds: 60 })).toContain('values="0 100 50;360 100 50"');
    expect(at({ kind: 'swing', seconds: 9, turn: 4, origin: [10, 20] })).toContain(
      'values="0 10 20;4 10 20;0 10 20"',
    );
    const breathe = at({ kind: 'breathe', seconds: 6, scale: 1.1 });
    expect(breathe).toContain('translate(100 50)');
    expect(breathe).toContain('values="1;1.1;1"');
    expect(breathe).toContain('translate(-100 -50)');
    expect(at({ kind: 'twinkle', seconds: 3 })).toContain('attributeName="opacity"');
    for (const kind of ['drift', 'pan', 'spin', 'swing', 'breathe', 'twinkle'] as const)
      expect(at({ kind, seconds: 5 })).toContain('repeatCount="indefinite"');
  });

  it('draws the still frame unless asked to move, and moves only a design that does', () => {
    for (const d of PAGE_DESIGNS) {
      const painted = paintPageDesign({ design: { id: d.id }, palette, width: 640, height: 360 });
      const still = pageDesignDocument(painted);
      expect(still.startsWith('<svg xmlns="http://www.w3.org/2000/svg"')).toBe(true);
      expect(still).toContain('preserveAspectRatio="xMidYMid slice"');
      expect(still).not.toMatch(/<animate|<script|<style/);
      const moving = pageDesignDocument(painted, { animate: true });
      expect(moving.includes('<animate')).toBe(designMoves(painted));
      expect(moving).not.toMatch(/<script|<style/);
    }
  });

  it('speeds a moving design up by its speed', () => {
    const painted = paintPageDesign({
      design: { id: 'soft-mesh', speed: 2 },
      palette,
      width: 640,
      height: 360,
    });
    const slow = paintPageDesign({ design: { id: 'soft-mesh' }, palette, width: 640, height: 360 });
    const dur = (svg: string) => Number(/dur="([\d.]+)s"/.exec(svg)![1]);
    expect(dur(pageDesignDocument({ ...painted, speed: 2 }, { animate: true }))).toBeCloseTo(
      dur(pageDesignDocument(slow, { animate: true })) / 2,
    );
  });

  it('writes a data URL a stylesheet can quote, that reads back as the same markup', () => {
    const read = (url: string) => decodeURIComponent(url.slice('data:image/svg+xml,'.length));
    const svg = `<svg a="1"><text>&amp; # % “?</text>\n</svg>`;
    const url = svgDataUrl(svg);
    expect(url.startsWith('data:image/svg+xml,')).toBe(true);
    expect(url).not.toMatch(/["#<>\n]/);
    expect(read(url)).toBe(svg.replace(/"/g, "'"));
    // Markup with a single quote of its own keeps its double quotes, escaped.
    const quoted = `<svg a="it's"/>`;
    expect(svgDataUrl(quoted)).not.toMatch(/["']/);
    expect(read(svgDataUrl(quoted))).toBe(quoted);
  });
});
