// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import {
  hiddenSections,
  hiddenSectionsCss,
  hiddenTagWords,
  syncHiddenTags,
} from './hidden-sections';
import type { RenderedSection } from './site-render-cache';

const section = (id: string, hiddenAt?: RenderedSection['hiddenAt']): RenderedSection => ({
  id,
  kind: 'hero',
  html: '',
  css: '',
  ...(hiddenAt ? { hiddenAt } : {}),
});

describe('hidden sections on the canvas', () => {
  it('lists the sections hidden at the breakpoint shown, with the display each has where shown', () => {
    const sections = [
      section('a', { desktop: 'block' }),
      section('b'),
      section('c', { phone: 'flex' }),
    ];
    expect(hiddenSections(sections, 'desktop')).toEqual([{ id: 'a', display: 'block' }]);
    expect(hiddenSections(sections, 'phone')).toEqual([{ id: 'c', display: 'flex' }]);
    expect(hiddenSections(sections, 'tablet')).toEqual([]);
  });

  it('draws each faded and greyed in its place, its tag over it, easing only without reduced motion', () => {
    const css = hiddenSectionsCss([{ id: 'a', display: 'flex' }], 'light');
    expect(css).toContain('[data-section="a"]{display:flex!important}');
    expect(css).toContain(
      '[data-section="a"]>:not([data-hidden-tag]){opacity:.35;filter:grayscale(1)}',
    );
    expect(css).toMatch(
      /@media \(prefers-reduced-motion:no-preference\)\{[^}]*transition:opacity 200ms/,
    );
    expect(css).toContain('[data-live]>[data-hidden-tag]{top:42px}');
    expect(hiddenSectionsCss([], 'dark')).not.toContain('[data-section="');
  });

  it('names the breakpoint in Title Case', () => {
    expect(hiddenTagWords('desktop')).toBe('Hidden on Desktop');
    expect(hiddenTagWords('phone')).toBe('Hidden on Phone');
  });

  it('puts the tag in a hidden section, fades it in only when its switch changed, and takes it out again', () => {
    const el = document.createElement('section');
    const animate = vi.fn(() => ({ onfinish: null as null | (() => void) }));
    // A section drawn afresh while hidden: the tag is simply there.
    syncHiddenTags([['a', el]], new Set(['a']), 'tablet', true);
    const tag = el.querySelector('[data-hidden-tag]')!;
    expect(tag.textContent).toBe('Hidden on Tablet');
    expect(tag.getAttribute('aria-hidden')).toBe('true');
    // Shown again without motion: gone at once.
    syncHiddenTags([['a', el]], new Set(), 'tablet', false);
    expect(el.querySelector('[data-hidden-tag]')).toBeNull();
    // Hidden again on the section already drawn: it fades in.
    Element.prototype.animate = animate as unknown as Element['animate'];
    syncHiddenTags([['a', el]], new Set(['a']), 'tablet', true);
    expect(animate).toHaveBeenCalledTimes(1);
    // Kept as it is while still hidden; then shown: it fades out and leaves at the end.
    syncHiddenTags([['a', el]], new Set(['a']), 'tablet', true);
    expect(animate).toHaveBeenCalledTimes(1);
    syncHiddenTags([['a', el]], new Set(), 'tablet', true);
    const leaving = el.querySelector('[data-hidden-tag]')!;
    expect(leaving.hasAttribute('data-leaving')).toBe(true);
    const anim = animate.mock.results[1]!.value as { onfinish: () => void };
    anim.onfinish();
    expect(el.querySelector('[data-hidden-tag]')).toBeNull();
  });

  it('says when a rule will show it, in place of where it is hidden', () => {
    const el = document.createElement('div');
    const dated = new Map([['a', 'Shows 14 January']]);
    syncHiddenTags([['a', el]], new Set(['a']), 'desktop', false, dated);
    expect(el.querySelector('[data-hidden-tag]')!.textContent).toBe('Shows 14 January');
    // Its dates taken away: hidden, as before.
    syncHiddenTags([['a', el]], new Set(['a']), 'desktop', false);
    expect(el.querySelector('[data-hidden-tag]')!.textContent).toBe('Hidden on Desktop');
  });
});
