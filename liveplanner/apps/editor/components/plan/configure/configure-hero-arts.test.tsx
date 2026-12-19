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

  // The corner piece sits under the header's buttons (dialog-hero-header.md "A corner piece", at most 96 x 30): drawn
  // from y 8 of its 30px box down, so even at the top of its 7px bob it stays clear of the close and Help above it.
  const CLEAR_TOP = 8;
  it.each([...ARTS, ['board-configure', boardConfigureHeroArt] as const])(
    '%s: the corner piece stays low and narrow, clear of the header buttons',
    (_name, art) => {
      const { container } = render(<HeroBand art={art} />);
      const piece = container.querySelector('[data-dialog-hero-art] > svg') as SVGElement;
      expect(Number(piece.getAttribute('width'))).toBeLessThanOrEqual(96);
      for (const rect of piece.querySelectorAll('rect')) {
        expect(Number(rect.getAttribute('y'))).toBeGreaterThanOrEqual(CLEAR_TOP);
      }
      for (const dot of piece.querySelectorAll('circle')) {
        const top = Number(dot.getAttribute('cy')) - Number(dot.getAttribute('r'));
        expect(top).toBeGreaterThanOrEqual(CLEAR_TOP);
      }
      for (const line of piece.querySelectorAll('line')) {
        expect(
          Math.min(Number(line.getAttribute('y1')), Number(line.getAttribute('y2'))),
        ).toBeGreaterThanOrEqual(CLEAR_TOP);
      }
    },
  );

  it('paints only in the tokens', () => {
    const source = readFileSync(join(import.meta.dirname, 'configure-hero-arts.tsx'), 'utf8');
    expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b|\b(rgb|hsl|oklch)\(|url\(|\bfilter\b/);
  });
});
