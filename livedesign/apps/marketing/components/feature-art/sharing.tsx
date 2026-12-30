// Feature illustrations for sharing and access (docs/specs/019-marketing/marketing-site.md "Feature
// category pages"), the Collaborate category's last cards: editor, participant and view-only links,
// teams (both in @liveworkspace/marketing-site's feature-art/sharing), a link's expiry and revoking one. Same stage and 6s timeline as ./together, from which it was
// split; every piece settles to its finished frame under reduced motion.

import { YOU } from '@/components/art-tokens';
import {
  CLOCK_PATHS,
  Glyph,
  LINK_PATHS,
  LOCK_PATHS,
  MUTED,
  Panel,
  Pill,
  Pointer,
  RULE,
  Scene,
  TEXT,
  at,
  from,
} from '@liveworkspace/marketing-site/components/feature-art/canvas-parts';

/* ───────────────────────── Sharing and access ───────────────────────── */

/** Links that expire on their own: one counting down its days, one lapsed and extended. */
export function ExpiryArt() {
  return (
    <Scene>
      <Panel x={40} y={6} w={220} h={84} />
      <Glyph x={50} y={13} className="stroke-sky-600 dark:stroke-sky-300">
        {CLOCK_PATHS}
      </Glyph>
      <text className={TEXT} x="63" y="20.5" fontSize="8" fontWeight="700">
        Link expiry
      </text>
      <rect
        className="fill-slate-50 stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-700"
        x="50"
        y="30"
        width="200"
        height="24"
        rx="5"
        strokeWidth="1"
      />
      <text className={TEXT} x="58" y="44.6" fontSize="7" fontFamily="ui-monospace, monospace">
        /d/9fk2
      </text>
      {/* The days left, draining round a ring. */}
      <circle
        className="stroke-sky-100 dark:stroke-sky-500/25"
        cx="196"
        cy="42"
        r="5"
        fill="none"
        strokeWidth="2"
      />
      <circle
        className="fa-a-drain stroke-sky-500"
        cx="196"
        cy="42"
        r="5"
        fill="none"
        strokeWidth="2"
        strokeDasharray="31.4"
        transform="rotate(-90 196 42)"
      />
      <text
        className="fill-sky-700 dark:fill-sky-200"
        x="205"
        y="44.4"
        fontSize="6.5"
        fontWeight="700"
      >
        6 days left
      </text>
      <rect
        className="fill-slate-50 stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-700"
        x="50"
        y="60"
        width="200"
        height="24"
        rx="5"
        strokeWidth="1"
      />
      <g className="fa-a-out" style={at(0.8)}>
        <text
          className={MUTED}
          x="58"
          y="74.6"
          fontSize="7"
          fontFamily="ui-monospace, monospace"
          textDecoration="line-through"
        >
          /d/qp7x
        </text>
        <Pill x={208} y={66.5} w={36} label="Expired" tone="red" />
      </g>
      <g className="fa-a-late" style={at(0.8)}>
        <text className={TEXT} x="58" y="74.6" fontSize="7" fontFamily="ui-monospace, monospace">
          /d/qp7x
        </text>
        <Pill x={202} y={66.5} w={42} label="+30 days" tone="green" />
      </g>
      <Pointer x={226} y={72} color={YOU} className="fa-a-move" style={from(20, 20, 0)} />
    </Scene>
  );
}

/** Stop sharing on demand: switch the link off and the design is yours again. */
export function RevokeArt() {
  return (
    <Scene>
      <Panel x={50} y={10} w={200} h={76} />
      <Glyph x={60} y={17} className="stroke-sky-600 dark:stroke-sky-300">
        {LINK_PATHS}
      </Glyph>
      <text className={TEXT} x="73" y="24.5" fontSize="8" fontWeight="700">
        Share link
      </text>
      {/* The switch: on, then off. */}
      <g className="fa-a-out" style={at(0.6)}>
        <rect className="fill-sky-500" x="220" y="16" width="20" height="11" rx="5.5" />
        <circle cx="234.5" cy="21.5" r="4" fill="#fff" />
      </g>
      <g className="fa-a-late" style={at(0.6)}>
        <rect
          className="fill-slate-300 dark:fill-slate-600"
          x="220"
          y="16"
          width="20"
          height="11"
          rx="5.5"
        />
        <circle cx="225.5" cy="21.5" r="4" fill="#fff" />
      </g>
      <path className={RULE} d="M50 34.5 H 250" strokeWidth="1" />
      <rect
        className="fill-slate-50 stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-700"
        x="60"
        y="42"
        width="180"
        height="18"
        rx="4"
        strokeWidth="1"
      />
      <g className="fa-a-out" style={at(0.6)}>
        <text className={TEXT} x="68" y="53.6" fontSize="7" fontFamily="ui-monospace, monospace">
          livedesign.app/d/9fk2
        </text>
        <Pill x={60} y={67} w={38} label="Shared" tone="green" />
      </g>
      <g className="fa-a-late" style={at(0.6)}>
        <text
          className={MUTED}
          x="68"
          y="53.6"
          fontSize="7"
          fontFamily="ui-monospace, monospace"
          textDecoration="line-through"
        >
          livedesign.app/d/9fk2
        </text>
        <rect
          className="fill-slate-100 dark:fill-slate-700"
          x="60"
          y="67"
          width="42"
          height="11"
          rx="5.5"
        />
        <Glyph x={63} y={67.4} className="stroke-slate-600 dark:stroke-slate-300" scale={0.9}>
          {LOCK_PATHS}
        </Glyph>
        <text
          className="fill-slate-600 dark:fill-slate-300"
          x="74"
          y="74.6"
          fontSize="6.5"
          fontWeight="600"
        >
          Private
        </text>
        <text className={MUTED} x="110" y="74.6" fontSize="6.5">
          Only you can open it
        </text>
      </g>
      <Pointer x={232} y={23} color={YOU} className="fa-a-move" style={from(-24, 44, 0)} />
    </Scene>
  );
}
