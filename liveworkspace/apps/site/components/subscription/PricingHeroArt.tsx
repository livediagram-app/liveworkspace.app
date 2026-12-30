// The pricing hero's art (liveworkspace/docs/specs/019-subscription/subscription.md "The pricing page"): two spaces, a
// step up from one to the other. Free is a small space of five people with every app's tile; Pro a larger one with more
// people and room for another, its meters filling. A dashed line climbs from one to the other. Static and decorative
// (PageHero hides it from assistive technology), drawn in the site's own slate with each app's hue, light and dark.

const CARD = 'fill-white stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-700';
const LINE = 'fill-slate-200 dark:fill-slate-700';
const SOFT = 'fill-slate-100 dark:fill-slate-800';
const LABEL = 'fill-slate-900 text-[13px] font-semibold dark:fill-slate-100';

// Every app's hue, in the order the site lists them.
const APPS = [
  'fill-sky-500',
  'fill-violet-500',
  'fill-amber-500',
  'fill-rose-500',
  'fill-emerald-500',
  'fill-lime-500',
  'fill-cyan-500',
] as const;

// The people in the drawing's spaces, by colour.
const PEOPLE = [
  'fill-sky-500',
  'fill-violet-500',
  'fill-amber-500',
  'fill-rose-500',
  'fill-emerald-500',
  'fill-lime-500',
] as const;
const personFill = (i: number) => PEOPLE[i % PEOPLE.length]!;

// A tier's card: its name, a rule under it, and what it holds.
function Card({
  x,
  y,
  width,
  height,
  name,
  strong = false,
  children,
}: {
  x: number;
  y: number;
  width: number;
  height: number;
  name: string;
  strong?: boolean;
  children: React.ReactNode;
}) {
  return (
    <g>
      {/* The card's shadow, a step below it. */}
      <rect x={x + 4} y={y + 6} width={width} height={height} rx="14" className={SOFT} />
      <rect
        x={x}
        y={y}
        width={width}
        height={height}
        rx="14"
        strokeWidth={strong ? 2 : 1.5}
        className={
          strong ? 'fill-white stroke-slate-900 dark:fill-slate-900 dark:stroke-slate-100' : CARD
        }
      />
      <text x={x + 14} y={y + 26} className={LABEL}>
        {name}
      </text>
      <rect x={x + 14} y={y + 36} width={width - 28} height="2" rx="1" className={LINE} />
      {children}
    </g>
  );
}

// A meter: its track, and how far it has come.
function Meter({ x, y, filled, fill }: { x: number; y: number; filled: number; fill: string }) {
  return (
    <g>
      <rect x={x} y={y} width="140" height="7" rx="3.5" className={SOFT} />
      <rect x={x} y={y} width={140 * filled} height="7" rx="3.5" className={fill} />
    </g>
  );
}

// A person on a disc, for the team.
function Person({ cx, cy, fill }: { cx: number; cy: number; fill: string }) {
  return (
    <g>
      <circle
        cx={cx}
        cy={cy}
        r="13"
        strokeWidth="2.5"
        className={`${fill} stroke-white dark:stroke-slate-900`}
      />
      <circle cx={cx} cy={cy - 3.5} r="4" className="fill-white/90" />
      <path d={`M${cx - 7} ${cy + 8.5}a7 6 0 0 1 14 0Z`} className="fill-white/90" />
    </g>
  );
}

export function PricingHeroArt() {
  return (
    <svg
      viewBox="0 0 420 320"
      className="h-auto w-full overflow-visible"
      focusable="false"
      data-pricing-hero-art=""
    >
      <defs>
        <pattern id="pricing-hero-dots" width="16" height="16" patternUnits="userSpaceOnUse">
          <circle cx="2" cy="2" r="1.2" className="fill-slate-300/70 dark:fill-slate-600/60" />
        </pattern>
        <radialGradient id="pricing-hero-fade" cx="50%" cy="55%" r="55%">
          <stop offset="0%" stopColor="white" />
          <stop offset="100%" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <mask id="pricing-hero-mask">
          <rect width="420" height="320" fill="url(#pricing-hero-fade)" />
        </mask>
      </defs>
      {/* The dotted ground the tiers stand on, fading to the edges. */}
      <rect
        width="420"
        height="320"
        fill="url(#pricing-hero-dots)"
        mask="url(#pricing-hero-mask)"
      />
      <rect x="10" y="292" width="400" height="2" rx="1" className={LINE} />

      {/* The climb from one to the other. */}
      <path
        d="M86 104C108 62 140 40 184 36"
        fill="none"
        strokeWidth="2"
        strokeDasharray="3 6"
        strokeLinecap="round"
        className="stroke-slate-400 dark:stroke-slate-500"
      />
      <path
        d="M174 29l11 7-10 8"
        fill="none"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="stroke-slate-400 dark:stroke-slate-500"
      />

      {/* Free: a space of five people, and every app. */}
      <Card x={16} y={128} width={154} height={158} name="Free">
        {[0, 1, 2, 3, 4].map((i) => (
          <Person key={i} cx={45 + i * 24} cy={194} fill={personFill(i)} />
        ))}
        {APPS.map((fill, i) => (
          <rect
            key={fill}
            x={31 + (i % 4) * 29}
            y={220 + Math.floor(i / 4) * 28}
            width="20"
            height="20"
            rx="6"
            className={fill}
          />
        ))}
      </Card>

      {/* Pro: more people, room for another, and meters that go further. */}
      <Card x={214} y={22} width={178} height={264} name="Pro" strong>
        <rect
          x={338}
          y={8}
          width="42"
          height="24"
          rx="12"
          className="fill-slate-900 dark:fill-slate-100"
        />
        <path
          d="M359 13.5l1.6 3.7 3.9.4-2.9 2.6.8 3.9-3.4-2-3.4 2 .8-3.9-2.9-2.6 3.9-.4Z"
          className="fill-white dark:fill-slate-900"
        />
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <Person key={i} cx={246 + i * 22} cy={90} fill={personFill(i)} />
        ))}
        {[6, 7, 8].map((i) => (
          <Person key={i} cx={246 + (i - 6) * 22} cy={120} fill={personFill(i + 1)} />
        ))}
        <circle
          cx={314}
          cy={120}
          r="12"
          strokeWidth="1.5"
          strokeDasharray="3 3"
          className="fill-none stroke-slate-400 dark:stroke-slate-500"
        />
        <path
          d="M314 115v10m-5-5h10"
          strokeWidth="1.6"
          strokeLinecap="round"
          className="stroke-slate-500 dark:stroke-slate-400"
        />
        <Meter x={232} y={156} filled={0.5} fill="fill-sky-500" />
        <Meter x={232} y={178} filled={0.72} fill="fill-violet-500" />
        <Meter x={232} y={200} filled={0.36} fill="fill-amber-500" />
        <rect x={230} y={226} width="146" height="42" rx="10" className={SOFT} />
        {APPS.map((fill, i) => (
          <rect
            key={fill}
            x={240 + i * 18.5}
            y={240}
            width="14"
            height="14"
            rx="4.5"
            className={fill}
          />
        ))}
      </Card>
    </svg>
  );
}
