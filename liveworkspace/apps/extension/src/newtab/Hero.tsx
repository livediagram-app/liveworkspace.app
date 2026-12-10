// The new tab's hero (extension.md "New tab"): the Explorer Home's band, over the backdrop the person picked, with the
// day, the greeting, the one box, and What you can make beside it. Static SVG and CSS; nothing is fetched to draw it.
import { BRAND_APPS, type BrandStep } from '@liveworkspace/brand';
import { heroHeadingFace } from '@liveworkspace/explorer/hero-theme';
import { workKindQuery, workTiles, type WorkTile } from '@liveworkspace/explorer/work-kinds';
import { lazy, Suspense, type CSSProperties } from 'react';
import { newItemUrl, type AppName } from '../shared/apps';
import { teamForNew, type Scope } from '../shared/scope';
import { AskBox } from './AskBox';
import { backdropApp, type Backdrop, type NewTabLayout } from './layout';
import { WorkspaceBackdrop } from './WorkspaceBackdrop';

/** The backdrop drawn: the new tab's own, or the Explorer's. */
// The Explorer's backdrops load only for someone who picked one (or opens Customise): most never leave Workspace.
const HeroBackdrop = lazy(() =>
  import('@liveworkspace/explorer/hero-backdrop').then((m) => ({ default: m.HeroBackdrop })),
);

export function BackdropOf({ kind }: { kind: Backdrop }) {
  if (kind === 'workspace') return <WorkspaceBackdrop />;
  return (
    <Suspense fallback={null}>
      <HeroBackdrop kind={kind} />
    </Suspense>
  );
}

const STEPS: readonly BrandStep[] = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];

/** An app's ramp as CSS variables named `${prefix}-<step>`: the theme's own `--color-brand-*`, set on the hero (or a
 *  backdrop swatch) so what it draws takes that app's colours, or a tile's `--wk-*`
 *  (@liveworkspace/explorer/work-art.css). */
export function rampVars(app: AppName, prefix: '--color-brand' | '--wk'): CSSProperties {
  const ramp = BRAND_APPS[app].ramp;
  return Object.fromEntries(STEPS.map((s) => [`${prefix}-${s}`, ramp[s]])) as CSSProperties;
}

type Props = {
  layout: NewTabLayout;
  day: string;
  greeting: string;
  team: Scope;
};

export function Hero({ layout, day, greeting, team }: Props) {
  return (
    <section
      aria-label="Search and make"
      style={rampVars(backdropApp(layout.backdrop), '--color-brand')}
      className="@container relative isolate z-10 rounded-3xl shadow-[0_0_0_1px_var(--color-brand-100)] dark:shadow-[0_0_0_1px_#1e293b]"
    >
      {/* Clipped on its own layer, so the box's results can hang below the band. */}
      <div className="absolute inset-0 overflow-hidden rounded-3xl">
        <BackdropOf kind={layout.backdrop} />
      </div>
      <div
        className={`relative grid gap-6 px-6 pt-7 pb-10 sm:px-9 sm:pt-9 sm:pb-12 ${layout.make ? 'lg:grid-cols-[minmax(0,1fr)_minmax(0,25rem)] lg:items-center lg:gap-12' : ''}`}
      >
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-600 dark:text-slate-400">{day}</p>
          {layout.greeting && (
            <h1
              className={`mt-1 text-[34px] leading-[1.08] text-slate-900 sm:text-[44px] dark:text-white ${heroHeadingFace(layout.backdrop === 'workspace' ? 'dots' : layout.backdrop)}`}
            >
              {greeting}
            </h1>
          )}
          <div className={layout.greeting ? 'mt-6' : 'mt-3'}>
            <AskBox team={team} />
          </div>
        </div>
        {layout.make && <MakeTiles team={team} />}
      </div>
    </section>
  );
}

// The picture's frame, as the Explorer's tiles draw it (WorkKinds): the paper in the box, on the app's palest tint.
const VIEW = { w: 160, h: 100 } as const;
const BOX = { x: 16, y: 12, w: 128, h: 76 } as const;

/** What you can make: the Explorer's All Apps set, one tile per app, each opening its start in the chosen space. */
export function MakeTiles({ team }: { team: Scope }) {
  const tiles = workTiles('livediagram', true);
  return (
    <section aria-labelledby="newtab-make">
      <h2
        id="newtab-make"
        className="mb-2.5 text-xs font-semibold tracking-[0.08em] text-slate-500 uppercase dark:text-slate-400"
      >
        What you can make
      </h2>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-6 lg:grid-cols-3 lg:gap-2.5">
        {tiles.map((tile) => (
          <li key={tile.app} className="min-w-0">
            <MakeTile tile={tile} href={startUrl(tile, team)} />
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The app's New route with the kind's start query, in the chosen space. */
export function startUrl(tile: WorkTile, team: Scope): string {
  const url = new URL(newItemUrl(tile.app, teamForNew(team)));
  for (const [k, v] of new URLSearchParams(workKindQuery(tile.kind))) url.searchParams.set(k, v);
  return url.toString();
}

function MakeTile({ tile, href }: { tile: WorkTile; href: string }) {
  return (
    <a
      href={href}
      aria-label={`New ${tile.label} in ${tile.app}`}
      style={rampVars(tile.app, '--wk')}
      data-work-app={tile.app}
      className="flex h-full min-w-0 flex-col gap-1.5 rounded-2xl border border-slate-200 bg-white/90 p-1.5 pb-2 shadow-[0_1px_2px_rgba(15,23,42,0.05)] transition hover:border-[color:var(--wk-400)] hover:shadow-[0_0_0_3px_color-mix(in_oklab,var(--wk-300)_30%,transparent),0_14px_28px_-16px_color-mix(in_oklab,var(--wk-600)_55%,transparent)] motion-safe:hover:-translate-y-0.5 dark:border-slate-700 dark:bg-slate-800/80"
    >
      <svg
        viewBox={`0 0 ${VIEW.w} ${VIEW.h}`}
        aria-hidden="true"
        focusable="false"
        className="lw-work-art block h-auto w-full rounded-xl"
      >
        <rect width={VIEW.w} height={VIEW.h} className="fill-brand-50" />
        {tile.kind.draw(BOX)}
      </svg>
      <span className="truncate px-1 text-xs font-semibold text-slate-800 dark:text-slate-100">
        {tile.label}
      </span>
    </a>
  );
}
