'use client';

// Step 6, Start (liveworkspace/docs/specs/003-accounts/onboarding.md "The flow"): with no app chosen, each app with its
// own picture and a starting point (one of its kinds on Home's hero, WORK_KINDS, made from its template at once); an
// app chosen (its tile, its pill or its prism in the picture), that app's top six templates from its own welcome
// manifest (its Popular list, then its blanks). The chosen start opens when the flow finishes. Under it, Or bring work
// in: Notion, Confluence and a Markdown folder into liveknowledge, draw.io into livediagram.
import type { CSSProperties } from 'react';
import { BRAND_APPS, type BrandApp, type BrandStep } from '@liveworkspace/brand';
import {
  WORK_KINDS,
  workKindMakeQuery,
  workKindQuery,
  type WorkKind,
} from '@liveworkspace/explorer/work-kinds';
import { possessive } from '@liveworkspace/sites';
import { safeDestination } from './destinations';
import { useArtItems, useStep } from './flow-context';
import { START_KINDS } from './art';
import { WELCOME_APPS } from './stage-parts';
import { INK, MUTED, FAINT } from './ui';
import { useEffect, useId, useState } from 'react';
import { Spinner, usePageRestore } from '@liveworkspace/ui';
import type { WelcomeStart } from '@liveworkspace/explorer';
import { loadWelcome } from '@/lib/explorer/welcome';
import { ONBOARDING_TELEMETRY } from '@/lib/explorer/telemetry';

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
  { id: 'markdown', label: 'Markdown Folder', app: 'liveknowledge' },
  { id: 'drawio', label: 'draw.io', app: 'livediagram' },
] as const satisfies readonly { id: string; label: string; app: BrandApp }[];

export type StartTemplate = { name: string; href: string };

/** How many of an app's templates the step shows once the app is chosen. */
export const START_TEMPLATES_SHOWN = 10;

export type StartProps = {
  /** The app of the chosen start. */
  app: BrandApp;
  /** The chosen template, or null for the app's own starting point (its tile with no app chosen). */
  template: StartTemplate | null;
  onPick: (app: BrandApp, template: StartTemplate | null) => void;
  /** The app whose templates show, or null for one from each app. */
  filter: BrandApp | null;
  onFilter: (app: BrandApp | null) => void;
  /** Opens an app's every template: a new item on its start-with screen (leaves the welcome, Start done). */
  onAllTemplates: (href: string) => void;
  /** Where an import source opens (the app's own import page or start). */
  importHref: (source: (typeof IMPORT_SOURCES)[number]) => string | null;
};

// An SVG drawn as an image needs its namespace, which markup rendered by React leaves out.
const svgDataUri = (svg: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    svg.includes('xmlns=')
      ? svg
      : svg.replace(/^<svg\b/, '<svg xmlns="http://www.w3.org/2000/svg"'),
  )}`;

/** The Blank each app leads with: its manifest's first, except where the owner chose another (2026-12-12). */
const LEAD_BLANK: Partial<Record<BrandApp, string>> = { livedocuments: 'Blank Slide Deck' };
const blankOf = (app: BrandApp, blanks: readonly WelcomeStart[]) =>
  blanks.find((b) => b.name === LEAD_BLANK[app]) ?? blanks[0];

/** An app's six (owner, 2026-12-12): its own Blank first (Blank Diagram, Blank Plan, Blank Slide Deck…), then its
 *  Popular templates; and where all its templates are (its New, opening on its start-with screen). Null while loading. */
type AppStarts = { app: BrandApp; starts: WelcomeStart[]; allTemplatesHref: string | null };
function useAppStarts(app: BrandApp | null): AppStarts | null {
  const [loaded, setLoaded] = useState<AppStarts | null>(null);
  useEffect(() => {
    if (!app) return;
    let live = true;
    void loadWelcome(app).then((manifest) => {
      if (!live) return;
      const blank = blankOf(app, manifest?.blanks ?? []);
      const popular = (manifest?.popular ?? []).filter((p) => p.href !== blank?.href);
      const starts = [...(blank ? [blank] : []), ...popular].slice(0, START_TEMPLATES_SHOWN - 1);
      setLoaded({ app, starts, allTemplatesHref: manifest?.allTemplatesHref ?? null });
    });
    return () => {
      live = false;
    };
  }, [app]);
  return app && loaded?.app === app ? loaded : null;
}

/** With no app chosen: each app's top two, as two rows of one from each app (owner, 2026-12-12). Null while loading. */
export const START_PER_APP_ALL = 2;
function useAllStarts(on: boolean): { app: BrandApp; start: WelcomeStart }[] | null {
  const [loaded, setLoaded] = useState<{ app: BrandApp; start: WelcomeStart }[] | null>(null);
  useEffect(() => {
    if (!on || loaded) return;
    let live = true;
    void Promise.all(
      WELCOME_APPS.map(async (app) => {
        const manifest = await loadWelcome(app);
        const blank = blankOf(app, manifest?.blanks ?? []);
        return { app, blank, popular: manifest?.popular.find((p) => p.href !== blank?.href) };
      }),
    ).then((each) => {
      if (!live) return;
      // Two rows: each app's own Blank, then each app's most popular template.
      const rows: { app: BrandApp; start: WelcomeStart }[] = [];
      for (const { app, blank } of each) if (blank) rows.push({ app, start: blank });
      for (const { app, popular } of each) if (popular) rows.push({ app, start: popular });
      setLoaded(rows);
    });
    return () => {
      live = false;
    };
  }, [on, loaded]);
  return loaded;
}

const TILE =
  'relative flex flex-col gap-1.5 rounded-2xl p-1.5 pb-2.5 text-left transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-600 dark:focus-visible:outline-sky-300';
const TILE_ON = 'bg-white ring-2 ring-[color:var(--wk-500)] dark:bg-white/[0.08]';
const TILE_OFF =
  'bg-white/60 ring-1 ring-slate-900/10 hover:bg-white dark:bg-white/[0.03] dark:ring-white/10 dark:hover:bg-white/[0.07]';

export function StartStep({
  app,
  template,
  onPick,
  filter,
  onFilter,
  onAllTemplates,
  importHref,
}: StartProps) {
  const { setArt } = useStep();
  const groupId = useId();
  const starts = useAppStarts(filter);
  // All Templates leaves for another page: its arrow turns to a spinner until it does (owner, 2026-12-12).
  const [leavingFor, setLeavingFor] = useState(false);
  // Back from it brings the page as it was left: the tile is let go (busy-buttons.md).
  usePageRestore(() => setLeavingFor(false));
  const everyApp = useAllStarts(filter === null);
  const label = template?.name ?? START_KINDS[app].label;
  useEffect(() => {
    setArt({ start: { app, label, focus: filter } });
  }, [setArt, app, label, filter]);
  // The apps are chosen at the top, in the picture (owner, 2026-12-12): none by default, one at a time; pressing the
  // chosen one again shows every app's again. Choosing never picks a template: the person does.
  const choose = (a: BrandApp | null) => onFilter(a);
  useArtItems(
    Object.fromEntries(
      WELCOME_APPS.map((a) => [
        a,
        {
          label: a === filter ? `Show every app's templates` : `Show ${possessive(a)} templates`,
          pressed: a === filter,
          run: () => choose(a === filter ? null : a),
        },
      ]),
    ),
  );
  // Tiles: one app's six, or two of each app's.
  const tiles: { app: BrandApp; start: WelcomeStart }[] | null =
    filter === null
      ? everyApp
      : starts
        ? starts.starts.map((start) => ({ app: filter, start }))
        : null;
  const shownCount =
    filter === null ? WELCOME_APPS.length * START_PER_APP_ALL : START_TEMPLATES_SHOWN;
  // Bring Work In follows the chosen app (owner, 2026-12-12): only its own sources, none when it has none.
  const sources = IMPORT_SOURCES.filter((source) => filter === null || source.app === filter);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        {/* One app's top six, drilled into from its tile or its prism in the picture; back to one from each here. */}
        {filter !== null ? (
          <button
            type="button"
            onClick={() => choose(null)}
            className={`inline-flex w-fit cursor-pointer items-center gap-1.5 text-[13px] font-semibold ${MUTED} hover:underline`}
          >
            <svg viewBox="0 0 12 12" className="size-3" aria-hidden fill="none">
              <path
                d="M7.5 3 4.5 6l3 3"
                stroke="currentColor"
                strokeWidth={1.6}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            All Apps
          </button>
        ) : null}
        <span id={groupId} className="sr-only">
          What to start with
        </span>
        <div
          key={filter ?? 'all'}
          role="radiogroup"
          aria-labelledby={groupId}
          aria-busy={tiles === null || undefined}
          // One app: five larger tiles a row, two rows (owner, 2026-12-12). Every app: a column each, Blank over Popular.
          className={`animate-fade-in grid grid-cols-2 gap-2 sm:grid-cols-3 ${filter === null ? 'lg:grid-cols-6' : 'lg:grid-cols-5'}`}
        >
          {tiles === null
            ? Array.from({ length: shownCount }, (_, i) => (
                <span
                  key={i}
                  aria-hidden
                  className="h-[104px] animate-pulse rounded-2xl bg-white/50 ring-1 ring-slate-900/5 dark:bg-white/[0.04] dark:ring-white/10"
                />
              ))
            : tiles.map(({ app: a, start }) => {
                const picked = app === a && template?.href === start.href;
                return (
                  <button
                    key={`${a}:${start.id}`}
                    type="button"
                    role="radio"
                    aria-checked={picked}
                    onClick={() => onPick(a, { name: start.name, href: start.href })}
                    style={ramp(a)}
                    className={`${TILE} ${picked ? TILE_ON : TILE_OFF}`}
                  >
                    <span className="flex h-20 w-full items-center justify-center overflow-hidden rounded-xl bg-[color:var(--wk-50)] p-1.5 dark:bg-white/[0.04]">
                      {start.svg ? (
                        <img
                          alt=""
                          src={svgDataUri(start.svg)}
                          className="h-full w-auto max-w-full object-contain"
                          draggable={false}
                        />
                      ) : null}
                    </span>
                    <span className="flex min-w-0 flex-col px-1">
                      <span className={`truncate text-[13px] font-semibold leading-[18px] ${INK}`}>
                        {start.name}
                      </span>
                      {/* Two lines, so a template's description reads in full rather than cut off. */}
                      <span className={`line-clamp-2 min-h-8 text-xs leading-4 ${FAINT}`}>
                        {filter === null ? a : (start.description ?? a)}
                      </span>
                    </span>
                  </button>
                );
              })}
          {filter !== null && starts?.allTemplatesHref ? (
            // The tenth tile (owner, 2026-12-12): the app's every template, its previews fanned behind an arrow.
            <button
              type="button"
              disabled={leavingFor}
              aria-busy={leavingFor || undefined}
              onClick={() => {
                setLeavingFor(true);
                onAllTemplates(starts.allTemplatesHref!);
              }}
              style={ramp(filter)}
              className={`${TILE} group cursor-pointer bg-[color:var(--wk-50)]/60 border border-dashed border-[color:var(--wk-300)] hover:border-[color:var(--wk-500)] hover:bg-white dark:border-white/20 dark:bg-white/[0.03] dark:hover:bg-white/[0.07]`}
            >
              <span className="relative flex h-20 w-full items-center justify-center overflow-hidden rounded-xl">
                {starts.starts.slice(1, 4).map((s, i) => (
                  <span
                    key={s.id}
                    aria-hidden
                    className="absolute flex h-14 w-20 items-center justify-center overflow-hidden rounded-lg bg-white p-1 shadow-sm ring-1 ring-slate-900/10 transition-transform duration-200 dark:bg-slate-800 dark:ring-white/10"
                    style={{
                      transform: `translateX(${(i - 1) * 22}px) rotate(${(i - 1) * 8}deg)`,
                      zIndex: i === 1 ? 2 : 1,
                    }}
                  >
                    {s.svg ? (
                      <img
                        alt=""
                        src={svgDataUri(s.svg)}
                        className="h-full w-auto object-contain"
                        draggable={false}
                      />
                    ) : null}
                  </span>
                ))}
                <span
                  aria-hidden
                  className="absolute z-10 flex size-8 items-center justify-center rounded-full bg-[color:var(--wk-600)] text-white shadow-md transition-transform duration-150 group-hover:scale-110"
                >
                  {leavingFor ? (
                    <Spinner size={16} />
                  ) : (
                    <svg viewBox="0 0 16 16" className="size-4" fill="none">
                      <path
                        d="M3.5 8h9m-3.5-3.5L12.5 8 9 11.5"
                        stroke="currentColor"
                        strokeWidth={1.8}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  )}
                </span>
              </span>
              <span className="flex min-w-0 flex-col px-1">
                <span className={`truncate text-[13px] font-semibold leading-[18px] ${INK}`}>
                  All Templates
                </span>
                <span className={`line-clamp-2 min-h-8 text-xs leading-4 ${FAINT}`}>
                  Browse every {filter} template
                </span>
              </span>
            </button>
          ) : null}
        </div>
      </div>
      {sources.length > 0 ? (
        // One panel (owner, 2026-12-12): the label sits right beside its sources, not across the page from them.
        <div className="flex flex-col gap-3 rounded-2xl bg-white/50 p-3 ring-1 ring-slate-900/10 sm:flex-row sm:items-center dark:bg-white/[0.03] dark:ring-white/10">
          <span className="flex items-center gap-2.5 sm:pr-1">
            <span
              aria-hidden
              className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-slate-900/5 dark:bg-white/[0.07]"
            >
              <svg viewBox="0 0 16 16" className={`size-4 ${MUTED}`} fill="none">
                <path
                  d="M8 2.5v7m-3-3 3 3 3-3M3 11v1.5A1.5 1.5 0 0 0 4.5 14h7a1.5 1.5 0 0 0 1.5-1.5V11"
                  stroke="currentColor"
                  strokeWidth={1.6}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="flex flex-col">
              <span className={`text-[13px] font-semibold leading-[18px] ${INK}`}>
                Or Bring Work In
              </span>
              <span className={`text-xs leading-4 ${FAINT}`}>Import from where it lives now</span>
            </span>
          </span>
          <ul className="flex flex-wrap gap-2">
            {sources.map((source) => {
              const href = importHref(source);
              if (!href) return null;
              return (
                <li key={source.id}>
                  <a
                    href={safeDestination(href)}
                    // A new tab: the welcome stays where it was (onboarding.md "Saved as you go").
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => ONBOARDING_TELEMETRY.pick('Start.Import')}
                    className={`relative inline-flex h-11 items-center rounded-full bg-white/75 px-3.5 text-[13px] font-semibold ring-1 ring-slate-900/10 hover:bg-white sm:h-9 dark:bg-white/[0.06] dark:ring-white/15 dark:hover:bg-white/[0.12] ${INK}`}
                  >
                    <span className="text-optical-centre">
                      {source.label}
                      <span className="sr-only"> (opens in a new tab)</span>
                    </span>
                    <svg
                      viewBox="0 0 12 12"
                      className={`ml-1.5 size-3 ${FAINT}`}
                      aria-hidden
                      fill="none"
                    >
                      <path
                        d="M4 8 8 4M4.5 4H8v3.5"
                        stroke="currentColor"
                        strokeWidth={1.5}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </a>
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </div>
  );
}
