// Feature illustrations: working together and pointing people at the work
// (docs/specs/019-marketing/marketing-site.md "Feature category pages"), the Collaborate
// category's cards. Plain SVG on the card's 300 by 96 stage (Scene in @liveworkspace/marketing-site's feature-art/canvas-parts), on the
// shared 6s timeline (@liveworkspace/marketing-site css/feature-art/canvas.css, the canvas and collaboration block); every piece settles to its
// finished frame under reduced motion. Split from ./canvas.tsx, which keeps the editing and tab
// scenes; the sharing and access cards live in ./sharing.

import type { CSSProperties } from 'react';
import { YOU } from '@/components/art-tokens';
import {
  ALEX,
  AWAY,
  Avatar,
  JORDAN,
  MUTED,
  Panel,
  Pointer,
  SAM,
  Scene,
  Tab,
  at,
  from,
} from '@liveworkspace/marketing-site/components/feature-art/canvas-parts';
import { Status } from '@liveworkspace/marketing-site/components/feature-art/together';
import {
  MiniPage,
  type PageSpec,
} from '@liveworkspace/marketing-site/components/feature-art/page-tiles';

// The four pages the selection, laser and spotlight cards talk through: a logo, two phone screens and a
// photo, each centred on a stop of the spotlight's tour (.fa-a-tour: 39, 112, 186 and 260 across).
const ROW: PageSpec[] = [
  { x: 19, y: 28, w: 40, h: 40, kind: 'logo' },
  { x: 98, y: 23, w: 28, h: 50, kind: 'phone', title: 'Sign in' },
  { x: 172, y: 23, w: 28, h: 50, kind: 'phone', title: 'Home' },
  { x: 234, y: 30, w: 52, h: 36, kind: 'photo' },
];

function Pages({ pages }: { pages: PageSpec[] }) {
  return (
    <g>
      {pages.map((p) => (
        <MiniPage key={`${p.x}-${p.y}`} {...p} />
      ))}
    </g>
  );
}

/* ───────────────────────── Working together live ───────────────────────── */

const IDLE = '#94a3b8';

/** Live presence: who is on each tab, in their colour, with a status ring. */
export function PresenceArt() {
  return (
    <Scene>
      <Panel x={12} y={22} w={276} h={38} />
      {/* Photos: Sam. */}
      <Tab x={16} w={58} name="Photos" color={SAM} y={33} />
      <Avatar cx={69} cy={41} r={5.5} color={SAM} initials="S" />
      <Status cx={73.2} cy={45} color={SAM} />
      {/* Screens, the active tab: you, and Jordan arriving. */}
      <rect
        className="fill-sky-50 dark:fill-sky-500/15"
        x="82"
        y="29"
        width="80"
        height="24"
        rx="5"
      />
      <Tab x={84} w={40} name="Screens" color={YOU} y={33} />
      <Avatar cx={133} cy={41} r={5.5} color={YOU} initials="TM" />
      <g className="fa-a-pop" style={at(0.8)}>
        <Avatar cx={147} cy={41} r={5.5} color={JORDAN} initials="JR" />
        <Status cx={151.2} cy={45} color={SAM} />
      </g>
      {/* Data: Alex, stepping away. */}
      <Tab x={168} w={30} name="Logo" color={ALEX} y={33} />
      <Avatar cx={208} cy={41} r={5.5} color={ALEX} initials="A" />
      <Status cx={212.2} cy={45} color={SAM} className="fa-a-out" style={at(0.6)} />
      <Status cx={212.2} cy={45} color={AWAY} className="fa-a-late" style={at(0.6)} />
      {/* Docs: someone who left it open and wandered off. */}
      <Tab x={222} w={34} name="Brand" color={JORDAN} y={33} />
      <Avatar cx={268} cy={41} r={5.5} color="#64748b" initials="R" />
      <Status cx={272.2} cy={45} color={IDLE} />
      {/* The legend. */}
      {(
        [
          [106, SAM, 'Online'],
          [146, AWAY, 'Away'],
          [180, IDLE, 'Idle'],
        ] as const
      ).map(([x, c, label]) => (
        <g key={label}>
          <circle cx={x} cy="76" r="2.6" fill={c} />
          <text className={MUTED} x={x + 6} y="78.4" fontSize="6.5" fontWeight="600">
            {label}
          </text>
        </g>
      ))}
    </Scene>
  );
}

/** See what others are working on: each person's selected page glows in their colour, with their initials. */
export function SelectionGlowArt() {
  const glow = ({ x, y, w, h }: PageSpec, color: string, initials: string) => (
    <g>
      <rect
        x={x - 4}
        y={y - 4}
        width={w + 8}
        height={h + 8}
        rx="5"
        fill="none"
        stroke={color}
        strokeOpacity="0.25"
        strokeWidth="4"
      />
      <rect
        x={x - 2}
        y={y - 2}
        width={w + 4}
        height={h + 4}
        rx="3.5"
        fill="none"
        stroke={color}
        strokeWidth="1.5"
      />
      <rect x={x + w - 12} y={y - 9} width="16" height="10" rx="3" fill={color} />
      <text
        x={x + w - 4}
        y={y - 1.8}
        fontSize="6.5"
        fontWeight="700"
        textAnchor="middle"
        fill="#fff"
      >
        {initials}
      </text>
    </g>
  );
  const [logo, signIn, , photo] = ROW;
  return (
    <Scene>
      <Pages pages={ROW} />
      {glow(logo!, YOU, 'TM')}
      {glow(photo!, ALEX, 'A')}
      <g className="fa-a-pop" style={at(1.7)}>
        {glow(signIn!, JORDAN, 'JR')}
      </g>
      <Pointer
        x={118}
        y={62}
        color={JORDAN}
        name="Jordan"
        className="fa-a-move"
        style={from(56, 20, 0)}
      />
    </Scene>
  );
}

/* ──────────────────────── Pointing people at it ──────────────────────── */

/** Spotlight: the canvas dims under a shroud, and a soft circle of light tours the pages. */
export function SpotlightArt() {
  return (
    <Scene>
      <Pages pages={ROW} />
      <defs>
        <radialGradient id="fa-a-spot-light">
          <stop offset="0.62" stopColor="#000" />
          <stop offset="1" stopColor="#fff" />
        </radialGradient>
        <mask
          id="fa-a-spot-mask"
          maskUnits="userSpaceOnUse"
          x="-300"
          y="-20"
          width="900"
          height="136"
        >
          <rect x="-300" y="-20" width="900" height="136" fill="#fff" />
          <circle className="fa-a-tour" cx="39" cy="48" r="30" fill="url(#fa-a-spot-light)" />
        </mask>
      </defs>
      <rect
        className="fill-slate-900/40 dark:fill-black/65"
        x="-300"
        y="-20"
        width="900"
        height="136"
        mask="url(#fa-a-spot-mask)"
      />
      <g className="fa-a-tour">
        <Pointer x={46} y={58} color={YOU} />
      </g>
    </Scene>
  );
}

/** The laser pointer: a glowing trail that follows your cursor and fades behind it. */
export function LaserArt() {
  // The trail sweeps from the logo, under the Sign in button and on to the photo's sun.
  const path = 'M30 48 C 60 64, 90 72, 112 66 S 200 30, 274 42';
  const streak = (dash: string): CSSProperties =>
    ({ '--dash': dash, '--len': '275px' }) as CSSProperties;
  return (
    <Scene>
      <Pages pages={ROW} />
      <path
        className="fa-a-streak stroke-rose-500/45 blur-[1.5px]"
        style={streak('90px')}
        d={path}
        fill="none"
        strokeWidth="5"
        strokeLinecap="round"
      />
      <path
        className="fa-a-streak stroke-rose-500"
        style={streak('90px')}
        d={path}
        fill="none"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
      <path
        className="fa-a-streak stroke-rose-100"
        style={streak('5px')}
        d={path}
        fill="none"
        strokeWidth="3.4"
        strokeLinecap="round"
      />
    </Scene>
  );
}
