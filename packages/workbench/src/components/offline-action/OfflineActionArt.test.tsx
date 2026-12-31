// @vitest-environment jsdom
import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { OFFLINE_ART_CSS, OfflineActionArt } from './OfflineActionArt';

// liveworkspace/docs/specs/004-index/one-explorer.md "How the action page looks": one drawing per verb, in four phases.

afterEach(cleanup);

const VERBS = ['delete', 'sync', 'move', 'archive', 'unarchive'] as const;
const sheet = (c: HTMLElement) => c.querySelector<SVGGElement>('[data-part="sheet"]')!;
const badge = (c: HTMLElement) => c.querySelector('[data-badge]')?.getAttribute('data-badge');

describe('OfflineActionArt', () => {
  it.each(VERBS)('draws %s at rest: the sheet at its start, no badge, decorative', (verb) => {
    const { container } = render(<OfflineActionArt scene={verb} phase="rest" />);
    const svg = container.querySelector('svg')!;
    expect(svg.getAttribute('aria-hidden')).toBe('true');
    expect(svg.getAttribute('class')).toContain('ofa-rest');
    expect(sheet(container).dataset.sheet).toBe('start');
    expect(sheet(container).style.opacity).toBe('1');
    expect(badge(container)).toBeUndefined();
  });

  it.each(VERBS)('runs %s’s own keyframes while working', (verb) => {
    const { container } = render(<OfflineActionArt scene={verb} phase="working" />);
    expect(sheet(container).style.getPropertyValue('--ofa-sheet')).toBe(`ofa-${verb}`);
    expect(container.querySelector('svg')!.getAttribute('class')).toContain('ofa-working');
  });

  it('lifts the archive box’s lid while working, and only then', () => {
    const working = render(<OfflineActionArt scene="archive" phase="working" />);
    const lid = working.container.querySelector<SVGGElement>('[data-part="lid"]')!;
    expect(lid.style.getPropertyValue('--ofa-lid')).toBe('ofa-archive-lid');
    cleanup();
    const rest = render(<OfflineActionArt scene="archive" phase="rest" />);
    expect(
      rest.container
        .querySelector<SVGGElement>('[data-part="lid"]')!
        .style.getPropertyValue('--ofa-lid'),
    ).toBe('');
  });

  it.each(VERBS)(
    'ends %s with a tick, the sheet gone in (Move’s peeking out of its folder)',
    (verb) => {
      const { container } = render(<OfflineActionArt scene={verb} phase="done" />);
      expect(sheet(container).dataset.sheet).toBe('end');
      expect(sheet(container).style.opacity).toBe(
        verb === 'move' || verb === 'unarchive' ? '1' : '0',
      );
      expect(badge(container)).toBe('tick');
      // No shadow left where the sheet rested.
      expect(container.querySelector('[data-part="shadow"]')).toBeNull();
    },
  );

  it.each(VERBS)('stops %s with an amber mark, the sheet where it was', (verb) => {
    const { container } = render(<OfflineActionArt scene={verb} phase="stopped" />);
    expect(sheet(container).dataset.sheet).toBe('start');
    expect(badge(container)).toBe('mark');
  });

  it('starts Bring Back in the open box and ends out of it, the lid closed', () => {
    const lid = (phase: 'rest' | 'working' | 'done' | 'stopped') => {
      const { container } = render(<OfflineActionArt scene="unarchive" phase={phase} />);
      const { style } = container.querySelector<SVGGElement>('[data-part="lid"]')!;
      const seen = [style.transform, style.getPropertyValue('--ofa-lid')];
      cleanup();
      return seen;
    };
    const open = 'translate(12px, -20px) rotate(12deg)';
    expect(lid('rest')).toEqual([open, '']);
    expect(lid('stopped')).toEqual([open, '']);
    expect(lid('working')).toEqual([open, 'ofa-unarchive-lid']);
    expect(lid('done')).toEqual(['', '']);
    expect(OFFLINE_ART_CSS).toContain('@keyframes ofa-unarchive{');
  });

  it('shows where a moving item was, while it moves and once it has', () => {
    const ghost = (phase: 'rest' | 'working' | 'done') => {
      const { container } = render(<OfflineActionArt scene="move" phase={phase} />);
      const found = container.querySelectorAll('rect[stroke-dasharray]').length;
      cleanup();
      return found;
    };
    expect(ghost('rest')).toBe(0);
    expect(ghost('working')).toBe(1);
    expect(ghost('done')).toBe(1);
  });

  it('draws no item as a dashed outline, marked only when stopped', () => {
    const stopped = render(<OfflineActionArt scene="none" phase="stopped" />);
    expect(stopped.container.querySelector('rect[stroke-dasharray]')).toBeTruthy();
    expect(badge(stopped.container)).toBe('mark');
    cleanup();
    const rest = render(<OfflineActionArt scene="none" phase="rest" />);
    expect(badge(rest.container)).toBeUndefined();
  });

  it('holds still under reduced motion, the system’s and the app’s own', () => {
    expect(OFFLINE_ART_CSS).toContain(
      '@media (prefers-reduced-motion:reduce){.ofa *,.ofa-bar{animation:none!important}}',
    );
    expect(OFFLINE_ART_CSS).toContain(':root.reduce-motion .ofa *');
    // Only the loops run long; the one entrance (the badge's pop) is within the motion ceiling.
    expect(OFFLINE_ART_CSS).toContain('ofa-pop 200ms');
  });
});
