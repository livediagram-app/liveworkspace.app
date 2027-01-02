// Page Transitions (docs/specs/030-site/theme-studio.md "Page Transitions"): the plans, the published CSS for each
// choice, reduced motion, the header held still, and the theme's edits, parse, presets and Shuffle.
import { describe, expect, it } from 'vitest';
import {
  HEADER_TRANSITION_NAME,
  pageTransitionCss,
  pageTransitionPlan,
  webAnimation,
} from './page-transition';
import { THEME_PRESETS, defaultSiteTheme, themePreset } from './presets';
import { applyPreset, setTransition } from './theme-edit';
import { parseTheme } from './parse';
import { shuffleTheme } from './shuffle';
import { PAGE_TRANSITIONS, TRANSITION_SPEEDS, type SiteTheme } from './types';

const base = (patch: Partial<SiteTheme> = {}): SiteTheme => ({ ...defaultSiteTheme(), ...patch });

describe('page transition plans', () => {
  it('has none for None and for a theme with no transition', () => {
    expect(pageTransitionPlan({})).toBeNull();
    expect(pageTransitionPlan({ transition: 'none' })).toBeNull();
  });

  it('draws every transition with opacity, transform and clip alone, within 900 ms at Slow', () => {
    for (const transition of PAGE_TRANSITIONS.filter((t) => t !== 'none')) {
      for (const transitionSpeed of TRANSITION_SPEEDS) {
        const plan = pageTransitionPlan({ transition, transitionSpeed })!;
        expect(plan, transition).not.toBeNull();
        for (const h of [plan.out, plan.in])
          for (const f of h.frames)
            for (const k of Object.keys(f))
              expect(['opacity', 'transform', 'clipPath']).toContain(k);
        const length = Math.max(...[plan.out, plan.in].map((h) => h.duration + h.delay));
        expect(length).toBeLessThanOrEqual(900);
        expect(length).toBeGreaterThanOrEqual(180);
      }
    }
  });

  it('scales its timing by the speed', () => {
    const standard = pageTransitionPlan({ transition: 'rise' })!;
    const quick = pageTransitionPlan({ transition: 'rise', transitionSpeed: 'quick' })!;
    const slow = pageTransitionPlan({ transition: 'rise', transitionSpeed: 'slow' })!;
    expect(standard.in.duration).toBe(420);
    expect(quick.in.duration).toBe(Math.round(420 * 0.65));
    expect(slow.in.duration).toBe(630);
    expect(slow.in.delay).toBe(120);
  });

  it('turns Slide, Push and Wipe round going back', () => {
    const fwd = pageTransitionPlan({ transition: 'slide' }, 'forward')!;
    const back = pageTransitionPlan({ transition: 'slide' }, 'back')!;
    expect(fwd.in.frames[0].transform).toBe('translateX(40px)');
    expect(back.in.frames[0].transform).toBe('translateX(-40px)');
    expect(pageTransitionPlan({ transition: 'push' }, 'back')!.out.frames[1].transform).toBe(
      'translateX(100%)',
    );
    expect(pageTransitionPlan({ transition: 'wipe' }, 'back')!.in.frames[0].clipPath).toBe(
      'inset(0 100% 0 0)',
    );
  });

  it('gives the Web Animations the same frames and timing', () => {
    const plan = pageTransitionPlan({ transition: 'zoom' })!;
    const { keyframes, options } = webAnimation(plan.in);
    expect(keyframes).toEqual([
      { opacity: 0, transform: 'scale(0.97)' },
      { opacity: 1, transform: 'scale(1)' },
    ]);
    expect(options).toEqual({ duration: 380, delay: 60, easing: plan.in.easing, fill: 'both' });
  });
});

describe('pageTransitionCss', () => {
  it('is empty for None, so a site without one changes page at once as before', () => {
    expect(pageTransitionCss(base({ transition: undefined }))).toBe('');
    expect(pageTransitionCss(base({ transition: 'none' }))).toBe('');
  });

  it('opts into cross-document View Transitions only without reduced motion', () => {
    for (const transition of PAGE_TRANSITIONS.filter((t) => t !== 'none')) {
      const css = pageTransitionCss(base({ transition }));
      expect(css, transition).toContain(
        '@media (prefers-reduced-motion: no-preference){@view-transition{navigation:auto}}',
      );
      // The opt-in is never made outside the media query.
      expect(
        css.replace(/@media \(prefers-reduced-motion: no-preference\)\{[^}]*\}\}/, ''),
      ).not.toContain('@view-transition');
      expect(css).toContain('::view-transition-old(root){animation:ls-vt-out');
      expect(css).toContain('::view-transition-new(root){animation:ls-vt-in');
      expect(css).toContain('@keyframes ls-vt-out{');
      expect(css).toContain('@keyframes ls-vt-in{');
    }
  });

  it('writes each choice its own keyframes', () => {
    expect(pageTransitionCss(base({ transition: 'fade' }))).toContain(
      '@keyframes ls-vt-in{from{opacity:0}to{opacity:1}}',
    );
    expect(pageTransitionCss(base({ transition: 'rise' }))).toContain(
      '@keyframes ls-vt-in{from{opacity:0;transform:translateY(24px)}to{opacity:1;transform:translateY(0px)}}',
    );
    expect(pageTransitionCss(base({ transition: 'wipe' }))).toContain(
      '@keyframes ls-vt-in{from{clip-path:inset(0 0 0 100%)}to{clip-path:inset(0 0 0 0)}}',
    );
    expect(pageTransitionCss(base({ transition: 'slide', transitionSpeed: 'slow' }))).toContain(
      'animation:ls-vt-in 570ms cubic-bezier(0.2, 0, 0, 1) 90ms both',
    );
  });

  it('draws Push and Wipe one page over the other, never added together', () => {
    expect(pageTransitionCss(base({ transition: 'push' }))).toContain('mix-blend-mode:normal');
    expect(pageTransitionCss(base({ transition: 'wipe' }))).toContain('mix-blend-mode:normal');
    expect(pageTransitionCss(base({ transition: 'fade' }))).not.toContain('mix-blend-mode');
  });

  it('holds the header still: its own group, shown at once', () => {
    const css = pageTransitionCss(base({ transition: 'fade' }));
    expect(css).toContain(
      `.ls-site header.ls-sec{view-transition-name:${HEADER_TRANSITION_NAME};z-index:20}`,
    );
    expect(css).toContain(`::view-transition-old(${HEADER_TRANSITION_NAME}){display:none}`);
    expect(css).toContain(`::view-transition-group(${HEADER_TRANSITION_NAME})`);
  });

  it('puts the palette’s background behind the pages, the dark palette’s where visitors see it', () => {
    const light = base({ transition: 'fade-through' });
    expect(pageTransitionCss(light)).toContain(
      `::view-transition{background:${light.palette.background}}`,
    );
    const always = pageTransitionCss({ ...light, darkMode: 'always' });
    expect(always).not.toContain(light.palette.background);
    const system = pageTransitionCss({ ...light, darkMode: 'system' });
    expect(system).toContain(light.palette.background);
    expect(system).toContain('@media (prefers-color-scheme: dark){::view-transition{background:');
  });

  it('stays small: under 1.2 KB for any choice', () => {
    for (const transition of PAGE_TRANSITIONS)
      expect(pageTransitionCss(base({ transition, darkMode: 'system' })).length).toBeLessThan(1200);
  });
});

describe('the theme’s page transition', () => {
  it('parses a known transition and speed, and drops None, Standard and anything else', () => {
    const fallback = defaultSiteTheme();
    const read = (v: Record<string, unknown>) => parseTheme({ ...fallback, ...v }, fallback);
    expect(read({ transition: 'rise', transitionSpeed: 'slow' })).toMatchObject({
      transition: 'rise',
      transitionSpeed: 'slow',
    });
    const none = read({ transition: 'none', transitionSpeed: 'standard' });
    expect(none.transition).toBeUndefined();
    expect(none.transitionSpeed).toBeUndefined();
    expect(read({ transition: 'spin', transitionSpeed: 'warp' }).transition).toBeUndefined();
  });

  it('keeps None for a stored theme that has no transition, whatever the default', () => {
    const { transition: _t, ...stored } = defaultSiteTheme();
    expect(parseTheme(stored, defaultSiteTheme()).transition).toBeUndefined();
  });

  it('sets a transition and a speed, None and Standard as absent, the preset ring dropped', () => {
    const t = setTransition(base({ preset: 'clean-saas' }), { transition: 'zoom' });
    expect(t.transition).toBe('zoom');
    expect(t.preset).toBeUndefined();
    const slow = setTransition(t, { transitionSpeed: 'slow' });
    expect(slow).toMatchObject({ transition: 'zoom', transitionSpeed: 'slow' });
    const none = setTransition(slow, { transition: 'none', transitionSpeed: 'standard' });
    expect('transition' in none).toBe(false);
    expect('transitionSpeed' in none).toBe(false);
  });

  it('gives every preset a transition, and applying one gives its transition and speed', () => {
    for (const p of THEME_PRESETS) expect(p.theme.transition, p.id).toBeDefined();
    const brutal = applyPreset(base({ transition: 'fade' }), themePreset('brutal')!);
    expect(brutal).toMatchObject({ transition: 'wipe', transitionSpeed: 'quick' });
    const soft = applyPreset(brutal, themePreset('soft')!);
    expect(soft.transition).toBe('rise');
    expect(soft.transitionSpeed).toBeUndefined();
  });

  it('is kept by Shuffle, as Dark Mode is', () => {
    const from = base({ transition: 'push', transitionSpeed: 'quick' });
    for (const seed of [1, 2, 3]) {
      const t = shuffleTheme(from, {}, seed);
      expect(t.transition).toBe('push');
      expect(t.transitionSpeed).toBe('quick');
    }
    expect(shuffleTheme(base({ transition: undefined }), {}, 4).transition).toBeUndefined();
  });
});
