import { BrandMark } from '@livediagram/ui';
import { HINT_CARD_SURFACE } from '@liveworkspace/ui';
import { PLATFORM_SITE, type SiteId } from '@liveworkspace/sites';
import type { CSSProperties } from 'react';
import { listedApps } from '@/lib/apps';
import { AppMark } from './AppLogo';
import { Cursor } from './Cursor';

// The hero's orbit (liveworkspace/docs/specs/010-site/site.md "The front door"): the platform's prism at the centre
// and the apps' prisms on one ring round it at the points of a regular polygon (a heptagon for seven apps), each joined
// to it by a dashed line in the app's accent with a current running along it, read clockwise from the top in the order
// work moves through them.
// Laid out on a 600 × 600 grid that the lines and the tiles share, so it scales as one, from a phone to a desktop.
// Each app is a link to its site; the lines, the glows and the two cursors are decoration.

type Point = { x: number; y: number };

const HUB: Point = { x: 300, y: 300 };
// The ring the apps sit on.
const RING = 240;

/** The `i`th of `n` points spaced evenly round the ring, clockwise from the top, to a tenth of a grid unit. */
export function ringPoint(i: number, n: number): Point {
  const angle = -Math.PI / 2 + (2 * Math.PI * i) / n;
  const tenth = (v: number) => Math.round(v * 10) / 10;
  return { x: tenth(HUB.x + RING * Math.cos(angle)), y: tenth(HUB.y + RING * Math.sin(angle)) };
}

// What each app makes (shown on hover or focus), and the soft wash of its colour behind its tile. Where it sits is
// its place in the shared order (ringPoint), so a new app takes its point and the rest move round to make room.
const PLACES: Partial<Record<SiteId, { makes: string; glow: string }>> = {
  'livediagram.app': {
    makes: 'Diagrams · whiteboards · mind maps',
    glow: 'from-sky-400/20 dark:from-sky-500/16',
  },
  'liveplanner.app': {
    makes: 'Boards · sheets · forms',
    glow: 'from-violet-400/20 dark:from-violet-500/16',
  },
  'livedocuments.app': {
    makes: 'Articles · slides · infographics',
    glow: 'from-amber-400/20 dark:from-amber-500/12',
  },
  'livedesign.app': {
    makes: 'Logos · wireframes · photos · 3D',
    glow: 'from-rose-400/20 dark:from-rose-500/12',
  },
  'livehuddle.app': {
    makes: 'Spaces · rooms · calls',
    glow: 'from-emerald-400/20 dark:from-emerald-500/16',
  },
  'liveknowledge.app': {
    makes: 'Knowledgebases · pages · answers',
    glow: 'from-lime-400/20 dark:from-lime-500/16',
  },
  'livesites.app': {
    makes: 'Sites · pages · publishing',
    glow: 'from-cyan-400/20 dark:from-cyan-500/16',
  },
  'livemanage.app': {
    makes: 'Catchups · actions · reviews',
    glow: 'from-yellow-400/25 dark:from-yellow-500/16',
  },
};

const at = ({ x, y }: Point) => ({ left: `${(x / 600) * 100}%`, top: `${(y / 600) * 100}%` });

// Each app's tile, a link to its site. It lifts a little and rings in the app's accent (`--lw-accent`) on hover.
// Near-opaque rather than frosted: nothing over the art takes a `backdrop-filter`, whose layers re-sample the art when
// iPad Safari repaints under a touch (site.md "The front door", Paint).
const NODE =
  'group absolute flex -translate-x-1/2 -translate-y-1/2 flex-col items-center gap-1.5 rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--lw-accent)] sm:gap-2';
const TILE =
  'flex size-14 items-center justify-center rounded-2xl border border-[var(--lw-ring)] bg-white/95 shadow-lg shadow-slate-900/10 transition-[translate,box-shadow,border-color] duration-micro ease-out group-hover:-translate-y-0.5 group-hover:border-[var(--lw-accent)] group-hover:shadow-xl group-hover:ring-4 group-hover:ring-[var(--lw-halo)] motion-reduce:group-hover:translate-y-0 sm:size-[76px] sm:rounded-[22px] dark:bg-slate-900/95 dark:shadow-black/40';
// What the app makes, under its name while pointed at or focused. Left out on phones, which have no hover.
const TIP = `pointer-events-none absolute top-full z-10 mt-2 px-2.5 py-1.5 text-xs whitespace-nowrap text-slate-700 opacity-0 transition-opacity duration-micro group-hover:opacity-100 group-focus-visible:opacity-100 max-sm:hidden dark:text-slate-200 ${HINT_CARD_SURFACE}`;

// Each app's glow: a radial gradient from its colour to nothing at the box's edge, centred on its tile. Never a
// `filter` blur: iPad Safari re-rasterises a large blur in tiles when it repaints under a touch (a long press, a
// press-and-drag scroll), and its colours broke there (liveworkspace/docs/specs/010-site/site.md "The front door",
// Paint). A gradient paints the same in every layer, and costs a fill rather than a 64px blur.
const GLOW = 'pointer-events-none absolute size-[46%] bg-radial-[closest-side] to-transparent';

export function HubArt() {
  const placed = listedApps('elsewhere').flatMap((app) => {
    const place = PLACES[app.id];
    return place ? [{ app, place }] : [];
  });
  const apps = placed.map(({ app, place }, i) => ({
    app,
    place: { ...place, at: ringPoint(i, placed.length) },
  }));
  return (
    <nav
      aria-label="The apps"
      className="relative mx-auto aspect-square w-full max-w-[330px] select-none sm:max-w-[440px] lg:max-w-[clamp(400px,100svh-16rem,520px)]"
    >
      {apps.map(({ app, place }) => (
        <div
          key={app.id}
          aria-hidden
          data-hero-glow
          className={`${GLOW} -translate-x-1/2 -translate-y-1/2 ${place.glow}`}
          style={at(place.at)}
        />
      ))}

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
          cx="300"
          cy="300"
          r="144"
          strokeWidth="1.5"
          className="stroke-slate-100 dark:stroke-slate-800/60"
        />
        {/* Each app's line: a faint dashed rail, and the current along it. */}
        {apps.map(({ app, place }) => (
          <g key={app.id}>
            <path
              d={`M${HUB.x} ${HUB.y} L${place.at.x} ${place.at.y}`}
              stroke={app.accent}
              strokeWidth="2.5"
              strokeDasharray="4 7"
              opacity="0.35"
            />
            <path
              d={`M${place.at.x} ${place.at.y} L${HUB.x} ${HUB.y}`}
              stroke={app.accent}
              strokeWidth="2.5"
              strokeLinecap="round"
              className="lw-flow"
            />
          </g>
        ))}
      </svg>

      {/* The hub. */}
      <div aria-hidden className="absolute -translate-x-1/2 -translate-y-1/2" style={at(HUB)}>
        <span className="lw-ping absolute inset-0 rounded-full border-2 border-slate-400/40 dark:border-slate-500/50" />
        <span className="relative flex size-20 items-center justify-center rounded-full border border-white/80 bg-gradient-to-b from-white to-slate-100 shadow-2xl shadow-slate-900/20 sm:size-28 lg:size-32 dark:border-slate-700 dark:from-slate-800 dark:to-slate-900 dark:shadow-black/50">
          {/* Always open and turning, as the header's logo does under the pointer (site.md "The front door"). The
              prism's own layer, with layout and paint contained, so its frames repaint only this disc. */}
          <span
            data-hub-prism
            className="absolute inset-0 flex items-center justify-center [contain:layout_paint] will-change-transform"
          >
            <BrandMark
              variant="full"
              loop
              accentColor={PLATFORM_SITE.accent}
              className="size-11 sm:size-16 lg:size-[4.5rem]"
            />
          </span>
        </span>
      </div>

      {/* The apps, by their own prisms and names, each opening its site. */}
      {apps.map(({ app, place }) => (
        <a
          key={app.id}
          href={app.url}
          aria-label={`${app.name}: ${place.makes}`}
          className={NODE}
          style={
            {
              ...at(place.at),
              '--lw-accent': app.accent,
              '--lw-ring': `${app.accent}66`,
              '--lw-halo': `${app.accent}33`,
              '--lw-ink': app.deep,
              '--lw-ink-dark': app.light,
            } as CSSProperties
          }
        >
          <span className={TILE}>
            <AppMark app={app} className="size-7 sm:size-10" />
          </span>
          <span className="text-[11px] leading-none font-semibold whitespace-nowrap text-slate-900 sm:text-[13px] dark:text-white">
            <span className="text-[var(--lw-ink)] dark:text-[var(--lw-ink-dark)]">
              {app.name.slice(0, 4)}
            </span>
            {app.name.slice(4)}
          </span>{' '}
          <span className={TIP}>{place.makes}</span>
        </a>
      ))}

      {/* Two people at work, as the apps draw other people's cursors. */}
      <Cursor
        name="Ada"
        colour="#0369a1"
        className="lw-drift-a absolute top-[18%] left-[60%] max-sm:hidden"
      />
      <Cursor
        name="Jo"
        colour="#3f6212"
        className="lw-drift-b absolute top-[50%] left-[22%] max-sm:hidden"
      />
    </nav>
  );
}
