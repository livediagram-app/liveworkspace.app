// What the app makes, on Home's hero (liveworkspace/docs/specs/004-index/one-explorer.md "What you can make, on Home's hero"): a
// tile per kind of work (WORK_KINDS), each its picture over its name, in its own app's brand colours whatever the
// host's, so every app's set looks alike and the set in no app shows each app's in that app's colour. A tile opens the app's
// start on its kind's category, through the app's New route, before anything is made. Static SVG; nothing is fetched.

import { BRAND_APPS, type BrandStep } from '@liveworkspace/brand';
import { lucideChevronRight } from '@liveworkspace/icons/lucide';
import type { App } from '@liveworkspace/index-client';
import { APP_ITEMS } from '@liveworkspace/sites';
import { KitMarks, kitsUrl } from '../kits';
import type { CSSProperties } from 'react';
import { siteOf } from '../words';
import {
  WORK_ART_LINK,
  WORK_CHEVRON,
  WORK_LINK,
  WORK_KINDS_PER_APP,
  WORK_SURFACE,
  workKindQuery,
  workTiles,
  type WorkTile,
} from './work-kinds';
import { lucideGlyph, Tooltip } from '@liveworkspace/ui';

/** Where a tile opens: the app's New route with its start query (`category=boards`, workKindQuery), or null for no
 *  link. */
export type StartHref = (app: App, query: string) => string | null;

const WORK_KINDS_COPY = {
  heading: 'What you can make',
  /** The heading row's note when other apps fill the set (Work Tracker 1831). */
  extras: (n: number) => `+${n} from other apps`,
  kits: 'Start a Project',
  kitsLine: 'Connected files across many apps',
} as const;

const ChevronGlyph = lucideGlyph(lucideChevronRight, 16);

export { kitsUrl };

const HEADING_ID = 'explorer-home-work-kinds';

// The picture's frame, in SVG units: the paper sits in the box, on a wash of the app's palest tint.
const VIEW = { w: 160, h: 100 } as const;
const BOX = { x: 16, y: 12, w: 128, h: 76 } as const;

// The app's ramp as the tile's own variables; explorer.css `.lw-work-art` maps them onto `--color-brand-*` (and turns
// the picture for dark), so the pictures' `brand` classes draw in this app's colours on any host.
const STEPS: readonly BrandStep[] = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900];
const rampVars = new Map<App, CSSProperties>();
function rampOf(app: App): CSSProperties {
  let vars = rampVars.get(app);
  if (!vars) {
    const ramp = BRAND_APPS[app].ramp;
    vars = Object.fromEntries(STEPS.map((s) => [`--wk-${s}`, ramp[s]])) as CSSProperties;
    rampVars.set(app, vars);
  }
  return vars;
}

/** The app's New route with the start query: the host app's on this origin, another app's on that app's own site (as an
 *  editor opens another app's items there). */
export const defaultStartHref =
  (host: App): StartHref =>
  (app, query) =>
    `${app === host ? '' : siteOf(app).url}${APP_ITEMS[app].newPath}?${query}`;

// A one-word name too long for the narrowest tile breaks where its words meet, never mid-word ("Knowledgeba/se" at
// 450px, Work Tracker 1831 verifier; "Whiteboar/d" on an iPad, Work Tracker 2201). `<wbr>` keeps the text and accessible
// name whole. work-kind-names.test.tsx finds every name that needs its break here.
const WORD_BREAKS: Readonly<Record<string, readonly [string, string]>> = {
  Knowledgebase: ['Knowledge', 'base'],
  Whiteboard: ['White', 'board'],
  Infographic: ['Info', 'graphic'],
};

function LabelText({ label }: { label: string }) {
  const parts = WORD_BREAKS[label];
  return parts ? (
    <>
      {parts[0]}
      <wbr />
      {parts[1]}
    </>
  ) : (
    label
  );
}

// Sized by the hero's own width (its `@container`), never the window's, as the sidebar takes its share of that: under
// 29rem of hero (a phone, a tablet beside the sidebar) the tiles keep a phone's spacing and 11px names.
const TILE = `flex h-full min-w-0 flex-col gap-1.5 rounded-xl p-1 pb-2 @min-[29rem]:gap-2 @min-[29rem]:rounded-2xl @min-[29rem]:p-1.5 @min-[29rem]:pb-2.5 ${WORK_SURFACE}`;

function Tile({
  tile,
  mixed,
  small,
  href,
}: {
  tile: WorkTile;
  /** The set holds more than one app's tiles: the name says which app each opens in. */
  mixed: boolean;
  /** All's grid, three to a row: narrower tiles, smaller names on a phone. */
  small: boolean;
  href: string | null;
}) {
  const { app, kind, label } = tile;
  const name = mixed ? `New ${label} in ${siteOf(app).name}` : `New ${label}`;
  const body = (
    <>
      <svg
        viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
        aria-hidden="true"
        focusable="false"
        className={`lw-work-art block h-auto w-full rounded-lg @min-[29rem]:rounded-xl ${href ? WORK_ART_LINK : ''}`}
      >
        <rect width={VIEW.w} height={VIEW.h} className="fill-brand-50" />
        {kind.draw(BOX)}
      </svg>
      {/* Two lines held in a narrow hero, where a longer name wraps, so every app's tiles stand as tall. */}
      <span
        className={`min-h-8 break-words text-[11px] font-semibold leading-4 tracking-[-0.01em] text-slate-800 @min-[29rem]:min-h-0 @min-[29rem]:text-[13px] @min-[29rem]:leading-[18px] @min-[29rem]:tracking-normal dark:text-slate-100 ${small ? LABEL_ALL : '@min-[29rem]:px-0.5'}`}
      >
        <LabelText label={label} />
      </span>
    </>
  );
  const data = {
    'data-work-kind': kind.id,
    'data-work-app': app,
    ...(tile.extra ? { 'data-work-extra': '' } : {}),
  };
  return href ? (
    <Tooltip label={name} below>
      <a
        href={href}
        aria-label={name}
        style={rampOf(app)}
        className={`${TILE} ${WORK_LINK}`}
        {...data}
      >
        {body}
      </a>
    </Tooltip>
  ) : (
    <div role="img" aria-label={label} style={rampOf(app)} className={TILE} {...data}>
      {body}
    </div>
  );
}

// The set's grid: an app's four two by two in the hero's right column once the hero is 56rem wide (`@4xl`) and four across below it, a phone
// included, or two by two where four would be too narrow for a name (a 320px phone, a 640px window beside the sidebar; from
// `sm` the hero's own padding is wider, so it takes more); All's tiles three to a row at every width, so every tile keeps one size and spacing and a long name
// ("Knowledgebase") has room on a phone. The rows are six half-columns, each tile two of them. A last row of one is never
// left alone: Start a Project leaves its bar under the grid and takes the rest of that row beside it, a card as tall as the
// tiles (Thomas, 2026-12-29); a last row of two (All's eight, one per app since livemanage) stands centred.
// From 100rem the hero's column widens to 44rem: an app's four stand in one row, All's stay three to a row with
// room for "Knowledgebase" whole (six in a row broke it mid-word) (Work Tracker 1568).
const GRID = {
  app: 'grid-cols-4 gap-2 max-sm:@max-[21.25rem]:grid-cols-2 sm:@max-[24rem]:grid-cols-2 @4xl:grid-cols-2 @[100rem]:grid-cols-4',
  all: 'grid-cols-6 gap-1',
} as const;
/** All's tile: two of the row's six half-columns. */
const ALL_TILE = 'col-span-2';

/** All's last row: whether Start a Project fills it beside a lone tile, and where a row of two starts, centred. */
export function allLayout(count: number): { kitsInRow: boolean; startOf: (i: number) => string } {
  const last = count % 3;
  const first = count - last;
  return {
    kitsInRow: last === 1,
    startOf: (i) => (last === 2 && i === first ? 'col-start-2' : ''),
  };
}

// Beside the hero's words (a wide pane, the sidebar beside it) the six tiles are narrow again, so the names set small.
// The column keeps its 21rem however wide the hero runs (the pane's whole width on a wide monitor, Work Tracker 1568),
// so the names stay small there too: at 13px "Knowledgebase" broke mid-word.
const LABEL_ALL = 'text-center @4xl:text-[11px] @4xl:tracking-[-0.02em]';

/** A short bar under the tiles, their full width: a whole project across the apps in one press, to
 *  liveworkspace's Start a Project. The kit's apps' marks stacked as its icon, its name and line, and a chevron. */
function KitsBar({ card = false }: { card?: boolean }) {
  return (
    <a
      href={kitsUrl()}
      data-work-kits={card ? 'card' : ''}
      className={
        card
          ? `flex h-full min-w-0 flex-col justify-between gap-2 rounded-xl p-2.5 sm:rounded-2xl sm:p-3 ${WORK_SURFACE} ${WORK_LINK}`
          : `mt-1 flex min-h-11 items-center gap-2.5 rounded-xl py-1.5 pr-2 pl-2.5 sm:mt-3 sm:rounded-2xl ${WORK_SURFACE} ${WORK_LINK}`
      }
    >
      {card ? (
        <>
          <span className="flex items-center justify-between gap-2">
            <KitMarks ring="bg-white ring-white dark:bg-slate-800 dark:ring-slate-800" />
            <span aria-hidden data-work-chevron="" className={`shrink-0 ${WORK_CHEVRON}`}>
              <ChevronGlyph />
            </span>
          </span>
          <span className="flex min-w-0 flex-col gap-0.5 leading-tight">
            <span className="text-[13px] font-semibold text-slate-900 dark:text-white">
              {WORK_KINDS_COPY.kits}
            </span>
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              {WORK_KINDS_COPY.kitsLine}
            </span>
          </span>
        </>
      ) : (
        <>
          <KitMarks ring="bg-white ring-white dark:bg-slate-800 dark:ring-slate-800" />
          <span className="flex min-w-0 flex-1 flex-col leading-tight">
            <span className="text-[13px] font-semibold text-slate-900 dark:text-white">
              {WORK_KINDS_COPY.kits}
            </span>
            <span className="truncate text-[11px] text-slate-500 dark:text-slate-400">
              {WORK_KINDS_COPY.kitsLine}
            </span>
          </span>
          <span aria-hidden data-work-chevron="" className={`shrink-0 ${WORK_CHEVRON}`}>
            <ChevronGlyph />
          </span>
        </>
      )}
    </a>
  );
}

/** The hero's set (workTiles): the ticked apps' best blank options, or one per app on All Apps (GRID); Start a Project
 *  under either. `app` is the host's, whose New route a tile opens on this origin when there is no `startHref`. */
export function WorkKinds({
  app,
  apps,
  startHref,
}: {
  app: App;
  /** The header's Which apps: null for All Apps. */
  apps: readonly App[] | null;
  startHref?: StartHref;
}) {
  const hrefOf = startHref ?? defaultStartHref(app);
  const tiles = workTiles(apps);
  const small = tiles.length > WORK_KINDS_PER_APP;
  const mixed = new Set(tiles.map((t) => t.app)).size > 1;
  const extras = tiles.filter((t) => t.extra).length;
  const all = allLayout(tiles.length);
  return (
    <section
      aria-labelledby={HEADING_ID}
      data-work-kinds={apps === null ? 'all' : apps.length === 1 ? apps[0] : apps.join(',')}
    >
      {/* One line whether or not the note shows, so the tiles never move when the picked apps change. */}
      <div className="mb-2.5 flex items-baseline justify-between gap-2">
        <h2
          id={HEADING_ID}
          className="text-xs font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-slate-400"
        >
          {WORK_KINDS_COPY.heading}
        </h2>
        {extras > 0 && (
          <p data-work-extras="" className="truncate text-xs text-slate-500 dark:text-slate-400">
            {WORK_KINDS_COPY.extras(extras)}
          </p>
        )}
      </div>
      <ul className={`grid ${small ? GRID.all : GRID.app} @min-[29rem]:gap-3`}>
        {tiles.map((tile, i) => (
          <li
            key={`${tile.app}:${tile.kind.id}`}
            className={`min-w-0 ${small ? `${ALL_TILE} ${all.startOf(i)}` : ''}`}
          >
            <Tile
              tile={tile}
              mixed={mixed}
              small={small}
              href={hrefOf(tile.app, workKindQuery(tile.kind))}
            />
          </li>
        ))}
        {small && all.kitsInRow && (
          <li className="col-span-4 min-w-0">
            <KitsBar card />
          </li>
        )}
      </ul>
      {!(small && all.kitsInRow) && <KitsBar />}
    </section>
  );
}
