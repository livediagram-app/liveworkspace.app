// @vitest-environment jsdom
import { render, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { APPS } from '@liveworkspace/index-client';
import { APP_BACKDROP, type HeroBackdropKind } from '@liveworkspace/explorer/hero-theme';
import { startBandColours } from './start-band-colours';
import { LANES_AFTER_WORDS, StartHeaderBand } from './StartHeaderBand';
import { StartTitleMark } from './StartTitleMark';
import { startHeaderTheme, useStartHeaderTheme } from './useStartHeaderTheme';

// Each product's start spec, "The header band": every app's start header wears its own Explorer hero backdrop.
const INK = { card: '#ffffff', text: '#0f172a', muted: '#475569', focus: '#0284c7' };
const band = startBandColours(INK);
const KINDS: readonly HeroBackdropKind[] = [
  'lanes',
  'blueprint',
  'typesetter',
  'shapes',
  'huddle',
  'tree',
];

describe('a start header’s theme', () => {
  it('gives each app its own band, the one its Explorer hero wears', () => {
    const kinds = APPS.map((app) => startHeaderTheme(app, INK).kind);
    expect(kinds).toEqual(APPS.map((app) => APP_BACKDROP[app]));
    expect(new Set(kinds).size).toBe(APPS.length);
  });

  it('sets the Typesetter’s title in serif, every other in the heavy face', () => {
    for (const app of APPS) {
      const { kind, face } = startHeaderTheme(app, INK);
      expect(face.includes('font-serif')).toBe(kind === 'typesetter');
    }
  });

  it('works the band out again only when the palette’s colours change', () => {
    const { result, rerender } = renderHook(
      ({ ink }: { ink: typeof INK }) => useStartHeaderTheme('livediagram', ink),
      { initialProps: { ink: INK } },
    );
    const first = result.current;
    rerender({ ink: { ...INK } });
    expect(result.current).toBe(first);
    rerender({ ink: { ...INK, focus: '#be123c' } });
    expect(result.current).not.toBe(first);
  });
});

describe('the start header band', () => {
  it.each(KINDS)(
    'draws the %s band behind the header, hidden and out of the pointer’s way',
    (kind) => {
      const { container } = render(<StartHeaderBand kind={kind} band={band} />);
      const layer = container.querySelector('[data-start-band]') as HTMLElement;
      expect(layer.getAttribute('data-start-band')).toBe(kind);
      expect(layer.getAttribute('aria-hidden')).toBe('true');
      expect(layer.className).toContain('pointer-events-none');
      expect(layer.className).toContain('-z-10');
      expect(layer.style.backgroundColor).not.toBe('');
      // Its one gap piece shows only from `xl`, where the gap is wide enough.
      const gap = [...layer.querySelectorAll('*')].filter((el) =>
        String(el.getAttribute('class')).includes('xl:block'),
      );
      expect(gap).toHaveLength(1);
      expect(String(gap[0]!.getAttribute('class'))).toContain('hidden');
    },
  );

  it('runs up under a phone sheet’s grab handle only where asked', () => {
    const { container, rerender } = render(<StartHeaderBand kind="lanes" band={band} />);
    const layer = () => container.querySelector('[data-start-band]') as HTMLElement;
    expect(layer().className).not.toContain('max-sm:top-');
    rerender(<StartHeaderBand kind="lanes" band={band} underHandle />);
    expect(layer().className).toContain('max-sm:top-');
  });

  // Work Tracker 1643: four equal lanes put an edge through the title's line. The words keep one lane, the rest stand
  // under the search and the corner's buttons, wider where the close stands beside the help.
  it('gives the words a lane of their own, the other lanes under the search and the corner', () => {
    const { container, rerender } = render(<StartHeaderBand kind="lanes" band={band} />);
    const words = () => container.querySelector('[data-start-lane="words"]') as HTMLElement;
    const rest = () => [...container.querySelectorAll<HTMLElement>('[data-start-lane=""]')];
    expect(words().className).toContain('flex-1');
    expect(rest()).toHaveLength(3);
    // The rest stand in a group of a set width, after the words' lane.
    const group = () => rest()[0]!.parentElement!;
    expect(group().previousElementSibling).toBe(words());
    expect(group().className).toContain('shrink-0');
    expect(group().className).toContain(LANES_AFTER_WORDS.open);
    // On a phone one lane stands under the corner's buttons, the search on its own row.
    expect(rest().map((l) => l.className.includes('max-sm:hidden'))).toEqual([false, true, true]);
    // Alternate lanes a shade deeper, from the words' lane on.
    expect([words(), ...rest()].map((l) => l.style.backgroundColor)).toEqual([
      words().style.backgroundColor,
      rest()[0]!.style.backgroundColor,
      words().style.backgroundColor,
      rest()[0]!.style.backgroundColor,
    ]);
    expect(words().style.backgroundColor).not.toBe(rest()[0]!.style.backgroundColor);
    rerender(<StartHeaderBand kind="lanes" band={band} closes />);
    expect(group().className).toContain(LANES_AFTER_WORDS.closes);
    expect(group().className).not.toContain(LANES_AFTER_WORDS.open);
  });

  it('keeps every motion off under reduced motion', () => {
    for (const kind of KINDS) {
      const { container, unmount } = render(<StartHeaderBand kind={kind} band={band} />);
      for (const el of container.querySelectorAll('[class*="animate-"]')) {
        const animations = String(el.getAttribute('class'))
          .split(/\s+/)
          .filter((c) => c.includes('animate-'));
        for (const c of animations) expect(c.startsWith('motion-safe:')).toBe(true);
      }
      unmount();
    }
  });

  it.each(KINDS)('marks the title with the %s motif', (kind) => {
    const { container } = render(<StartTitleMark kind={kind} band={band} />);
    const mark = container.querySelector('[data-start-title-mark]')!;
    expect(mark.getAttribute('data-start-title-mark')).toBe(kind);
    expect(mark.getAttribute('aria-hidden')).toBe('true');
    expect(mark.querySelector('svg *')).not.toBeNull();
  });
});
