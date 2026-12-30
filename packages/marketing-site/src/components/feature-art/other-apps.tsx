// Feature illustrations for the work a design or a site hands to the other liveworkspace apps, the Collaborate category's
// "Your other apps" cards: Ask AI in Tools answering from its words, Send to Plan turning a review comment
// into a liveplanner card, and Start a Call Here opening a livehuddle call. livedesign adds Connect a File.
// Same stage, parts and 6s timeline as ./together (css/feature-art/canvas.css); every piece settles to its finished
// frame under reduced motion.

import { YOU_ROSE as YOU } from '../../lib/art-tokens';
import {
  ALEX,
  CHECK_PATHS,
  Glyph,
  MUTED,
  Panel,
  Pill,
  SAM,
  Scene,
  TEXT,
  Avatar,
  at,
} from './canvas-parts';
import { siteOfApp } from '@liveworkspace/sites';

// Each app's accent, as the site switcher shows it (packages/sites).
const PLANNER = siteOfApp('liveplanner').accent;
const KNOWLEDGE = siteOfApp('liveknowledge').accent;
const HUDDLE = siteOfApp('livehuddle').accent;

export const PAGE = 'fill-white stroke-slate-200 dark:fill-slate-800 dark:stroke-slate-600';
export const LINE = 'fill-slate-200 dark:fill-slate-600';

/** An app's mark: a small rounded square in its colour. */
export function Mark({
  x,
  y,
  colour,
  size = 5.6,
}: {
  x: number;
  y: number;
  colour: string;
  size?: number;
}) {
  return <rect x={x} y={y} width={size} height={size} rx={size / 4} fill={colour} />;
}

/** The editor's primary button (@liveworkspace/ui Button variant primary): brand-700, brand-600 in dark. */
function Primary({ x, y, w, label }: { x: number; y: number; w: number; label: string }) {
  return (
    <g>
      <rect
        className="fill-brand-700 dark:fill-brand-600"
        x={x}
        y={y}
        width={w}
        height="11"
        rx="5.5"
      />
      <text
        className="fill-white"
        x={x + w / 2}
        y={y + 7.6}
        fontSize="6.5"
        fontWeight="600"
        textAnchor="middle"
      >
        {label}
      </text>
    </g>
  );
}

/** A wireframe page's phone: the device round a screen of grey blocks, a button at its foot. */
function Phone({ x, y, button }: { x: number; y: number; button: string }) {
  return (
    <g>
      <rect className={PAGE} x={x} y={y} width="46" height="80" rx="7" strokeWidth="1" />
      <rect className={LINE} x={x + 18} y={y + 3.5} width="10" height="2" rx="1" />
      <rect className={LINE} x={x + 6} y={y + 11} width="34" height="20" rx="2" />
      <Lines x={x + 6} y={y + 36} w={34} count={3} gap={5} />
      <rect
        className="fill-slate-700 dark:fill-slate-300"
        x={x + 6}
        y={y + 62}
        width="34"
        height="9"
        rx="4.5"
      />
      <text
        className="fill-white dark:fill-slate-900"
        x={x + 23}
        y={y + 68.2}
        fontSize="4.2"
        fontWeight="700"
        textAnchor="middle"
      >
        {button}
      </text>
    </g>
  );
}

/** Soft rows of writing. */
export function Lines({
  x,
  y,
  w,
  count,
  gap = 6.5,
}: {
  x: number;
  y: number;
  w: number;
  count: number;
  gap?: number;
}) {
  return (
    <g className={LINE}>
      {Array.from({ length: count }, (_, i) => (
        <rect
          key={i}
          x={x}
          y={y + i * gap}
          width={i === count - 1 ? w * 0.6 : w}
          height="2"
          rx="1"
        />
      ))}
    </g>
  );
}

/** Ask AI: a question about the work, answered from the words on its screens, each source a chip that opens it. */
export function AskAiArt({ noun }: { noun: string }) {
  return (
    <Scene>
      <Phone x={24} y={8} button="Sign In" />
      <Phone x={80} y={8} button="Pay Now" />
      {/* The button the answer cites, outlined once its source chip is pressed. */}
      <g className="fa-a-pop" style={at(2.6)}>
        <rect
          className="fill-none stroke-sky-400"
          x="83"
          y="67"
          width="40"
          height="15"
          rx="4"
          strokeWidth="1"
        />
      </g>
      {/* The Ask AI panel, opened from Tools. */}
      <Panel x={146} y={8} w={140} h={80} />
      <text className={TEXT} x="156" y="20" fontSize="6" fontWeight="700">
        Ask AI
      </text>
      <g className="fa-a-pop" style={at(0.4)}>
        <rect
          className="fill-brand-100 dark:fill-brand-500/25"
          x="196"
          y="26"
          width="82"
          height="11"
          rx="5.5"
        />
        <text
          className="fill-brand-800 dark:fill-brand-100"
          x="201"
          y="33.4"
          fontSize="4.8"
          fontWeight="600"
        >
          Where does checkout end?
        </text>
      </g>
      <g className="fa-a-pop" style={at(1.2)}>
        <Lines x={156} y={44} w={118} count={3} gap={5.5} />
        <Pill x={156} y={62} w={46} label="Pay Now" tone="sky" />
        <Pill x={206} y={62} w={46} label="Sign In" tone="slate" />
      </g>
      <text className={MUTED} x="156" y="82" fontSize="4.2">
        From the words on this {noun}
      </text>
    </Scene>
  );
}

/** Send to Plan: a review comment on a screen becomes a liveplanner card, and a chip on the screen ticks once done. */
export function SendToPlanArt() {
  return (
    <Scene>
      <Phone x={24} y={8} button="Check Out" />
      {/* The comment thread on the screen's button, its header's plan button pressed. */}
      <Panel x={78} y={22} w={72} h={40} />
      <Avatar cx={87} cy={31} r={4} color={ALEX} initials="A" />
      <text className={TEXT} x="94" y="32.6" fontSize="4.6" fontWeight="700">
        Alex
      </text>
      <text className={TEXT} x="84" y="44" fontSize="4.2">
        Make the button taller
      </text>
      <text className={TEXT} x="84" y="50" fontSize="4.2">
        by Friday
      </text>
      <Primary x={84} y={8} w={56} label="Send to Plan" />
      {/* The chip left on the screen: liveplanner's mark, ticked once the card is done. */}
      <g className="fa-a-pop" style={at(3.2)}>
        <circle cx="68" cy="66" r="5" fill={PLANNER} />
        <Glyph x={63.4} y={61.3} scale={0.92} className="stroke-white">
          {CHECK_PATHS}
        </Glyph>
      </g>
      {/* The plan's board, the new card landing in To Do with its assignee and due day. */}
      <Panel x={160} y={8} w={126} h={80} sunk />
      <Mark x={168} y={14} colour={PLANNER} />
      <text className={TEXT} x="177" y="19" fontSize="5" fontWeight="700">
        Launch Plan
      </text>
      {(
        [
          ['To Do', 168],
          ['Doing', 208],
          ['Done', 248],
        ] as const
      ).map(([name, x]) => (
        <text key={name} className={MUTED} x={x} y="31" fontSize="4.6" fontWeight="700">
          {name}
        </text>
      ))}
      <g className="fa-a-pop" style={at(1.2)}>
        <rect className={PAGE} x="166" y="35" width="38" height="26" rx="2" strokeWidth="0.7" />
        <text className={TEXT} x="169" y="42" fontSize="4" fontWeight="600">
          Make the
        </text>
        <text className={TEXT} x="169" y="47" fontSize="4" fontWeight="600">
          button taller
        </text>
        <Avatar cx={173} cy={55} r={3.6} color={ALEX} initials="A" />
        <text className={MUTED} x="186" y="56.4" fontSize="3.8">
          Fri
        </text>
      </g>
      <rect className={PAGE} x="206" y="35" width="38" height="14" rx="2" strokeWidth="0.7" />
      <rect className={LINE} x="210" y="41" width="26" height="2" rx="1" />
      <rect className={PAGE} x="246" y="35" width="34" height="14" rx="2" strokeWidth="0.7" />
      <rect className={LINE} x="250" y="41" width="22" height="2" rx="1" />
    </Scene>
  );
}

/** Start a Call Here: a livehuddle call about the work, joined from its In Call pill, wrapped up into a summary. */
export function CallHereArt() {
  return (
    <Scene>
      <Phone x={24} y={8} button="Next" />
      <Phone x={80} y={8} button="Done" />
      {/* The In Call pill everyone with the work open sees, with Join. */}
      <g className="fa-a-pop" style={at(0.4)}>
        <rect
          className="fill-emerald-100 dark:fill-emerald-500/25"
          x="178"
          y="10"
          width="62"
          height="13"
          rx="6.5"
        />
        <circle cx="186" cy="16.5" r="2" fill={HUDDLE} />
        <text
          className="fill-emerald-800 dark:fill-emerald-100"
          x="191"
          y="18.6"
          fontSize="5"
          fontWeight="700"
        >
          In Call · 3
        </text>
      </g>
      <Primary x={244} y={11} w={36} label="Join" />
      <g className="fa-a-pop" style={at(1)}>
        <Avatar cx={186} cy={36} r={6} color={YOU} initials="Y" />
        <Avatar cx={200} cy={36} r={6} color={ALEX} initials="A" />
        <Avatar cx={214} cy={36} r={6} color={SAM} initials="S" />
      </g>
      {/* Wrap Up: the summary to a knowledgebase, the actions to a plan. */}
      <g className="fa-a-pop" style={at(2.4)}>
        <Panel x={176} y={48} w={110} h={40} />
        <text className={TEXT} x="184" y="59" fontSize="5.2" fontWeight="700">
          Wrap Up
        </text>
        <Mark x={184} y={64} colour={KNOWLEDGE} size={5} />
        <text className={TEXT} x="192" y="68.2" fontSize="4.4">
          Summary to Team Wiki
        </text>
        <Mark x={184} y={74} colour={PLANNER} size={5} />
        <text className={TEXT} x="192" y="78.2" fontSize="4.4">
          3 actions to Launch Plan
        </text>
      </g>
    </Scene>
  );
}
