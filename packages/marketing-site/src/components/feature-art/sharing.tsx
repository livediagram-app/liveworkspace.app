// Sharing and access in livedesign and livesites (docs/specs/019-marketing/marketing-site.md "Feature category
// pages"), the Collaborate category's last cards: editor, participant and view-only links, and teams. Same stage and
// 6s timeline as ./together; every piece settles to its finished frame under reduced motion.

import { YOU_ROSE as YOU } from '../../lib/art-tokens';
import {
  ALEX,
  Avatar,
  FOLDER_PATHS,
  Glyph,
  JORDAN,
  LINK_PATHS,
  MUTED,
  PEOPLE_PATHS,
  Panel,
  Pill,
  Pointer,
  RULE,
  Scene,
  TEXT,
  at,
  from,
} from './canvas-parts';

/** Editor, participant or view-only links: three passes side by side, one copied to send. */
export function ShareLinksArt({ host }: { host: string }) {
  // One row per pass: its role, its link and what it lets the holder do, on a single line.
  const row = (
    y: number,
    label: string,
    url: string,
    role: string,
    tone: 'sky' | 'amber' | 'slate',
  ) => (
    <g>
      <rect
        className="fill-slate-50 stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-700"
        x="50"
        y={y}
        width="200"
        height="18"
        rx="5"
        strokeWidth="1"
      />
      <text className={TEXT} x="58" y={y + 11.6} fontSize="7" fontWeight="700">
        {label}
      </text>
      <text
        className={MUTED}
        x="110"
        y={y + 11.4}
        fontSize="6"
        fontFamily="ui-monospace, monospace"
      >
        {url}
      </text>
      <Pill x={204} y={y + 3.5} w={40} label={role} tone={tone} />
    </g>
  );
  return (
    <Scene>
      <Panel x={40} y={6} w={220} h={84} />
      <Glyph x={50} y={13} className="stroke-sky-600 dark:stroke-sky-300">
        {LINK_PATHS}
      </Glyph>
      <text className={TEXT} x="63" y="20.5" fontSize="8" fontWeight="700">
        Share
      </text>
      <g className="fa-a-out" style={at(0.9)}>
        <Pill x={214} y={12} w={36} label="Copy" tone="solid" />
      </g>
      <g className="fa-a-late" style={at(0.9)}>
        <Pill x={210} y={12} w={40} label="Copied" tone="green" />
      </g>
      {row(28, 'Editors', `${host}/d/9fk2`, 'Can edit', 'sky')}
      {row(48, 'Participants', `${host}/d/m3wd`, 'Can add', 'amber')}
      {row(68, 'Viewers', `${host}/d/qp7x`, 'Can view', 'slate')}
      <Pointer x={232} y={19} color={YOU} className="fa-a-move" style={from(24, 46, 0)} />
    </Scene>
  );
}

/** Teams: a shared space with its people and roles, a new member joining, and its shared folder of `items`. */
export function TeamsArt({ items }: { items: string }) {
  const member = (
    y: number,
    color: string,
    initials: string,
    name: string,
    role: string,
    tone: 'sky' | 'slate' | 'amber',
  ) => (
    <g>
      <Avatar cx={32} cy={y} r={5.5} color={color} initials={initials} />
      <text className={TEXT} x="41" y={y + 2.4} fontSize="7" fontWeight="600">
        {name}
      </text>
      <Pill x={126} y={y - 5.5} w={38} label={role} tone={tone} />
    </g>
  );
  return (
    <Scene>
      <Panel x={20} y={6} w={154} h={84} />
      <Glyph x={28} y={13} className="stroke-sky-600 dark:stroke-sky-300">
        {PEOPLE_PATHS}
      </Glyph>
      <text className={TEXT} x="41" y="20.5" fontSize="8" fontWeight="700">
        Design team
      </text>
      <text className={MUTED} x="164" y="20.5" fontSize="6.5" fontWeight="600" textAnchor="end">
        3 people
      </text>
      <path className={RULE} d="M20 28.5 H 174" strokeWidth="1" />
      {member(40, YOU, 'TM', 'You', 'Admin', 'sky')}
      {member(57, JORDAN, 'JR', 'Jordan', 'Member', 'slate')}
      <g className="fa-a-pop" style={at(0.9)}>
        {member(74, ALEX, 'A', 'Alex', 'Invited', 'amber')}
      </g>
      {/* The team's shared folder, everyone's to open. */}
      <Panel x={186} y={18} w={100} h={60} />
      <Glyph
        x={196}
        y={26}
        className="fill-sky-100 stroke-sky-600 dark:fill-sky-500/20 dark:stroke-sky-300"
        scale={2.2}
      >
        {FOLDER_PATHS}
      </Glyph>
      <text className={TEXT} x="226" y="40" fontSize="7.5" fontWeight="700">
        Design
      </text>
      <text className={MUTED} x="226" y="49" fontSize="6.5">
        12 {items}
      </text>
      <Avatar cx={198} cy={64} r={4.5} color={YOU} initials="TM" />
      <Avatar cx={206} cy={64} r={4.5} color={JORDAN} initials="JR" />
      <g className="fa-a-pop" style={at(0.9)}>
        <Avatar cx={214} cy={64} r={4.5} color={ALEX} initials="A" />
      </g>
    </Scene>
  );
}
