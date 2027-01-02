'use client';

// The orbit's one client part (liveworkspace/docs/specs/010-site/site.md "The front door"): which category shows, and the
// tabs that choose it. It moves on by itself until someone picks a tab, and waits while they point at it, focus inside
// it, press Pause, look at another tab or scroll past it; never with reduced motion. What each category draws comes from
// the server (HubArt).

import { BrandMark, useWhileSeen } from '@liveworkspace/brand';
import { PLATFORM_SITE } from '@liveworkspace/sites';
import { PREFERS_REDUCED_MOTION, useMediaQuery } from '@liveworkspace/ui';
import { TabBar, tabId, tabPanelId } from '@liveworkspace/ui/rail-list';
import { useEffect, useRef, useState, type FocusEvent, type ReactNode } from 'react';

/** How long each category shows before the next. */
export const HUB_TURN_MS = 4500;

const ID_BASE = 'hub';
const PAUSE = 'M3 2h2v8H3zM7 2h2v8H7z';
const PLAY = 'M3.5 1.8 10 6 3.5 10.2z';

export function HubStage({
  sets,
  cursor,
  children,
}: {
  sets: readonly { id: string; name: string; art: ReactNode }[];
  cursor: ReactNode;
  // The rings, behind everything.
  children: ReactNode;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(sets[0]?.id ?? '');
  const [moved, setMoved] = useState(false);
  // A tab was picked: it never moves by itself again.
  const [picked, setPicked] = useState(false);
  // The Pause button's.
  const [still, setStill] = useState(false);
  const [pointed, setPointed] = useState(false);
  const [focused, setFocused] = useState(false);
  const seen = useWhileSeen(ref, !picked);
  const reduced = useMediaQuery(PREFERS_REDUCED_MOTION);
  const turning = seen && !reduced && !still && !pointed && !focused && sets.length > 1;

  const show = (id: string) => {
    setShown(id);
    setMoved(true);
  };
  useEffect(() => {
    if (!turning) return;
    const timer = setTimeout(() => {
      const at = sets.findIndex(({ id }) => id === shown);
      setShown(sets[(at + 1) % sets.length]!.id);
      setMoved(true);
    }, HUB_TURN_MS);
    return () => clearTimeout(timer);
  }, [turning, shown, sets]);

  // Over the art or the tabs, and not the Pause button: pressing Play there has to start it.
  const pointing = {
    onPointerEnter: () => setPointed(true),
    onPointerLeave: () => setPointed(false),
    onPointerCancel: () => setPointed(false),
  };
  const focusing = {
    onFocus: (e: FocusEvent) => setFocused(e.target.matches(':focus-visible')),
    onBlur: () => setFocused(false),
  };

  return (
    <div
      ref={ref}
      data-hub-stage={shown}
      data-hub-moved={moved ? '' : undefined}
      data-hub-still={still ? '' : undefined}
      className="mx-auto w-full max-w-[330px] select-none sm:max-w-[440px] lg:max-w-[clamp(320px,100svh-21.5rem,440px)]"
    >
      <nav
        aria-label="The apps"
        className="relative aspect-square w-full"
        {...pointing}
        {...focusing}
      >
        {children}

        {sets.map(({ id, art }) => (
          <div
            key={id}
            role="tabpanel"
            id={tabPanelId(ID_BASE, id)}
            aria-labelledby={tabId(ID_BASE, id)}
            data-hub-set={id}
            data-on={id === shown ? '' : undefined}
            inert={id !== shown}
            className="lw-set absolute inset-0"
          >
            {art}
          </div>
        ))}
        {/* The hub, over the ends of the lines. */}
        <div aria-hidden className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2">
          <span className="lw-ping absolute inset-0 rounded-full border-2 border-slate-400/40 dark:border-slate-500/50" />
          <span className="relative flex size-[74px] items-center justify-center rounded-full border border-white/80 bg-gradient-to-b from-white to-slate-100 shadow-2xl shadow-slate-900/20 sm:size-[104px] dark:border-slate-700 dark:from-slate-800 dark:to-slate-900 dark:shadow-black/50">
            {/* Always open and turning, as the header's logo does under the pointer (site.md "The front door"). The
                prism's own layer, with layout and paint contained, so its frames repaint only this disc. */}
            <span
              data-hub-prism
              className="absolute inset-0 flex items-center justify-center [contain:layout_paint] will-change-transform"
            >
              <BrandMark
                app="livediagram"
                variant="full"
                loop={!still}
                accentColor={PLATFORM_SITE.accent}
                className="size-10 sm:size-15"
              />
            </span>
          </span>
        </div>
        {cursor}
      </nav>

      <div className="relative mx-auto mt-7 w-fit sm:mt-9">
        <div {...pointing} {...focusing}>
          <TabBar
            look="hero"
            label="App categories"
            idBase={ID_BASE}
            tabs={sets}
            value={shown}
            onChange={(id) => {
              setPicked(true);
              show(id);
            }}
          />
        </div>
        {picked || reduced ? null : (
          <button
            type="button"
            aria-label={still ? 'Play the Apps’ Animation' : 'Pause the Apps’ Animation'}
            onClick={() => setStill(!still)}
            className="absolute top-1/2 left-full flex size-11 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full text-slate-400 outline-none transition-colors duration-micro hover:text-slate-700 focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-inset active:text-slate-900 dark:text-slate-500 dark:hover:text-slate-200"
          >
            <svg viewBox="0 0 12 12" aria-hidden className="size-3.5" fill="currentColor">
              <path d={still ? PLAY : PAUSE} />
            </svg>
          </button>
        )}
      </div>
    </div>
  );
}
