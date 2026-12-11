'use client';

// The welcome's chrome (liveworkspace/docs/specs/003-accounts/onboarding.md "Layout"): each step's lede, the stage's
// backdrop and scale, the keyboard's inset for the phone's action bar, reduced motion, the step bar and the loading
// screen. WelcomeFlow.tsx lays them out.
import { useEffect, useState, useSyncExternalStore, type CSSProperties } from 'react';
import { ONBOARDING_STEPS, type OnboardingState } from '@liveworkspace/settings/onboarding';
import { STEP_LABELS } from '@/lib/onboarding';
import { SCREEN_APP, stepIndex, STEP_APPS, type Screen } from './flow-model';
import { ArrowIcon } from './icons';
import { appGlow, Prism, tint } from './stage-parts';
import { INK, MUTED } from './ui';

/** The welcome's ledes, under each heading. */
export const LEDES: Record<Exclude<Screen, 'welcome' | 'invited' | 'finish'>, string> = {
  you: 'Your name and colour travel with your cursor, comments and avatar into every app.',
  team: 'A team shares everything it makes. Name it, invite who you work with, or skip and work solo.',
  connect: 'Each one is optional. Connect them now, or any time from Settings.',
  ai: 'Ask, summarise and draft in every app. Use ours, or bring a key from your own provider.',
  tools:
    'One MCP connection for Claude or any assistant, one CLI for your shell. Same account, every app.',
  start: 'Pick an app and a starting point. It opens the moment you finish.',
};

/** The phone's fixed action bar, without the home bar's inset: 12 px above and below a 48 px button, and its 1 px top
 *  border. The step's content is padded by it so nothing hides under the bar. */
export const PHONE_BAR_PX = 73;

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
 *  it (`rest`, measured) leave it less room, never larger. */
export function useStageScale(rest: React.RefObject<HTMLDivElement | null>): number {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const fit = () => {
      const under = rest.current?.offsetHeight ?? 360;
      setScale(
        Math.max(
          0.45,
          Math.min(
            1,
            (window.innerWidth - 64) / 1000,
            (window.innerHeight - 92 - under - 28) / 440,
          ),
        ),
      );
    };
    fit();
    window.addEventListener('resize', fit);
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
    if (rest.current) observer?.observe(rest.current);
    return () => {
      window.removeEventListener('resize', fit);
      observer?.disconnect();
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

export function StepBar({ screen, state }: { screen: Screen; state: OnboardingState }) {
  const current = stepIndex(screen);
  return (
    <ol aria-label="Setup steps" className="hidden items-center gap-2 lg:flex">
      {ONBOARDING_STEPS.map((step, i) => {
        const here = i === current;
        const done = state.done.includes(step);
        const skipped = state.skipped.includes(step);
        const said = here ? 'current step' : done ? 'done' : skipped ? 'skipped' : 'to do';
        return (
          <li
            key={step}
            aria-current={here ? 'step' : undefined}
            className="flex items-center gap-2"
          >
            {i > 0 ? (
              <span aria-hidden className="h-px w-[18px] bg-slate-900/15 dark:bg-white/15" />
            ) : null}
            <span
              className={`flex items-center gap-2 ${
                here ? '' : done ? 'opacity-100' : skipped ? 'opacity-35' : 'opacity-60'
              }`}
            >
              <Prism app={STEP_APPS[i] ?? null} size={here ? 22 : 16} />
              <span className={here ? `text-[13px] font-semibold ${INK}` : 'sr-only'}>
                {STEP_LABELS[step]}
                <span className="sr-only">, {said}</span>
              </span>
            </span>
          </li>
        );
      })}
    </ol>
  );
}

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

/** "Connect and Your AI", "You, Connect and Your AI". */
export function joinWords(words: readonly string[]): string {
  if (words.length <= 1) return words[0] ?? '';
  return `${words.slice(0, -1).join(', ')} and ${words.at(-1)}`;
}
