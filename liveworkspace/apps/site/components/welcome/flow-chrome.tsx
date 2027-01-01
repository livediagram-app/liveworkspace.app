'use client';

// The welcome's chrome (liveworkspace/docs/specs/003-accounts/onboarding.md "Layout"): each step's lede, the stage's
// backdrop and scale, the keyboard's inset for the phone's action bar, reduced motion and the loading screen.
// WelcomeFlow.tsx lays them out.
import { useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { SCREEN_APP, type Screen } from './flow-model';
import { ArrowIcon } from './icons';
import { appGlow, Prism, tint } from './stage-parts';
import { MUTED } from './ui';

/** The welcome's ledes, under each heading; `{space}` is the name of the person's own space. */
export const LEDES: Record<Exclude<Screen, 'welcome' | 'invited' | 'finish'>, string> = {
  you: 'Your name and colour travel with your cursor, comments and avatar into every app.',
  team: 'A team shares everything it makes. Name it, invite who you work with, or skip and work solo.',
  connect: 'Each one is optional. Connect them now, or any time from Settings.',
  ai: 'Ask, summarise and draft in every app. Use ours, add a key of your own to {space}, or turn AI off.',
  tools:
    'Connect your own AI Agents like Claude to create and edit documents for you, or connect the CLI to work from your terminal.',
  pro: 'Higher limits for everything in {space}, your own space. Get it now, or at any time from the Pricing page.',
  start: 'Pick a starting point, it opens the moment you finish.',
};

/** The phone's fixed action bar, without the home bar's inset: 12 px above and below a 48 px button, and its 1 px top
 *  border. The step's content is padded by it so nothing hides under the bar. */
export const PHONE_BAR_PX = 73;

/** The top bar's height from `lg`: the logo and Finish later, nothing between. */
export const HEADER_LG_PX = 80;

/** The stage's backdrop colours for a screen: its app's glow, or the platform's sky and violet. */
export function backdrop(screen: Screen): CSSProperties {
  const app = SCREEN_APP[screen];
  const glow = app ? appGlow(app) : { light: '#0ea5e9', dark: '#8b5cf6' };
  return {
    '--wl-a-soft': tint(glow.light, 0.16),
    '--wl-a-faint': tint(glow.light, 0.1),
    '--wl-ad-soft': tint(glow.dark, 0.3),
    '--wl-ad-faint': tint(glow.dark, 0.16),
  } as CSSProperties;
}

/** Room kept under the desktop stage on a step: the heading's reserved height (STEP_HEAD_LG_PX) and the tallest dock
 *  (the Team step's fields), with the gaps between. Every step's stage is sized from it, so no step's dock moves the
 *  picture (onboarding.md "Behaviour", Motion). */
export const STEP_REST_LG_PX = 566;
/** Room kept under the stage off the steps (the welcome, the invitation, the finish: a heading and its actions). */
export const OPEN_REST_LG_PX = 330;
/** The heading block's reserved height on a desktop step: a one-line title and a two-line lede. */
export const STEP_HEAD_LG_PX = 145;
/** The smallest the stage is drawn: below it, the page scrolls rather than shrinking the picture to a thumbnail. */
const STAGE_MIN_SCALE = 0.72;

/** The desktop stage's scale for a window: its 1000 × 440 box made smaller when the window is narrow or short, never
 *  larger. It depends on the window and on whether the screen is a step, never on the step's own heights, so moving
 *  between steps keeps the picture's box still (no layout shift); it changes only on entering or leaving the steps. */
export function stageScale(width: number, height: number, onStep: boolean): number {
  const rest = onStep ? STEP_REST_LG_PX : OPEN_REST_LG_PX;
  return Math.max(
    STAGE_MIN_SCALE,
    Math.min(1, (width - 64) / 1000, (height - HEADER_LG_PX - rest) / 440),
  );
}

export function useStageScale(onStep: boolean): number {
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useEffect(() => {
    const fit = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);
  return size ? stageScale(size.w, size.h, onStep) : 1;
}

/** How far the on-screen keyboard covers the bottom of the page, so the phone's action bar rides above it. */
export function useKeyboardInset(): number {
  const [inset, setInset] = useState(0);
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const measure = () =>
      setInset(Math.max(0, Math.round(window.innerHeight - vv.height - vv.offsetTop)));
    vv.addEventListener('resize', measure);
    vv.addEventListener('scroll', measure);
    return () => {
      vv.removeEventListener('resize', measure);
      vv.removeEventListener('scroll', measure);
    };
  }, []);
  return inset;
}

const REDUCE_QUERY = '(prefers-reduced-motion: reduce)';
function subscribeReducedMotion(change: () => void): () => void {
  const query = window.matchMedia(REDUCE_QUERY);
  query.addEventListener('change', change);
  return () => query.removeEventListener('change', change);
}

export function useReducedMotionQuery(): boolean {
  return useSyncExternalStore(
    subscribeReducedMotion,
    () => window.matchMedia(REDUCE_QUERY).matches,
    () => false,
  );
}

export const ARROW = <ArrowIcon size={17} strokeWidth={2.2} />;

export function Loading() {
  return (
    <div role="status" className="flex flex-1 flex-col items-center justify-center gap-6 px-6">
      <span className="wl-rise">
        <Prism app={null} size={96} />
      </span>
      <span className={`text-[15px] font-semibold ${MUTED}`}>Lighting up your workspace…</span>
      <span
        aria-hidden
        className="h-1 w-40 overflow-hidden rounded-full bg-slate-900/10 dark:bg-white/10"
      >
        <span className="wl-bar block h-full w-2/5 rounded-full bg-slate-900/50 dark:bg-white/60" />
      </span>
    </div>
  );
}
