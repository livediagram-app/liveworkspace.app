// The figure tiles' pictures (docs/specs/030-knowledgebase/insights.md "The figure tiles", Work Tracker 1704): three
// named rows at each Needs Attention tile's foot, a name, a bar and a figure, and Connected Agents' share bar. Each is
// hidden from screen readers; its words are said as the tile's description (FigureTiles passes them as `spoken`).
import type { ReactNode } from 'react';
import {
  CONFLICT_BAR_DAYS,
  daysOpenText,
  type AgentShare,
  type ConflictTileRow,
  type QuestionRow,
  type WaitBuckets,
} from '@/lib/knowledge-ask/tile-visuals';
import { NoneIcon } from './insights-icons';
import { AGENT_BG, PEOPLE_BG } from './ReadsSparkline';

const STRIP = 'mt-2 block h-7';
const CAPTION =
  'mt-1 flex min-w-0 items-center gap-1.5 text-[11px] leading-4 text-slate-500 dark:text-slate-400';
const BAR = 'flex h-2 gap-px overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800';

/** The agents' tones, most reading first, then Others in grey: light to dark steps apart in both themes. */
const AGENT_TONES = [
  'bg-brand-700 dark:bg-brand-300',
  'bg-brand-500 dark:bg-brand-400',
  'bg-brand-400 dark:bg-brand-600',
  'bg-brand-200 dark:bg-brand-800',
];
const OTHERS_TONE = 'bg-slate-300 dark:bg-slate-600';

// A piece of a bar: its share of the width, never thinner than 2px so a small share still shows.
const piece = (share: number) => ({ flexGrow: share, flexBasis: 0, minWidth: 2 });

function Dot({ tone }: { tone: string }) {
  return <span aria-hidden className={`h-1.5 w-1.5 shrink-0 rounded-full ${tone}`} />;
}

/** Connected Agents: each agent's share of this week's agent reads, and who reads most. */
export function AgentShareBar({
  shares,
  caption,
}: {
  shares: readonly AgentShare[];
  caption: string;
}) {
  // Others is only ever the fifth piece, past the four tones.
  const tone = (at: number) => AGENT_TONES[at] ?? OTHERS_TONE;
  return (
    <span aria-hidden data-tile-visual="agents" className={STRIP}>
      <span className={BAR}>
        {shares.map((share, at) => (
          <span key={share.name} className={tone(at)} style={piece(share.share)} />
        ))}
      </span>
      <span className={CAPTION}>
        {shares[0] ? <Dot tone={tone(0)} /> : null}
        <span className="truncate">{caption}</span>
      </span>
    </span>
  );
}

// Needs Attention's figure tiles (Work Tracker 1704): three rows each of a name, a bar and a figure, under a hairline at
// the tile's foot, then a foot line. The same grammar in all three, so the eye learns one way to read them.
const ROWS = 'mt-auto block border-t border-slate-100 pt-2.5 dark:border-slate-800';
const ROW = 'grid h-[26px] grid-cols-[minmax(0,1fr)_56px_52px] items-center gap-2.5';
const NAME = 'min-w-0 truncate text-[12.5px] leading-4 text-slate-700 dark:text-slate-200';
const FIGURE =
  'whitespace-nowrap text-right text-xs leading-4 tabular-nums text-slate-600 dark:text-slate-400';
const FOOT =
  'mt-1.5 flex min-w-0 items-center justify-between gap-2 text-[11px] leading-4 text-slate-500 dark:text-slate-400';
const TRACK = 'flex h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800';
const AMBER_FIGURE = 'font-semibold text-amber-800 dark:text-amber-300';

/** A bar's piece: its share of the track, never thinner than 2px while above 0. */
const share = (value: number, most: number) => ({
  width: `${Math.min(1, value / Math.max(1, most)) * 100}%`,
  minWidth: value > 0 ? 2 : 0,
});

function Row({
  name,
  bar,
  figure,
  data,
}: {
  name: ReactNode;
  bar: ReactNode;
  figure: ReactNode;
  data?: Record<string, string | number>;
}) {
  return (
    <span className={ROW} {...data}>
      <span className={NAME}>{name}</span>
      <span className={TRACK}>{bar}</span>
      <span className={FIGURE}>{figure}</span>
    </span>
  );
}

function Key() {
  return (
    <span className="flex shrink-0 items-center gap-2.5">
      <span className="flex items-center gap-1">
        <Dot tone={PEOPLE_BG} />
        People
      </span>
      <span className="flex items-center gap-1">
        <Dot tone={AGENT_BG} />
        Agents
      </span>
    </span>
  );
}

const more = (n: number) => (n > 0 ? `+${n.toLocaleString('en')} more` : '');

/** A tile with nothing waiting: a tick and what lands there, at its foot. */
export function TileEmpty({ kind, words }: { kind: string; words: string }) {
  return (
    <span
      aria-hidden
      data-tile-visual={kind}
      data-tile-empty=""
      className="mt-auto flex items-start gap-2 border-t border-slate-100 pt-3 text-xs leading-[17px] text-slate-600 dark:border-slate-800 dark:text-slate-400"
    >
      <span className="mt-px flex shrink-0 text-brand-700 dark:text-brand-300">
        <NoneIcon />
      </span>
      {words}
    </span>
  );
}

/** Open Questions: the most asked by name, each its asks, the bar people and agents apart. */
export function QuestionTileRows({
  rows,
  most,
  more: rest,
}: {
  rows: readonly QuestionRow[];
  most: number;
  more: number;
}) {
  return (
    <span aria-hidden data-tile-visual="questions" className={ROWS}>
      {rows.map((row) => (
        <Row
          key={row.key}
          data={{ 'data-question-row': row.asked }}
          name={row.question}
          bar={
            <>
              <span className={PEOPLE_BG} style={share(row.people, most)} />
              <span className={AGENT_BG} style={share(row.agents, most)} />
            </>
          }
          figure={row.asked.toLocaleString('en')}
        />
      ))}
      <span className={FOOT}>
        <span>{more(rest)}</span>
        <Key />
      </span>
    </span>
  );
}

/** Pages That Disagree: the pairs open longest, "A ≠ B", the bar their days open, amber from a week. */
export function ConflictTileRows({
  rows,
  more: rest,
}: {
  rows: readonly ConflictTileRow[];
  more: number;
}) {
  return (
    <span aria-hidden data-tile-visual="conflicts" className={ROWS}>
      {rows.map((row) => (
        <Row
          key={row.id}
          data={{ 'data-conflict-days': row.days }}
          name={
            <>
              {row.a} <span className="px-0.5 font-bold text-amber-800 dark:text-amber-300">≠</span>{' '}
              {row.b}
            </>
          }
          bar={
            <span
              className={row.old ? 'bg-amber-500' : 'bg-slate-300 dark:bg-slate-600'}
              style={share(Math.max(row.days, 0.15), CONFLICT_BAR_DAYS)}
            />
          }
          figure={
            <span className={row.old ? AMBER_FIGURE : undefined}>{daysOpenText(row.days)}</span>
          }
        />
      ))}
      <span className={FOOT}>
        <span>{more(rest)}</span>
        <span className="truncate">Bar: days open, amber from a week</span>
      </span>
    </span>
  );
}

const BUCKETS = [
  { key: 'today', name: 'Today', tone: 'bg-slate-200 dark:bg-slate-700' },
  { key: 'week', name: 'This week', tone: 'bg-slate-500 dark:bg-slate-400' },
  { key: 'older', name: 'A week or more', tone: 'bg-amber-500' },
] as const;

/** Suggested Edits: how many have waited since today, this week, and a week or more. */
export function WaitTileRows({ buckets }: { buckets: WaitBuckets }) {
  const most = Math.max(1, buckets.today, buckets.week, buckets.older);
  return (
    <span aria-hidden data-tile-visual="suggestions" className={ROWS}>
      {BUCKETS.map((bucket) => {
        const value = buckets[bucket.key];
        return (
          <Row
            key={bucket.key}
            data={{ 'data-wait-bucket': bucket.key }}
            name={bucket.name}
            bar={<span className={bucket.tone} style={share(value, most)} />}
            figure={
              <span className={bucket.key === 'older' && value > 0 ? AMBER_FIGURE : undefined}>
                {value.toLocaleString('en')}
              </span>
            }
          />
        );
      })}
      <span className={FOOT}>
        <span className="truncate">Edits by how long they have waited</span>
      </span>
    </span>
  );
}
