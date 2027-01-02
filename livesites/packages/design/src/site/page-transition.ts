// Page Transitions (docs/specs/030-site/theme-studio.md "Page Transitions"): how a page gives way to the next. One
// plan per transition, its way out and its way in as two keyframes each, timed at the theme's speed. The published
// page plays it as cross-document View Transitions in CSS alone (pageTransitionCss); Preview and the editor's canvas
// play the same frames from the editor's side with the Web Animations API. Pure.
import { darkPalette } from './theme';
import { isDark } from './colour';
import type { PageTransition, SiteTheme, TransitionSpeed } from './types';

export const PAGE_TRANSITION_LABELS: Readonly<Record<PageTransition, string>> = {
  none: 'None',
  fade: 'Fade',
  'fade-through': 'Fade Through',
  slide: 'Slide',
  push: 'Push',
  rise: 'Rise',
  zoom: 'Zoom',
  wipe: 'Wipe',
};

/** What each does, for a tile's spoken name. */
export const PAGE_TRANSITION_HINTS: Readonly<Record<PageTransition, string>> = {
  none: 'The new page at once',
  fade: 'The old page cross-fades into the new',
  'fade-through': 'The old page fades out, then the new fades in',
  slide: 'The new page drifts in from the side',
  push: 'The new page pushes the old one aside',
  rise: 'The new page rises into place',
  zoom: 'The new page settles from a little smaller',
  wipe: 'The new page is wiped across the old',
};

export const TRANSITION_SPEED_LABELS: Readonly<Record<TransitionSpeed, string>> = {
  quick: 'Quick',
  standard: 'Standard',
  slow: 'Slow',
};

/** Each speed's share of a transition's own timing. */
export const TRANSITION_SPEED_FACTOR: Readonly<Record<TransitionSpeed, number>> = {
  quick: 0.65,
  standard: 1,
  slow: 1.5,
};

/** One keyframe: only opacity, transform and clip, so nothing on the page reflows. */
export type TransitionFrame = { opacity?: number; transform?: string; clipPath?: string };

/** A transition's way out (the old page) or in (the new), in ms. */
export type TransitionHalf = {
  frames: readonly [TransitionFrame, TransitionFrame];
  duration: number;
  delay: number;
  easing: string;
};

export type TransitionPlan = {
  out: TransitionHalf;
  in: TransitionHalf;
  /** The two pages overlap opaque (Push, Wipe): drawn one over the other, never added together. */
  opaque: boolean;
};

/** Which way the visitor went: a page later in the site's order is forward. */
export type TransitionDirection = 'forward' | 'back';

/** Entrances decelerate, exits accelerate; Push and Wipe ease both ways, as one movement. */
const DECEL = 'cubic-bezier(0.2, 0, 0, 1)';
const ACCEL = 'cubic-bezier(0.3, 0, 1, 1)';
const STANDARD = 'cubic-bezier(0.4, 0, 0.2, 1)';
const IN_OUT = 'cubic-bezier(0.65, 0, 0.35, 1)';

const half = (
  from: TransitionFrame,
  to: TransitionFrame,
  duration: number,
  delay: number,
  easing: string,
): TransitionHalf => ({ frames: [from, to], duration, delay, easing });

/** Each transition at Standard speed, going forward (`s` 1) or back (-1). */
function standardPlan(transition: Exclude<PageTransition, 'none'>, s: number): TransitionPlan {
  const x = (px: number) => `translateX(${px * s}px)`;
  switch (transition) {
    case 'fade':
      return {
        out: half({ opacity: 1 }, { opacity: 0 }, 300, 0, STANDARD),
        in: half({ opacity: 0 }, { opacity: 1 }, 300, 0, STANDARD),
        opaque: false,
      };
    case 'fade-through':
      return {
        out: half({ opacity: 1 }, { opacity: 0 }, 120, 0, ACCEL),
        in: half(
          { opacity: 0, transform: 'scale(0.98)' },
          { opacity: 1, transform: 'scale(1)' },
          300,
          120,
          DECEL,
        ),
        opaque: false,
      };
    case 'slide':
      return {
        out: half(
          { opacity: 1, transform: x(0) },
          { opacity: 0, transform: x(-40) },
          240,
          0,
          ACCEL,
        ),
        in: half({ opacity: 0, transform: x(40) }, { opacity: 1, transform: x(0) }, 380, 60, DECEL),
        opaque: false,
      };
    case 'push': {
      const pct = (n: number) => `translateX(${n * s}%)`;
      return {
        out: half({ transform: pct(0) }, { transform: pct(-100) }, 480, 0, IN_OUT),
        in: half({ transform: pct(100) }, { transform: pct(0) }, 480, 0, IN_OUT),
        opaque: true,
      };
    }
    case 'rise':
      return {
        out: half({ opacity: 1 }, { opacity: 0 }, 180, 0, ACCEL),
        in: half(
          { opacity: 0, transform: 'translateY(24px)' },
          { opacity: 1, transform: 'translateY(0px)' },
          420,
          80,
          DECEL,
        ),
        opaque: false,
      };
    case 'zoom':
      return {
        out: half(
          { opacity: 1, transform: 'scale(1)' },
          { opacity: 0, transform: 'scale(1.03)' },
          260,
          0,
          ACCEL,
        ),
        in: half(
          { opacity: 0, transform: 'scale(0.97)' },
          { opacity: 1, transform: 'scale(1)' },
          380,
          60,
          DECEL,
        ),
        opaque: false,
      };
    case 'wipe': {
      // Edge first: going forward the new page's left edge sweeps from the right.
      const from = s > 0 ? 'inset(0 0 0 100%)' : 'inset(0 100% 0 0)';
      return {
        // The old page stays whole under the wipe.
        out: half({ opacity: 1 }, { opacity: 1 }, 560, 0, 'linear'),
        in: half({ clipPath: from }, { clipPath: 'inset(0 0 0 0)' }, 560, 0, IN_OUT),
        opaque: true,
      };
    }
  }
}

/** The theme's transition as a plan at its speed, or null for none. */
export function pageTransitionPlan(
  theme: Pick<SiteTheme, 'transition' | 'transitionSpeed'>,
  direction: TransitionDirection = 'forward',
): TransitionPlan | null {
  const transition = theme.transition ?? 'none';
  if (transition === 'none') return null;
  const plan = standardPlan(transition, direction === 'back' ? -1 : 1);
  const k = TRANSITION_SPEED_FACTOR[theme.transitionSpeed ?? 'standard'];
  const scale = (h: TransitionHalf): TransitionHalf => ({
    ...h,
    duration: Math.round(h.duration * k),
    delay: Math.round(h.delay * k),
  });
  return { ...plan, out: scale(plan.out), in: scale(plan.in) };
}

const frameCss = (f: TransitionFrame): string =>
  [
    f.opacity !== undefined ? `opacity:${f.opacity}` : '',
    f.transform ? `transform:${f.transform}` : '',
    f.clipPath ? `clip-path:${f.clipPath}` : '',
  ]
    .filter(Boolean)
    .join(';');

const keyframesCss = (name: string, h: TransitionHalf): string =>
  `@keyframes ${name}{from{${frameCss(h.frames[0])}}to{${frameCss(h.frames[1])}}}`;

const animationDecl = (name: string, h: TransitionHalf): string =>
  `animation:${name} ${h.duration}ms ${h.easing} ${h.delay}ms both`;

/** The view transition group the site's header is: shown at once on the new page, so the navigation holds still. */
export const HEADER_TRANSITION_NAME = 'ls-header';

/** The published page's transition (theme-studio.md "Page Transitions"): cross-document View Transitions, opted into
 *  only without reduced motion, the old and new page's keyframes, the header held still and the palette's background
 *  behind the two pages (the dark palette's where visitors see it). Empty for none. No script: a browser without View
 *  Transitions navigates as before. */
export function pageTransitionCss(
  theme: Pick<SiteTheme, 'transition' | 'transitionSpeed' | 'palette' | 'dark' | 'darkMode'>,
  root = '.ls-site',
): string {
  const plan = pageTransitionPlan(theme);
  if (!plan) return '';
  const light = theme.palette.background;
  const dark = darkPalette(theme).background;
  const ground =
    theme.darkMode === 'always' && !isDark(light)
      ? `::view-transition{background:${dark}}`
      : theme.darkMode === 'system' && !isDark(light)
        ? `::view-transition{background:${light}}@media (prefers-color-scheme: dark){::view-transition{background:${dark}}}`
        : `::view-transition{background:${light}}`;
  return [
    '@media (prefers-reduced-motion: no-preference){@view-transition{navigation:auto}}',
    ground,
    `::view-transition-old(root){${animationDecl('ls-vt-out', plan.out)}}`,
    `::view-transition-new(root){${animationDecl('ls-vt-in', plan.in)}}`,
    plan.opaque
      ? '::view-transition-old(root),::view-transition-new(root){mix-blend-mode:normal}'
      : '',
    keyframesCss('ls-vt-out', plan.out),
    keyframesCss('ls-vt-in', plan.in),
    // A name makes the header a layer of its own, which its open menu can't leave: over the page, as a sticky one is
    // (sticky-header.ts), or the page's words are drawn over the menu and take its taps.
    `${root} header.ls-sec{view-transition-name:${HEADER_TRANSITION_NAME};z-index:20}`,
    `::view-transition-group(${HEADER_TRANSITION_NAME}),::view-transition-new(${HEADER_TRANSITION_NAME}){animation:none}`,
    `::view-transition-old(${HEADER_TRANSITION_NAME}){display:none}`,
  ]
    .filter(Boolean)
    .join('\n');
}

/** A plan's halves as Web Animations keyframes and timing, for Preview and the canvas (`element.animate`). */
export function webAnimation(h: TransitionHalf): {
  keyframes: TransitionFrame[];
  options: { duration: number; delay: number; easing: string; fill: 'both' };
} {
  return {
    keyframes: h.frames.map((f) => ({ ...f })),
    options: { duration: h.duration, delay: h.delay, easing: h.easing, fill: 'both' },
  };
}
