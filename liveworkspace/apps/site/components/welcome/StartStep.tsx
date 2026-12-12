'use client';

// Step 6, Start (liveworkspace/docs/specs/003-accounts/onboarding.md "The flow"): each app with its own picture and a
// starting point (one of its kinds on Home's hero, WORK_KINDS, made from its template at once), the chosen one opened
// when the flow finishes; and
// under it, Or bring work in: Notion, Confluence and a Markdown folder into liveknowledge, draw.io into livediagram.
import type { CSSProperties } from 'react';
import { BRAND_APPS, type BrandApp, type BrandStep } from '@liveworkspace/brand';
import {
  WORK_KINDS,
  workKindMakeQuery,
  workKindQuery,
  type WorkKind,
} from '@liveworkspace/explorer/work-kinds';
import { safeDestination } from './destinations';
import { useArtItems, useStep } from './flow-context';
import { START_KINDS } from './art';
import { WELCOME_APPS } from './stage-parts';
import { INK, MUTED, FAINT } from './ui';
import { useEffect, useId } from 'react';

const VIEW = { w: 160, h: 100 } as const;
const BOX = { x: 16, y: 12, w: 128, h: 76 } as const;
const STEPS: readonly BrandStep[] = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];

const ramp = (app: BrandApp) =>
  Object.fromEntries(STEPS.map((s) => [`--wk-${s}`, BRAND_APPS[app].ramp[s]])) as CSSProperties;

/** The app's starting point: its kind named on the Start step, found in Home's hero table. */
export function startKind(app: BrandApp): WorkKind {
  const kinds = WORK_KINDS[app];
  return kinds.find((k) => k.id === START_KINDS[app].kind) ?? kinds[0]!;
}

/** Where Open <template> goes: the app's New route making the kind's template (or liveknowledge's structure) at once,
 *  the link each app's own explorer-work-kinds test reads with its /new. A kind with nothing to make opens its start. */
export function startQuery(app: BrandApp): string {
  const kind = startKind(app);
  return workKindMakeQuery(kind) ?? workKindQuery(kind);
}

/** Or bring work in: each source, the app it lands in and the query its door takes. */
export const IMPORT_SOURCES = [
  { id: 'notion', label: 'Notion', app: 'liveknowledge' },
  { id: 'confluence', label: 'Confluence', app: 'liveknowledge' },
  { id: 'markdown', label: 'Markdown folder', app: 'liveknowledge' },
  { id: 'drawio', label: 'draw.io', app: 'livediagram' },
] as const satisfies readonly { id: string; label: string; app: BrandApp }[];

export type StartProps = {
  app: BrandApp;
  onPick: (app: BrandApp) => void;
  /** Where an import source opens (the app's own import page or start). */
  importHref: (source: (typeof IMPORT_SOURCES)[number]) => string | null;
};

export function StartStep({ app, onPick, importHref }: StartProps) {
  const { setArt } = useStep();
  const groupId = useId();
  useEffect(() => {
    setArt({ start: { app, label: START_KINDS[app].label } });
  }, [setArt, app]);
  // The picture's prisms pick, as the tiles do.
  useArtItems(
    Object.fromEntries(
      WELCOME_APPS.map((a) => [
        a,
        {
          label: `Choose ${START_KINDS[a].label} in ${a}`,
          pressed: a === app,
          run: () => onPick(a),
        },
      ]),
    ),
  );

  return (
    <div className="flex flex-col gap-5">
      <div>
        <span id={groupId} className="sr-only">
          What to start with
        </span>
        <div
          role="radiogroup"
          aria-labelledby={groupId}
          className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6"
        >
          {WELCOME_APPS.map((a) => {
            const kind = startKind(a);
            const picked = a === app;
            return (
              <button
                key={a}
                type="button"
                role="radio"
                aria-checked={picked}
                aria-label={`${START_KINDS[a].label} in ${a}`}
                onClick={() => onPick(a)}
                style={ramp(a)}
                className={`relative flex flex-col gap-1.5 rounded-2xl p-1.5 pb-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:focus-visible:outline-sky-300 ${
                  picked
                    ? 'bg-white ring-2 ring-[color:var(--wk-500)] dark:bg-white/[0.08]'
                    : 'bg-white/60 ring-1 ring-slate-900/10 hover:bg-white dark:bg-white/[0.03] dark:ring-white/10 dark:hover:bg-white/[0.07]'
                }`}
              >
                <svg
                  viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
                  aria-hidden="true"
                  focusable="false"
                  className="lw-work-art block h-auto w-full rounded-xl"
                >
                  <rect width={VIEW.w} height={VIEW.h} className="fill-brand-50" />
                  {kind.draw(BOX)}
                </svg>
                <span className="flex flex-col px-1">
                  <span className={`text-[13px] font-semibold leading-[18px] ${INK}`}>
                    {START_KINDS[a].label}
                  </span>
                  <span className={`text-xs leading-4 ${FAINT}`}>
                    <span className="opacity-80">live</span>
                    {BRAND_APPS[a].word}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between">
        <span className={`text-[13px] font-semibold ${MUTED}`}>Or bring work in</span>
        <ul className="flex flex-wrap gap-2">
          {IMPORT_SOURCES.map((source) => {
            const href = importHref(source);
            if (!href) return null;
            return (
              <li key={source.id}>
                <a
                  href={safeDestination(href)}
                  // A new tab: the welcome stays where it was (onboarding.md "Saved as you go").
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`relative inline-flex h-11 items-center rounded-full bg-white/75 px-3.5 text-[13px] font-semibold ring-1 ring-slate-900/10 hover:bg-white sm:h-9 dark:bg-white/[0.06] dark:ring-white/15 dark:hover:bg-white/[0.12] ${INK}`}
                >
                  <span className="text-optical-centre">
                    {source.label}
                    <span className="sr-only"> (opens in a new tab)</span>
                  </span>
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}
