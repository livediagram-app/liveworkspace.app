// @vitest-environment jsdom
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { HeroBand, HeroTitleMark } from '@liveworkspace/ui/dialog-hero';
import {
  chartConfigureHeroArt,
  dashboardConfigureHeroArt,
  formConfigureHeroArt,
  sheetConfigureHeroArt,
  slotConfigureHeroArt,
} from './configure-hero-arts';
import { boardConfigureHeroArt } from './BoardConfigureHeroArt';

// docs/specs/026-plan/configure.md "The panel": each Configure its own hero, drawn in the hero header's tokens.
afterEach(cleanup);

const ARTS = [
  ['sheet-configure', sheetConfigureHeroArt],
  ['form-configure', formConfigureHeroArt],
  ['dashboard-configure', dashboardConfigureHeroArt],
  ['chart-configure', chartConfigureHeroArt],
  ['slot-configure', slotConfigureHeroArt],
] as const;

describe('the Configure hero arts', () => {
  it.each(ARTS)(
    '%s: one corner piece on the right, bobbing twice where motion is welcome',
    (name, art) => {
      const { container } = render(<HeroBand art={art} />);
      const band = container.querySelector('[data-dialog-hero-art]') as HTMLElement;
      expect(band.getAttribute('data-dialog-hero-art')).toBe(name);
      const pieces = [...band.children];
      expect(pieces).toHaveLength(1);
      expect(pieces[0]!.getAttribute('aria-hidden')).toBe('true');
      const moving = container.querySelectorAll('[class*="animate-"]');
      expect(moving).toHaveLength(1);
      expect(String(moving[0]!.getAttribute('class'))).toContain('motion-safe:animate-empty-float');
      const mark = render(<HeroTitleMark art={art} />);
      expect(mark.container.querySelector('svg, g, rect')).toBeTruthy();
    },
  );

  // The corner piece sits under the header's buttons (dialog-hero-header.md "A corner piece", at most 96 x 30) and keeps
  // 12px or more below them even at the top of its bob. The header is 100px with its 44px close well centred, so the
  // buttons end 72px down; the 30px box starts 70px down; the bob rises 7px (empty-float).
  const BUTTONS_END = (100 + 44) / 2;
  const BOX_TOP = 100 - 30;
  const GAP = 12;
  const BOB = 7;
  const CLEAR_TOP = BUTTONS_END + GAP - BOX_TOP; // 14: the still parts
  const CLEAR_LIFTED = CLEAR_TOP + BOB; // 21: the bobbing part
  // Where a shape's top lands, after any rotate(a cx cy) on the groups around it.
  function topOf(el: Element): number {
    let points: [number, number][];
    if (el.tagName === 'rect') {
      const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((k) => Number(el.getAttribute(k)));
      points = [
        [x!, y!],
        [x! + w!, y!],
        [x!, y! + h!],
        [x! + w!, y! + h!],
      ];
    } else if (el.tagName === 'circle') {
      const [cx, cy, r] = ['cx', 'cy', 'r'].map((k) => Number(el.getAttribute(k)));
      points = [[cx!, cy! - r!]];
    } else {
      points = ['1', '2'].map(
        (i) =>
          [Number(el.getAttribute(`x${i}`)), Number(el.getAttribute(`y${i}`))] as [number, number],
      );
    }
    for (let g = el.parentElement; g && g.tagName !== 'svg'; g = g.parentElement) {
      const m = /rotate\(([-\d.]+) ([-\d.]+) ([-\d.]+)\)/.exec(g.getAttribute('transform') ?? '');
      if (!m) continue;
      const [a, cx, cy] = [Number(m[1]) * (Math.PI / 180), Number(m[2]), Number(m[3])];
      points = points.map(([x, y]) => [
        cx + (x - cx) * Math.cos(a) - (y - cy) * Math.sin(a),
        cy + (x - cx) * Math.sin(a) + (y - cy) * Math.cos(a),
      ]);
    }
    return Math.min(...points.map(([, y]) => y));
  }
  it.each([...ARTS, ['board-configure', boardConfigureHeroArt] as const])(
    '%s: the corner piece stays low and narrow, 12px clear of the header buttons at the top of its bob',
    (_name, art) => {
      const { container } = render(<HeroBand art={art} />);
      const piece = container.querySelector('[data-dialog-hero-art] > svg') as SVGElement;
      expect(Number(piece.getAttribute('width'))).toBeLessThanOrEqual(96);
      const shapes = [...piece.querySelectorAll('rect, circle, line')];
      expect(shapes.length).toBeGreaterThan(0);
      for (const shape of shapes) {
        const lifted = !!shape.closest('[class*="animate-"]');
        expect(topOf(shape)).toBeGreaterThanOrEqual((lifted ? CLEAR_LIFTED : CLEAR_TOP) - 0.01);
      }
    },
  );

  it('paints only in the tokens', () => {
    const source = readFileSync(join(import.meta.dirname, 'configure-hero-arts.tsx'), 'utf8');
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\b(rgb|hsl|oklch)\(|url\(|\bfilter\b/);
  });
});
