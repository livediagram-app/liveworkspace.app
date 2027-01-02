import {
  appsByCategory,
  listedAppSites,
  type AppCategory,
  type AppSite,
} from '@liveworkspace/sites';
import { HINT_CARD_SURFACE } from '@liveworkspace/ui';
import type { CSSProperties } from 'react';
import { AppMark } from './AppLogo';
import { Cursor } from './Cursor';
import { HubStage } from './HubStage';

// The hero's orbit (liveworkspace/docs/specs/010-site/site.md "The front door"): the platform's prism at the centre
// and one category's apps round it on the outer ring, each joined to it by a dashed line in the app's accent with a
// current running along it. Every category is drawn here, on the server, so every app's link is in the page whichever
// shows; HubStage shows one at a time and moves on by itself.
// Laid out on a 600 × 600 grid that the rings, the lines and the tiles share, so it scales as one, from a phone to a
// desktop. Each app is a link to its site; the lines, the glows and the cursor are decoration.

type Point = { x: number; y: number };

const HUB: Point = { x: 300, y: 300 };
// The ring the apps sit on.
const RING = 240;

/** Where the `i`th of `n` apps stands, in degrees clockwise from the top: evenly round the ring and level from side to
 *  side, with a pair at the top (three: upper left, upper right, the bottom; four: the corners). Two stand on a
 *  diagonal, lower left and upper right, and one at the upper right, since straight above reads as a clock's hand. */
export function ringAngle(i: number, n: number): number {
  const first = n > 2 ? -180 / n : n === 2 ? -135 : 45;
  return first + (360 * i) / n;
}

/** The same place on the grid, to a tenth of a unit. */
export function ringPoint(i: number, n: number): Point {
  const angle = (ringAngle(i, n) * Math.PI) / 180;
  const tenth = (v: number) => Math.round(v * 10) / 10;
  return { x: tenth(HUB.x + RING * Math.sin(angle)), y: tenth(HUB.y - RING * Math.cos(angle)) };
}

// A tile's name hangs this far under its middle, and reaches this far to either side.
const NAME = { below: 84, half: 70, tall: 20 };

/** How long the line out to an app at `angle` is: to its tile, or to just under its name where the line would cross it
 *  (an app near the top, whose name hangs between it and the centre). */
export function lineLength(angle: number): number {
  const turn = (angle * Math.PI) / 180;
  const up = Math.cos(turn);
  const crosses = up > 0 && Math.abs(Math.tan(turn)) * (NAME.below - NAME.tall) < NAME.half;
  return Math.round(crosses ? RING - NAME.below / up : RING);
}

const at = ({ x, y }: Point) => ({ left: `${(x / 600) * 100}%`, top: `${(y / 600) * 100}%` });

// Each app's tile, a link to its site. It lifts a little and rings in the app's accent (`--lw-accent`) on hover.
// Near-opaque rather than frosted: nothing over the art takes a `backdrop-filter`, whose layers re-sample the art when
// iPad Safari repaints under a touch (site.md "The front door", Paint).
const NODE =
  'group absolute flex -translate-x-1/2 -translate-y-7 flex-col items-center gap-1.5 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--lw-accent)] sm:-translate-y-[38px] sm:gap-2';
const TILE =
  'flex size-14 items-center justify-center rounded-2xl border border-[var(--lw-ring)] bg-white/95 shadow-lg shadow-slate-900/10 transition-[translate,box-shadow,border-color] duration-micro ease-out group-hover:-translate-y-0.5 group-hover:border-[var(--lw-accent)] group-hover:shadow-xl group-hover:ring-4 group-hover:ring-[var(--lw-halo)] motion-reduce:group-hover:translate-y-0 sm:size-[76px] sm:rounded-[22px] dark:bg-slate-900/95 dark:shadow-black/40';
// What the app makes, under its name while pointed at or focused, or over the tile at the foot of the ring, which has the
// tabs under it. Left out on phones, which have no hover.
const TIP = `pointer-events-none absolute z-10 px-2.5 py-1.5 text-xs whitespace-nowrap text-slate-700 opacity-0 transition-opacity duration-micro group-hover:opacity-100 group-focus-visible:opacity-100 max-sm:hidden dark:text-slate-200 ${HINT_CARD_SURFACE}`;

// Each app's glow: a radial gradient from its colour to nothing at the box's edge, centred on its tile. Never a
// `filter` blur: iPad Safari re-rasterises a large blur in tiles when it repaints under a touch (a long press, a
// press-and-drag scroll), and its colours broke there (liveworkspace/docs/specs/010-site/site.md "The front door",
// Paint). A gradient paints the same in every layer, and costs a fill rather than a 64px blur.
const GLOW =
  'pointer-events-none absolute size-[46%] bg-radial-[closest-side] from-[var(--lw-glow)] to-transparent';

// Each app's line, out from the centre: a faint dashed rail, and the current along it, which slides rather than being
// redrawn (site.md, Paint).
const dashes = (on: number, every: number): CSSProperties => ({
  backgroundImage: `repeating-linear-gradient(90deg, var(--lw-accent) 0 ${on}px, transparent ${on}px ${every}px)`,
});

const inksOf = (app: AppSite) =>
  ({
    '--lw-accent': app.accent,
    '--lw-ring': `${app.accent}66`,
    '--lw-halo': `${app.accent}33`,
    '--lw-glow': `${app.accent}33`,
    '--lw-ink': app.deep,
    '--lw-ink-dark': app.light,
  }) as CSSProperties;

export function HubArt({ sites = listedAppSites('elsewhere') }: { sites?: readonly AppSite[] }) {
  return (
    <HubStage
      sets={appsByCategory(sites).map((category) => ({
        id: category.id,
        name: category.name,
        art: <HubSet apps={category.apps} />,
      }))}
      cursor={
        <Cursor
          name="Ada"
          colour="#0369a1"
          className="lw-drift-a absolute top-[11%] left-[43%] max-sm:hidden"
        />
      }
    >
      <svg
        aria-hidden
        viewBox="0 0 600 600"
        className="absolute inset-0 size-full overflow-visible"
        fill="none"
      >
        <circle
          cx={HUB.x}
          cy={HUB.y}
          r={RING}
          strokeWidth="1.5"
          className="stroke-slate-200 dark:stroke-slate-800"
        />
        <circle
          cx={HUB.x}
          cy={HUB.y}
          r="144"
          strokeWidth="1.5"
          className="stroke-slate-100 dark:stroke-slate-800/60"
        />
      </svg>
    </HubStage>
  );
}

// One category's apps on the ring.
function HubSet({ apps }: { apps: AppCategory<AppSite>['apps'] }) {
  const placed = apps.map((app, i) => ({
    app,
    angle: ringAngle(i, apps.length),
    point: ringPoint(i, apps.length),
  }));
  return (
    <>
      {placed.map(({ app, angle, point }) => (
        <div key={app.id} aria-hidden style={inksOf(app)}>
          <div
            data-hero-glow
            className={`${GLOW} -translate-x-1/2 -translate-y-1/2`}
            style={at(point)}
          />
          <div
            data-hub-line
            className="pointer-events-none absolute top-1/2 left-1/2 h-0.5 origin-left overflow-hidden"
            style={{
              width: `${lineLength(angle) / 6}%`,
              transform: `translateY(-50%) rotate(${angle - 90}deg)`,
            }}
          >
            <div className="absolute inset-0 opacity-35" style={dashes(3, 8)} />
            <div className="lw-stream absolute inset-y-0 left-0 -right-3" style={dashes(5, 12)} />
          </div>
        </div>
      ))}
      {placed.map(({ app, point }, i) => (
        <a
          key={app.id}
          href={app.url}
          aria-label={`${app.name}: ${app.makes}`}
          className={NODE}
          style={{ ...at(point), ...inksOf(app) }}
        >
          <span
            className="lw-settle flex flex-col items-center gap-1.5 sm:gap-2"
            style={{ '--hub-i': i } as CSSProperties}
          >
            <span className={TILE}>
              <AppMark app={app} className="size-7 sm:size-10" />
            </span>
            <span className="text-[11px] leading-none font-semibold whitespace-nowrap text-slate-900 sm:text-[13px] dark:text-white">
              <span className="text-[var(--lw-ink)] dark:text-[var(--lw-ink-dark)]">
                {app.name.slice(0, 4)}
              </span>
              {app.name.slice(4)}
            </span>
          </span>{' '}
          <span className={`${TIP} ${point.y > 500 ? 'bottom-full mb-2' : 'top-full mt-2'}`}>
            {app.makes}
          </span>
        </a>
      ))}
    </>
  );
}
