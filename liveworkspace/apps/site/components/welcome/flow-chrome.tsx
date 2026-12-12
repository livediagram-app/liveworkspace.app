'use client';

// The welcome's chrome (liveworkspace/docs/specs/003-accounts/onboarding.md "Layout"): each step's lede, the stage's
// backdrop and scale, the keyboard's inset for the phone's action bar, reduced motion and the loading screen.
// WelcomeFlow.tsx lays them out.
import { useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { MOTION_MS } from '@liveworkspace/style-guards/motion';
import { SCREEN_APP, type Screen } from './flow-model';
import { ArrowIcon } from './icons';
import { appGlow, Prism, tint } from './stage-parts';
import { MUTED } from './ui';

/** The welcome's ledes, under each heading. */
export const LEDES: Record<Exclude<Screen, 'welcome' | 'invited' | 'finish'>, string> = {
  you: 'Your name and colour travel with your cursor, comments and avatar into every app.',
  team: 'A team shares everything it makes. Name it, invite who you work with, or skip and work solo.',
  connect: 'Each one is optional. Connect them now, or any time from Settings.',
  ai: 'Ask, summarise and draft in every app. Use ours, or bring a key from your own provider.',
  tools:
    'One MCP connection for Claude or any assistant, one CLI for your shell. Same account, every app.',
  start: 'Pick a starting point, it opens the moment you finish.',
};

/** The phone's fixed action bar, without the home bar's inset: 12 px above and below a 48 px button, and its 1 px top
 *  border. The step's content is padded by it so nothing hides under the bar. */
export const PHONE_BAR_PX = 73;

/** The top bar's height from `lg`: the logo and Finish later, nothing between. */
export const HEADER_LG_PX = 80;

/** How long the finish waits before opening the chosen start. */
export const FINISH_OPENS_MS = 2000;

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

/** The desktop stage's scale: its 1000 × 440 box made smaller when the window is narrow or the heading and dock under
 *  it (`rest`, measured) leave it less room, never larger. A change of the heights under it (a step's, as they ease)
 *  is read once they have settled, `long` after the last, so the picture eases to its new size once rather than
 *  being worked out again every frame. */
export function useStageScale(rest: React.RefObject<HTMLDivElement | null>): number {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    let settle: ReturnType<typeof setTimeout> | undefined;
    const later = () => {
      clearTimeout(settle);
      settle = setTimeout(fit, MOTION_MS.long);
    };
    const fit = () => {
      const under = rest.current?.offsetHeight ?? 360;
      setScale(
        // Never below 0.72: a tall dock (the Team step with invitations) lets the page scroll rather than shrink
        // the picture to a thumbnail.
        Math.max(
          0.72,
          Math.min(
            1,
            (window.innerWidth - 64) / 1000,
            (window.innerHeight - HEADER_LG_PX - under - 28) / 440,
          ),
        ),
      );
    };
    fit();
    window.addEventListener('resize', fit);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(later);
    if (rest.current) observer?.observe(rest.current);
    return () => {
      window.removeEventListener('resize', fit);
      observer?.disconnect();
      clearTimeout(settle);
    };
  }, [rest]);
  return scale;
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
