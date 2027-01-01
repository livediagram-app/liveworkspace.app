// Sharing and access (each product's docs/specs/019-marketing/marketing-site.md "Feature category pages"), the Collaborate
// category's last cards: editor, participant and view-only links, teams, a link's expiry and revoking one. Same stage
// and 6s timeline as ./together; every piece settles to its finished frame under reduced motion. A product binds its
// address, its words, its hue and who can hold a link.

import { createElement, type ComponentType, type ReactNode } from 'react';
import { YOU_ROSE } from '../../lib/art-tokens';
import {
  ALEX,
  Avatar as CapBandAvatar,
  CLOCK_PATHS,
  FOLDER_PATHS,
  Glyph,
  JORDAN,
  LINK_PATHS,
  LOCK_PATHS,
  MUTED,
  PEOPLE_PATHS,
  Panel,
  Pill as PlainPill,
  Pointer,
  RULE,
  Scene,
  TEXT,
  at,
  from,
  type PillProps,
} from './canvas-parts';

// The classes the art wears in a product's hue, and the pill tone that matches.
export type SharingAccent<Tone extends string> = {
  tone: Tone;
  glyph: string;
  folder: string;
  // The days-left ring: what has gone, what is left, and its words.
  track: string;
  ring: string;
  ink: string;
  // The switch while it is on.
  solid: string;
};

const SKY: SharingAccent<'sky'> = {
  tone: 'sky',
  glyph: 'stroke-sky-600 dark:stroke-sky-300',
  folder: 'fill-sky-100 stroke-sky-600 dark:fill-sky-500/20 dark:stroke-sky-300',
  track: 'stroke-sky-100 dark:stroke-sky-500/25',
  ring: 'stroke-sky-500',
  ink: 'fill-sky-700 dark:fill-sky-200',
  solid: 'fill-sky-500',
};

type PillTones = 'slate' | 'amber' | 'green' | 'red' | 'solid';

export type SharingArtBinding<Tone extends string> = {
  // The product's address, as its links read.
  host: string;
  // You on the canvas, in the product's hue.
  you: string;
  // What a Participant's link lets them do.
  participantsCan: string;
  // Whether a link can be view-only.
  viewers: boolean;
  // What the team's folder holds.
  shelf: ReactNode;
  accent: SharingAccent<Tone>;
  Avatar?: typeof CapBandAvatar;
  Pill: ComponentType<PillProps<Tone | PillTones>>;
};

export function createSharingArt<Tone extends string>({
  host,
  you,
  participantsCan,
  viewers,
  shelf,
  accent,
  Avatar = CapBandAvatar,
  Pill,
}: SharingArtBinding<Tone>) {
  /** Editor, participant and view-only links: a pass each, side by side, one copied to send. */
  function ShareLinksArt() {
    // One row per pass: its role, its link and what it lets the holder do, on a single line.
    const row = (
      y: number,
      label: string,
      url: string,
      role: string,
      tone: Tone | 'amber' | 'slate',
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
    // A card without viewers leaves no gap in the page's data either, so its rows are spread rather than switched off.
    return createElement(
      Scene,
      null,
      <Panel x={40} y={6} w={220} h={viewers ? 84 : 64} />,
      <Glyph x={50} y={13} className={accent.glyph}>
        {LINK_PATHS}
      </Glyph>,
      <text className={TEXT} x="63" y="20.5" fontSize="8" fontWeight="700">
        Share
      </text>,
      <g className="fa-a-out" style={at(0.9)}>
        <Pill x={214} y={12} w={36} label="Copy" tone="solid" />
      </g>,
      <g className="fa-a-late" style={at(0.9)}>
        <Pill x={210} y={12} w={40} label="Copied" tone="green" />
      </g>,
      row(28, 'Editors', `${host}/d/9fk2`, 'Can edit', accent.tone),
      row(48, 'Participants', `${host}/d/m3wd`, participantsCan, 'amber'),
      ...(viewers ? [row(68, 'Viewers', `${host}/d/qp7x`, 'Can view', 'slate')] : []),
      <Pointer x={232} y={19} color={you} className="fa-a-move" style={from(24, 46, 0)} />,
    );
  }

  /** Teams: a shared space with its people and roles, a new member joining, and its shared folder. */
  function TeamsArt() {
    const member = (
      y: number,
      color: string,
      initials: string,
      name: string,
      role: string,
      tone: Tone | 'slate' | 'amber',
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
        <Glyph x={28} y={13} className={accent.glyph}>
          {PEOPLE_PATHS}
        </Glyph>
        <text className={TEXT} x="41" y="20.5" fontSize="8" fontWeight="700">
          Design team
        </text>
        <text className={MUTED} x="164" y="20.5" fontSize="6.5" fontWeight="600" textAnchor="end">
          3 people
        </text>
        <path className={RULE} d="M20 28.5 H 174" strokeWidth="1" />
        {member(40, you, 'TM', 'You', 'Admin', accent.tone)}
        {member(57, JORDAN, 'JR', 'Jordan', 'Member', 'slate')}
        <g className="fa-a-pop" style={at(0.9)}>
          {member(74, ALEX, 'A', 'Alex', 'Invited', 'amber')}
        </g>
        {/* The team's shared folder, everyone's to open. */}
        <Panel x={186} y={18} w={100} h={60} />
        <Glyph x={196} y={26} className={accent.folder} scale={2.2}>
          {FOLDER_PATHS}
        </Glyph>
        <text className={TEXT} x="226" y="40" fontSize="7.5" fontWeight="700">
          Design
        </text>
        <text className={MUTED} x="226" y="49" fontSize="6.5">
          {shelf}
        </text>
        <Avatar cx={198} cy={64} r={4.5} color={you} initials="TM" />
        <Avatar cx={206} cy={64} r={4.5} color={JORDAN} initials="JR" />
        <g className="fa-a-pop" style={at(0.9)}>
          <Avatar cx={214} cy={64} r={4.5} color={ALEX} initials="A" />
        </g>
      </Scene>
    );
  }

  /** Links that expire on their own: one counting down its days, one lapsed and extended. */
  function ExpiryArt() {
    return (
      <Scene>
        <Panel x={40} y={6} w={220} h={84} />
        <Glyph x={50} y={13} className={accent.glyph}>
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
        <circle className={accent.track} cx="196" cy="42" r="5" fill="none" strokeWidth="2" />
        <circle
          className={`fa-a-drain ${accent.ring}`}
          cx="196"
          cy="42"
          r="5"
          fill="none"
          strokeWidth="2"
          strokeDasharray="31.4"
          transform="rotate(-90 196 42)"
        />
        <text className={accent.ink} x="205" y="44.4" fontSize="6.5" fontWeight="700">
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
        <Pointer x={226} y={72} color={you} className="fa-a-move" style={from(20, 20, 0)} />
      </Scene>
    );
  }

  /** Stop sharing on demand: switch the link off and the item is yours again. */
  function RevokeArt() {
    return (
      <Scene>
        <Panel x={50} y={10} w={200} h={76} />
        <Glyph x={60} y={17} className={accent.glyph}>
          {LINK_PATHS}
        </Glyph>
        <text className={TEXT} x="73" y="24.5" fontSize="8" fontWeight="700">
          Share link
        </text>
        {/* The switch: on, then off. */}
        <g className="fa-a-out" style={at(0.6)}>
          <rect className={accent.solid} x="220" y="16" width="20" height="11" rx="5.5" />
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
            {`${host}/d/9fk2`}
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
            {`${host}/d/9fk2`}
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
        <Pointer x={232} y={23} color={you} className="fa-a-move" style={from(-24, 44, 0)} />
      </Scene>
    );
  }

  return { ShareLinksArt, TeamsArt, ExpiryArt, RevokeArt };
}

/** The sharing art of a product in the shared sky, where anyone can hold any kind of link. */
export const skySharingArt = (binding: Omit<SharingArtBinding<'sky'>, 'accent' | 'Pill'>) =>
  createSharingArt({ Pill: PlainPill, ...binding, accent: SKY });

const ROSE = { you: YOU_ROSE, participantsCan: 'Can add', viewers: true };

/** Editor, participant and view-only links in livedesign and livesites. */
export function ShareLinksArt({ host }: { host: string }) {
  return skySharingArt({ ...ROSE, host, shelf: null }).ShareLinksArt();
}

/** Teams in livedesign and livesites: a shared space with its people, and its folder of `items`. */
export function TeamsArt({ items }: { items: string }) {
  return skySharingArt({ ...ROSE, host: '', shelf: <>12 {items}</> }).TeamsArt();
}
