'use client';

import { useCallback, useLayoutEffect, useSyncExternalStore } from 'react';
import { appList, inAppOrder, type AppId } from '@liveworkspace/help-registry';
import { AppMark } from './AppMarks';
import { LENS_ATTR, LENS_KEY } from './Lens';

// The lens's controls (liveworkspace/docs/specs/017-help/help-centre.md "One app at a time under All Apps"): the
// picker in an article's header under All Apps, and the app buttons on a box of notes. Both set one thing, the
// `data-lens` on <html>, and keep it for the next article; the page's styles do the rest.

const EVENT = 'help-lens';

function readLens(): AppId | null {
  return (document.documentElement.getAttribute(LENS_ATTR) as AppId | null) ?? null;
}

/** Chooses an app for every article (null: All), now and on the next page. */
export function setLens(app: AppId | null): void {
  const html = document.documentElement;
  if (app) html.setAttribute(LENS_ATTR, app);
  else html.removeAttribute(LENS_ATTR);
  try {
    if (app) localStorage.setItem(LENS_KEY, app);
    else localStorage.removeItem(LENS_KEY);
  } catch {
    // Storage refused (a private window): the choice holds for this page.
  }
  window.dispatchEvent(new Event(EVENT));
}

function subscribe(onChange: () => void): () => void {
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
}

/** The chosen app, kept in step with every control on the page. */
function useLens(): AppId | null {
  return useSyncExternalStore(subscribe, readLens, () => null);
}

const PILL =
  'inline-flex min-h-8 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold transition-colors duration-micro focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-400';
const PILL_OFF =
  'border-transparent text-(--hero-muted) hover:border-slate-300 hover:text-slate-900 dark:hover:border-slate-600 dark:hover:text-slate-100';
const PILL_ON =
  'border-slate-300 bg-white text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100';

/**
 * The Applies To row as a picker, for an article for several apps under All Apps: All and each app, the chosen one
 * pressed. On a page reached without a reload (the boot script ran for the first page only) it applies the kept
 * choice itself, before paint.
 */
export function LensPicker({ apps }: { apps: readonly AppId[] }) {
  const ordered = inAppOrder(apps);
  const lens = useLens();
  useLayoutEffect(() => {
    let kept: string | null = null;
    try {
      kept = localStorage.getItem(LENS_KEY);
    } catch {
      kept = null;
    }
    const html = document.documentElement;
    if (kept && (ordered as readonly string[]).includes(kept)) html.setAttribute(LENS_ATTR, kept);
    else html.removeAttribute(LENS_ATTR);
    window.dispatchEvent(new Event(EVENT));
    // Leaving the article: the next page sets its own.
    return () => html.removeAttribute(LENS_ATTR);
  }, [ordered.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps
  const shown = lens && ordered.includes(lens) ? lens : null;
  return (
    <div data-lens-picker="" className="flex flex-col items-start gap-1.5 md:items-end">
      <p
        id="lens-picker-label"
        className="text-[11px] font-semibold uppercase tracking-widest text-(--hero-muted)"
      >
        Applies To
      </p>
      <div role="group" aria-labelledby="lens-picker-label" className="flex flex-wrap gap-1">
        <button
          type="button"
          aria-pressed={shown === null}
          onClick={() => setLens(null)}
          className={`${PILL} ${shown === null ? PILL_ON : PILL_OFF}`}
        >
          All
        </button>
        {ordered.map((app) => (
          <button
            key={app}
            type="button"
            aria-pressed={shown === app}
            aria-label={`Show the ${app} version`}
            title={app}
            onClick={() => setLens(app)}
            className={`${PILL} px-1.5 ${shown === app ? PILL_ON : PILL_OFF}`}
          >
            <AppMark app={app} size={18} />
          </button>
        ))}
      </div>
      <p className="text-xs text-(--hero-muted)" aria-live="polite">
        {shown ? `Showing ${shown}` : appList(ordered)}
      </p>
    </div>
  );
}

/** An app button on a box of notes: choosing it chooses that app for the whole page, as the picker does. */
export function LensButton({
  apps,
  first,
  label,
}: {
  apps: readonly AppId[];
  first: boolean;
  label: string;
}) {
  const choose = useCallback(() => setLens(apps[0] ?? null), [apps]);
  return (
    <button
      type="button"
      onClick={choose}
      aria-label={`Show the ${appList(apps)} version of the whole page`}
      data-note-first={first ? '' : undefined}
      className={`${PILL} ${first ? 'border-(--note-border) bg-white/70 text-(--note-label) dark:border-(--note-border-dark) dark:bg-slate-900/60 dark:text-(--note-label-dark)' : 'border-transparent text-(--note-label) opacity-75 hover:opacity-100 dark:text-(--note-label-dark)'}`}
    >
      <span aria-hidden className="inline-flex items-center gap-1">
        {apps.map((a) => (
          <AppMark key={a} app={a} size={16} />
        ))}
      </span>
      <span className="uppercase tracking-widest">{label}</span>
    </button>
  );
}
