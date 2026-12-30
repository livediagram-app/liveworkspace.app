// Working together in livedesign and livesites (docs/specs/019-marketing/marketing-site.md "Feature category pages"),
// the Collaborate category's cards that both show. Plain SVG on the card's 300 by 96 stage (Scene in ./canvas-parts),
// on the shared 6s timeline (css/feature-art/canvas.css); every piece settles to its finished frame under reduced
// motion. The sharing and access cards live in ./sharing.

import { YOU_ROSE as YOU } from '../../lib/art-tokens';
import type { CSSProperties } from 'react';
import {
  ALEX,
  Avatar,
  CHECK_PATHS,
  CLOCK_PATHS,
  Glyph,
  JORDAN,
  MUTED,
  ON_CANVAS,
  Panel,
  Pill,
  Pointer,
  RULE,
  SAM,
  Scene,
  TEXT,
  at,
  from,
} from './canvas-parts';
import { MiniPage } from './page-tiles';

// A status dot on an avatar: online, away, idle.
export function Status({
  cx,
  cy,
  color,
  className,
  style,
}: {
  cx: number;
  cy: number;
  color: string;
  className?: string;
  style?: CSSProperties;
}) {
  return (
    <circle
      className={`stroke-white dark:stroke-slate-800 ${className ?? ''}`}
      style={style}
      cx={cx}
      cy={cy}
      r="2.2"
      fill={color}
      strokeWidth="1.2"
    />
  );
}

/** Edits land live: recolour the mark on a `page` in your window and Jordan's copy recolours a beat later. */
export function RealtimeArt({ page }: { page: 'logo' | 'home' }) {
  const pane = (x: number, name: string, color: string, initials: string, lag: number) => (
    <g>
      <Panel x={x} y={12} w={112} h={72} />
      <Avatar cx={x + 11} cy={22} r={4.5} color={color} initials={initials} />
      <text className={TEXT} x={x + 19} y="24.4" fontSize="7" fontWeight="700">
        {name}
      </text>
      <path className={RULE} d={`M${x} 31.5 H ${x + 112}`} strokeWidth="1" />
      <rect className="fill-(--art-paper)" x={x + 1} y="32" width="110" height="51" rx="5" />
      <MiniPage x={x + 18} y={37} w={40} h={40} kind={page} />
      {/* The mark's ring, sky until the change lands, then emerald. */}
      <circle
        className="fa-a-late"
        style={at(lag)}
        cx={x + 38}
        cy="53.8"
        r="7.6"
        fill="none"
        stroke={SAM}
        strokeWidth="3"
      />
      <MiniPage x={x + 66} y={37} w={26} h={40} kind="phone" />
      <rect
        className="fa-a-late"
        style={at(lag)}
        x={x + 69.6}
        y="68"
        width="18.7"
        height="4.6"
        rx="2.3"
        fill={SAM}
      />
    </g>
  );
  return (
    <Scene>
      {pane(16, 'You', YOU, 'TM', 0)}
      {pane(172, 'Jordan', JORDAN, 'JR', 0.35)}
      {/* The change, crossing the wire. */}
      <path
        className="stroke-slate-300 dark:stroke-slate-600"
        d="M128 58 H 172"
        strokeWidth="1.2"
        strokeDasharray="2 2"
      />
      <circle
        className="fa-a-move fill-sky-500"
        style={from(-40, 0, 2.5)}
        cx="168"
        cy="58"
        r="2.4"
      />
      <text className={MUTED} x="150" y="52" fontSize="6.5" fontWeight="600" textAnchor="middle">
        live
      </text>
      <Pointer x={61} y={50} color={YOU} />
    </Scene>
  );
}

/** Comments on anything: a badge on the Pricing screen, and its thread open beside it. */
export function CommentsArt() {
  return (
    <Scene>
      <MiniPage x={56} y={16} w={36} h={68} kind="phone" title="Pricing" />
      <path
        className="stroke-pink-300 dark:stroke-pink-400/60"
        d="M98 16 C 112 14, 124 16, 138 20"
        fill="none"
        strokeWidth="1"
        strokeDasharray="2 2"
      />
      <g className="fa-a-pop" style={at(0.2)}>
        <circle className={ON_CANVAS} cx="92" cy="16" r="6" fill={JORDAN} strokeWidth="1.5" />
        <text x="92" y="18.4" fontSize="6.5" fontWeight="700" textAnchor="middle" fill="#fff">
          2
        </text>
      </g>
      <g className="fa-a-in" style={at(0.5)}>
        <Panel x={138} y={8} w={150} h={80} />
        <Avatar cx={149} cy={20} r={5} color={JORDAN} initials="JR" />
        <text className={TEXT} x="158" y="22.4" fontSize="7" fontWeight="700">
          Jordan
        </text>
        <text className={MUTED} x="186" y="22.4" fontSize="6.5">
          2m
        </text>
        <text className={TEXT} x="149" y="35" fontSize="7">
          Can we lead with the annual plan?
        </text>
      </g>
      <g className="fa-a-pop" style={at(1.4)}>
        <path className={RULE} d="M144 42.5 H 282" strokeWidth="1" />
        <Avatar cx={149} cy={52} r={5} color={YOU} initials="TM" />
        <text className={TEXT} x="158" y="54.4" fontSize="7" fontWeight="700">
          You
        </text>
        <text className={MUTED} x="176" y="54.4" fontSize="6.5">
          now
        </text>
        <text className={TEXT} x="149" y="66" fontSize="7">
          Good call, updating it now.
        </text>
      </g>
      <g className="fa-a-in" style={at(0.5)}>
        <rect
          className="fill-slate-50 stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-700"
          x="144"
          y="72"
          width="138"
          height="11"
          rx="5.5"
          strokeWidth="1"
        />
        <text className={MUTED} x="151" y="79.6" fontSize="6.5">
          Reply
        </text>
        <rect className="fa-a-blink fill-sky-500" x="170" y="74.5" width="0.9" height="6" />
      </g>
    </Scene>
  );
}

/** Assign actions: a screen becomes a piece of work, handed to Alex, then ticked off. */
export function AssignedActionsArt() {
  return (
    <Scene>
      <MiniPage x={52} y={16} w={36} h={68} kind="phone" title="Sign in" />
      <circle className={ON_CANVAS} cx="88" cy="16" r="5.5" fill={YOU} strokeWidth="1.5" />
      <Glyph x={84.5} y={12.5} className="stroke-white" scale={0.7}>
        {CHECK_PATHS}
      </Glyph>
      <path
        className="stroke-sky-300 dark:stroke-sky-500/60"
        d="M94 46 H 128"
        strokeWidth="1"
        strokeDasharray="2 2"
      />
      <g className="fa-a-in" style={at(0.3)}>
        <Panel x={128} y={10} w={150} h={76} />
        <text
          className="fill-sky-600 dark:fill-sky-300"
          x="137"
          y="22"
          fontSize="6.5"
          fontWeight="700"
          letterSpacing="0.4"
        >
          ACTION
        </text>
        <text className={TEXT} x="137" y="35" fontSize="8.5" fontWeight="700">
          Finish the sign-in screen
        </text>
        <Avatar cx={143} cy={50} r={5.5} color={ALEX} initials="A" />
        <text className={TEXT} x="152" y="52.4" fontSize="7" fontWeight="600">
          Alex
        </text>
        <Glyph x={210} y={45.5} className="stroke-slate-400 dark:stroke-slate-500" scale={0.9}>
          {CLOCK_PATHS}
        </Glyph>
        <Pill x={222} y={44.5} w={46} label="Due Friday" tone="amber" />
        <path className={RULE} d="M128 61.5 H 278" strokeWidth="1" />
      </g>
      <g className="fa-a-out" style={at(1)}>
        <rect
          className="fill-white stroke-slate-300 dark:fill-slate-800 dark:stroke-slate-500"
          x="137"
          y="68"
          width="9"
          height="9"
          rx="2"
          strokeWidth="1.2"
        />
        <text className={MUTED} x="151" y="75" fontSize="7" fontWeight="600">
          Mark done
        </text>
      </g>
      <g className="fa-a-late" style={at(1)}>
        <rect x="137" y="68" width="9" height="9" rx="2" fill={SAM} />
        <Glyph x={136.5} y={67.5} className="stroke-white">
          {CHECK_PATHS}
        </Glyph>
        <Pill x={151} y={67} w={28} label="Done" tone="green" />
      </g>
    </Scene>
  );
}
