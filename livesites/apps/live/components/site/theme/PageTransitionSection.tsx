'use client';
// Page Transitions (docs/specs/030-site/theme-studio.md "Page Transitions"): how a page gives way to the next. Eight
// tiles, each a small live picture of two pages in the site's palette playing that transition (the header held
// still, as on the published page) while the pointer is over it and once when it is pressed, then the speed, which
// opens under the tiles once a transition is chosen. Nothing plays under reduced motion.
import { useEffect, useRef, type CSSProperties } from 'react';
import { SegmentedToggle } from '@livesites/ui';
import {
  PAGE_TRANSITIONS,
  PAGE_TRANSITION_HINTS,
  PAGE_TRANSITION_LABELS,
  TRANSITION_SPEEDS,
  TRANSITION_SPEED_LABELS,
  pageTransitionPlan,
  setTransition,
  webAnimation,
  type PageTransition,
  type SiteTheme,
  type TransitionHalf,
  type TransitionSpeed,
} from '@livesites/design/site';
import { prefersReducedMotion } from '@liveworkspace/workbench/lib/motion-preference';
import { track } from '@/lib/telemetry';

const SPEED_HINTS: Record<TransitionSpeed, string> = {
  quick: 'Brisk, for a site people move through fast',
  standard: 'Smooth and unhurried',
  slow: 'Slow and deliberate, for a calm or editorial site',
};

/** A tile's picture is about a fifth of a page's width: its drifts are drawn at that scale. */
const TILE_SCALE = 0.25;
/** The pause between two plays while the pointer stays on a tile, ms. */
const LOOP_REST = 700;

const scalePx = (v: string | undefined) =>
  v?.replace(/(-?\d+(?:\.\d+)?)px/g, (_, n: string) => `${Number(n) * TILE_SCALE}px`);

/** A half's keyframes and timing at the tile's scale. */
function tileAnimation(h: TransitionHalf) {
  const { keyframes, options } = webAnimation(h);
  return {
    keyframes: keyframes.map((k) => ({
      ...k,
      transform: scalePx(k.transform),
    })),
    options,
  };
}

export function PageTransitionSection({
  theme,
  setTheme,
}: {
  theme: SiteTheme;
  setTheme: (fn: (t: SiteTheme) => SiteTheme) => void;
}) {
  const current = theme.transition ?? 'none';
  const speed = theme.transitionSpeed ?? 'standard';
  const moving = current !== 'none';
  return (
    <div className="space-y-3">
      <div
        role="radiogroup"
        aria-label="Page Transition"
        className="grid grid-cols-2 gap-2 sm:grid-cols-4"
        data-page-transitions=""
      >
        {PAGE_TRANSITIONS.map((t) => (
          <TransitionTile
            key={t}
            transition={t}
            speed={speed}
            theme={theme}
            on={t === current}
            onPick={() => {
              if (t === current) return;
              setTheme((th) => setTransition(th, { transition: t }));
              track('Theme', 'Changed', 'SiteTransition');
            }}
          />
        ))}
      </div>
      {/* The speed opens under the tiles once a transition is chosen: None has nothing to time. */}
      <div
        className={`grid transition-[grid-template-rows,opacity] duration-200 ease-out motion-reduce:transition-none ${moving ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'}`}
        aria-hidden={!moving}
        inert={!moving}
      >
        <div className="overflow-hidden">
          <SegmentedToggle
            label="Speed"
            fill
            value={speed}
            onChange={(transitionSpeed) => {
              setTheme((th) => setTransition(th, { transitionSpeed }));
              track('Theme', 'Changed', 'SiteTransitionSpeed');
            }}
            options={TRANSITION_SPEEDS.map((s) => ({
              value: s,
              label: TRANSITION_SPEED_LABELS[s],
              description: SPEED_HINTS[s],
            }))}
          />
        </div>
      </div>
      <p className="text-[11px] text-slate-500 dark:text-slate-400">
        Plays when visitors follow a link to another page, in Preview, and on the canvas when you
        change page. Pages change at once for anyone who has asked their device for less motion.
      </p>
    </div>
  );
}

/** One choice: its picture, playing on hover and once when pressed, and its name inside the tile. */
function TransitionTile({
  transition,
  speed,
  theme,
  on,
  onPick,
}: {
  transition: PageTransition;
  speed: TransitionSpeed;
  theme: SiteTheme;
  on: boolean;
  onPick: () => void;
}) {
  const pages = useRef<[HTMLSpanElement | null, HTMLSpanElement | null]>([null, null]);
  const shown = useRef(0);
  const loop = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hovered = useRef(false);
  const playing = useRef<Animation[]>([]);

  const stop = () => {
    if (loop.current) clearTimeout(loop.current);
    loop.current = null;
  };
  useEffect(() => stop, []);

  /** Moves the picture to its other page, as the transition does; again after a rest while hovered. */
  const play = () => {
    stop();
    const plan = pageTransitionPlan({ transition, transitionSpeed: speed }, 'forward');
    const from = pages.current[shown.current];
    const to = pages.current[1 - shown.current];
    if (!plan || !from || !to || prefersReducedMotion() || typeof to.animate !== 'function') return;
    for (const a of playing.current) a.cancel();
    shown.current = 1 - shown.current;
    // The page arriving is drawn over the one leaving, as on the published page.
    to.style.zIndex = '2';
    from.style.zIndex = '1';
    to.style.opacity = '1';
    const out = tileAnimation(plan.out);
    const enter = tileAnimation(plan.in);
    const a = from.animate(out.keyframes, out.options);
    const b = to.animate(enter.keyframes, enter.options);
    playing.current = [a, b];
    void Promise.all([a.finished, b.finished])
      .then(() => {
        from.style.opacity = '0';
        a.cancel();
        b.cancel();
        if (hovered.current) loop.current = setTimeout(play, LOOP_REST);
      })
      .catch(() => {
        // Cancelled by a newer play.
      });
  };

  const p = theme.palette;
  const page = (i: 0 | 1): CSSProperties => ({
    background: p.background,
    opacity: i === 0 ? 1 : 0,
  });
  return (
    <button
      type="button"
      role="radio"
      aria-checked={on}
      aria-label={`${PAGE_TRANSITION_LABELS[transition]}: ${PAGE_TRANSITION_HINTS[transition]}`}
      data-page-transition={transition}
      onClick={() => {
        onPick();
        play();
      }}
      onPointerEnter={() => {
        hovered.current = true;
        play();
      }}
      onPointerLeave={() => {
        hovered.current = false;
        stop();
      }}
      className={`flex cursor-pointer flex-col items-stretch gap-1.5 rounded-lg border p-1.5 text-xs font-medium transition-colors ${
        on
          ? 'border-brand-600 bg-brand-50 text-brand-900 dark:border-brand-400 dark:bg-brand-950 dark:text-brand-100'
          : 'border-slate-200 text-slate-600 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
      }`}
    >
      <span
        aria-hidden
        className="relative block h-14 w-full overflow-hidden rounded-md ring-1 ring-black/5 dark:ring-white/10"
        style={{ background: p.background }}
      >
        {/* Two pages under one header, which holds still. */}
        <span
          ref={(el) => {
            pages.current[0] = el;
          }}
          className="absolute inset-0 flex flex-col gap-1 px-2 pt-4"
          style={page(0)}
        >
          <span className="block h-1.5 w-3/4 rounded-full" style={{ background: p.text }} />
          <span className="block h-1 w-1/2 rounded-full" style={{ background: p.muted }} />
          <span className="mt-0.5 block h-2 w-6 rounded-sm" style={{ background: p.accent }} />
        </span>
        <span
          ref={(el) => {
            pages.current[1] = el;
          }}
          className="absolute inset-0 flex gap-1.5 px-2 pt-4"
          style={page(1)}
        >
          <span className="block h-7 w-2/5 rounded-sm" style={{ background: p.accent }} />
          <span className="flex flex-1 flex-col gap-1 pt-0.5">
            <span className="block h-1.5 w-full rounded-full" style={{ background: p.text }} />
            <span className="block h-1 w-3/4 rounded-full" style={{ background: p.muted }} />
            <span className="block h-1 w-2/3 rounded-full" style={{ background: p.muted }} />
          </span>
        </span>
        <span
          className="absolute inset-x-0 top-0 z-10 flex h-3 items-center gap-1 px-2"
          style={{ background: p.surface }}
        >
          <span className="block size-1.5 rounded-full" style={{ background: p.accent }} />
          <span className="ml-auto block h-0.5 w-6 rounded-full" style={{ background: p.muted }} />
        </span>
      </span>
      <span className="truncate text-center">{PAGE_TRANSITION_LABELS[transition]}</span>
    </button>
  );
}
