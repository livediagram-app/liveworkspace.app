import type { CSSProperties, ReactNode } from 'react';
import { Label, Lift } from '@liveworkspace/help-site/art/primitives';

// The pieces of livepeople's figures (livepeople/docs/specs/018-help/help.md): cards, buttons, moods, a portrait, the
// banner and the rows a person's file is made of. Pure drawing, in scene units.

/** Gold fills carry dark ink, never white (livepeople/docs/specs/004-interface-design/colour.md). */
export const GOLD = '#f5c518';
export const INK = '#2a1f00';
const HAIR = 0.75;

/** Text on gold, dark in both appearances. */
export function OnGold({
  x,
  y,
  size = 8.5,
  anchor = 'middle',
  children,
}: {
  x: number;
  y: number;
  size?: number;
  anchor?: 'start' | 'middle' | 'end';
  children: ReactNode;
}) {
  return (
    <g style={{ '--gold-ink': INK } as CSSProperties}>
      <Label x={x} y={y} size={size} weight={700} anchor={anchor} className="fill-(--gold-ink)">
        {children}
      </Label>
    </g>
  );
}

export function Card({
  x,
  y,
  w,
  h,
  r = 9,
  lift = false,
  gold = false,
  children,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  r?: number;
  lift?: boolean;
  gold?: boolean;
  children?: ReactNode;
}) {
  return (
    <g>
      {lift ? <Lift x={x} y={y} w={w} h={h} r={r} /> : null}
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={r}
        className={gold ? 'fill-white stroke-brand-500' : 'fill-white stroke-slate-200'}
        strokeWidth={gold ? 1.2 : HAIR}
      />
      {children}
    </g>
  );
}

/** Words in the figure's body size; `strong` for a title, `muted` for a line under one. */
export function T({
  x,
  y,
  size = 8.5,
  bold = false,
  tone,
  anchor,
  children,
}: {
  x: number;
  y: number;
  size?: number;
  bold?: boolean;
  tone?: 'body' | 'muted' | 'strong' | 'accent';
  anchor?: 'start' | 'middle' | 'end';
  children: ReactNode;
}) {
  return (
    <Label
      x={x}
      y={y}
      size={size}
      weight={bold ? 700 : 500}
      tone={tone ?? (bold ? 'strong' : 'body')}
      anchor={anchor}
    >
      {children}
    </Label>
  );
}

/** Bars standing in for lines of writing. */
export function Lines({ x, y, widths }: { x: number; y: number; widths: readonly number[] }) {
  return (
    <>
      {widths.map((w, i) => (
        <rect
          key={i}
          x={x}
          y={y + i * 8}
          width={w}
          height={3.5}
          rx={1.75}
          className="fill-slate-200"
        />
      ))}
    </>
  );
}

export function Btn({
  x,
  y,
  w,
  h = 20,
  label,
  gold = false,
  size = 8.5,
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
  label: string;
  gold?: boolean;
  size?: number;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={6}
        className={gold ? undefined : 'fill-white stroke-slate-300'}
        style={gold ? { fill: GOLD } : undefined}
        strokeWidth={HAIR}
      />
      {gold ? (
        <OnGold x={x + w / 2} y={y + h / 2 + 0.4} size={size}>
          {label}
        </OnGold>
      ) : (
        <T x={x + w / 2} y={y + h / 2 + 0.4} size={size} bold anchor="middle">
          {label}
        </T>
      )}
    </g>
  );
}

const TONES = {
  gold: ['fill-brand-100 stroke-brand-200', 'fill-brand-800 dark:fill-(--help-art-brand-200)'],
  green: ['fill-emerald-100 stroke-emerald-200', 'fill-emerald-800 dark:fill-emerald-300'],
  red: ['fill-rose-100 stroke-rose-200', 'fill-rose-800 dark:fill-rose-300'],
  blue: [
    'fill-blue-100 stroke-blue-200 dark:fill-blue-950 dark:stroke-blue-900',
    'fill-blue-800 dark:fill-blue-300',
  ],
  slate: ['fill-slate-100 stroke-slate-200', 'fill-slate-700'],
} as const;
export type Tone = keyof typeof TONES;

export const pillW = (label: string, size = 7.5) => Math.ceil(label.length * size * 0.56 + 12);

export function Pill({
  x,
  y,
  label,
  tone = 'gold',
  size = 7.5,
  w = pillW(label, size),
  h = 13,
}: {
  x: number;
  y: number;
  label: string;
  tone?: Tone;
  size?: number;
  w?: number;
  h?: number;
}) {
  const [box, text] = TONES[tone];
  return (
    <g>
      <rect
        x={x}
        y={y - h / 2}
        width={w}
        height={h}
        rx={h / 2}
        className={box}
        strokeWidth={HAIR}
      />
      <Label x={x + w / 2} y={y + 0.4} anchor="middle" size={size} weight={600} className={text}>
        {label}
      </Label>
    </g>
  );
}

export const MOODS = ['Rough', 'Tough', 'Okay', 'Good', 'Great'] as const;
export type Mood = (typeof MOODS)[number];

const MOUTH: Record<Mood, string> = {
  Rough: 'M-4 4.5 Q0 -0.5 4 4.5',
  Tough: 'M-3.6 3.8 Q0 0.8 3.6 3.8',
  Okay: 'M-3.4 3 H3.4',
  Good: 'M-3.8 1.8 Q0 5.4 3.8 1.8',
  Great: 'M-4 1.4 H4 Q3.4 5.6 0 5.6 Q-3.4 5.6 -4 1.4Z',
};
const FACE: Record<Mood, string> = {
  Rough: 'fill-rose-100 stroke-rose-700 dark:stroke-rose-400',
  Tough: 'fill-rose-50 stroke-rose-600 dark:stroke-rose-400',
  Okay: 'fill-amber-100 stroke-amber-700 dark:stroke-amber-400',
  Good: 'fill-emerald-100 stroke-emerald-700 dark:stroke-emerald-400',
  Great: 'fill-emerald-100 stroke-emerald-700 dark:stroke-emerald-400',
};

/** How someone seemed: a face told apart by its mouth, not by colour alone. */
export function Face({ cx, cy, r = 9, mood }: { cx: number; cy: number; r?: number; mood: Mood }) {
  return (
    <g transform={`translate(${cx} ${cy}) scale(${r / 9})`} className={FACE[mood]}>
      <circle r={9} strokeWidth={1.5} />
      <circle cx={-3} cy={-2.2} r={0.8} />
      <circle cx={3} cy={-2.2} r={0.8} />
      <path
        d={MOUTH[mood]}
        strokeWidth={1.4}
        strokeLinecap="round"
        className={mood === 'Great' ? undefined : 'fill-none'}
      />
    </g>
  );
}

// A portrait is drawn in pixels from the file's id, never a photo: hair, face, eyes, mouth and shoulders.
const PIXELS = [
  '..hhhh..',
  '.hhhhhh.',
  '.hffffh.',
  '.hefefh.',
  '.hffffh.',
  '.hfmmfh.',
  '..ffff..',
  '.ssssss.',
];
const PEOPLE = {
  Priya: { h: '#2c1512', f: '#c98a58', s: '#0f9f8f' },
  Owen: { h: '#8a4b1f', f: '#f1c9a5', s: '#4453c8' },
  Ella: { h: '#d6a23a', f: '#f6d5b8', s: '#1f7a54' },
} as const;
export type PersonName = keyof typeof PEOPLE;

export function Portrait({
  x,
  y,
  size = 36,
  who = 'Priya',
}: {
  x: number;
  y: number;
  size?: number;
  who?: PersonName;
}) {
  const c = PEOPLE[who];
  const fill: Record<string, string> = { ...c, e: '#2c1512', m: '#a8443c' };
  const p = size / 8;
  return (
    <g>
      <rect x={x} y={y} width={size} height={size} rx={size * 0.22} style={{ fill: '#fbe08a' }} />
      {PIXELS.flatMap((row, j) =>
        [...row].map((k, i) =>
          k === '.' ? null : (
            <rect
              key={`${i}-${j}`}
              x={x + i * p}
              y={y + j * p}
              width={p + 0.2}
              height={p + (j === 7 ? 0 : 0.2)}
              style={{ fill: fill[k] }}
            />
          ),
        ),
      )}
    </g>
  );
}

const WAVE = [18, 8, 8, 18, 8, 8, 18, 28, 18, 8, 26, 10];

/** The banner: the person over the line their catchups drew. */
export function Banner({
  x,
  y,
  w,
  h = 58,
  who = 'Priya',
  name = 'Priya Nair',
  job = 'Senior Engineer, Storefront',
  children,
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
  who?: PersonName;
  name?: string;
  job?: string;
  children?: ReactNode;
}) {
  const step = w / (WAVE.length - 1);
  const at = (i: number, d: number) => `${x + i * step} ${y + 4 + WAVE[i]! * (h / 70) + d}`;
  const line = (d: number) =>
    `M${at(0, d)}${WAVE.slice(1)
      .map((_, k) => {
        const mid = x + (k + 0.5) * step;
        return ` C${mid} ${at(k, d).split(' ')[1]} ${mid} ${at(k + 1, d).split(' ')[1]} ${at(k + 1, d)}`;
      })
      .join('')}`;
  const pic = Math.min(38, h - 16);
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx={9} style={{ fill: '#6b4e00' }} />
      {[0, 4, 8, 12].map((d) => (
        <path
          key={d}
          d={line(d)}
          className="fill-none"
          style={{ stroke: '#f7d033', opacity: d ? 0.28 : 0.9 }}
          strokeWidth={d ? 0.6 : 1.3}
        />
      ))}
      <Portrait x={x + 9} y={y + h - pic - 8} size={pic} who={who} />
      <g className="help-art-as-drawn">
        <Label x={x + pic + 18} y={y + h - 26} size={12.5} weight={800} className="fill-white">
          {name}
        </Label>
        <Label x={x + pic + 18} y={y + h - 13} size={8} weight={500} className="fill-white">
          {job}
        </Label>
      </g>
      {children}
    </g>
  );
}

/** A record's mark on the rail, told apart by its shape as well as its colour. */
export type RecordKind = 'catchup' | 'performance' | 'meeting' | 'comment';
const RECORD: Record<RecordKind, [string, string, string]> = {
  catchup: [
    'fill-brand-100',
    'stroke-brand-800 dark:stroke-(--help-art-brand-200)',
    'M-4 -3.5 H4 V2.5 H-1.5 L-4 4.5 Z',
  ],
  performance: [
    'fill-blue-100 dark:fill-blue-950',
    'stroke-blue-700 dark:stroke-blue-300',
    'M-4.5 2.5 L-1.5 -0.5 L0.8 1.6 L4.5 -2.6 M1.6 -2.8 H4.6 V0.2',
  ],
  meeting: [
    'fill-teal-100 dark:fill-teal-950',
    'stroke-teal-700 dark:stroke-teal-300',
    'M-4 -3 H4 V4 H-4 Z M-4 -0.6 H4 M-2 -4.4 V-2 M2 -4.4 V-2',
  ],
  comment: ['fill-slate-200', 'stroke-slate-600', 'M-4 -4 H4 V1.5 L1.5 4 H-4 Z M1.5 4 V1.5 H4'],
};

export function Mark({
  cx,
  cy,
  kind,
  r = 9,
}: {
  cx: number;
  cy: number;
  kind: RecordKind;
  r?: number;
}) {
  const [ground, ink, d] = RECORD[kind];
  return (
    <g transform={`translate(${cx} ${cy}) scale(${r / 9})`}>
      <circle r={9} className={ground} />
      <path d={d} className={`fill-none ${ink}`} strokeWidth={1.1} strokeLinejoin="round" />
    </g>
  );
}

/** Someone with an account, by their initials. */
export function Who({
  cx,
  cy,
  initials,
  r = 6.5,
}: {
  cx: number;
  cy: number;
  initials: string;
  r?: number;
}) {
  const mine = initials === 'SO';
  return (
    <g className="help-art-as-drawn">
      <circle cx={cx} cy={cy} r={r} style={{ fill: mine ? '#4338ca' : '#0f766e' }} />
      <Label
        x={cx}
        y={cy + 0.4}
        anchor="middle"
        size={r * 0.85}
        weight={700}
        className="fill-white"
      >
        {initials}
      </Label>
    </g>
  );
}

/** An action: its tick box, its words, when it is due and whose it is. */
export function ActionRow({
  x,
  y,
  w,
  text,
  due,
  who,
  late = false,
  done = false,
}: {
  x: number;
  y: number;
  w: number;
  text: string;
  due?: string;
  who?: string;
  late?: boolean;
  done?: boolean;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y - 5}
        width={10}
        height={10}
        rx={3}
        className={done ? undefined : 'fill-white stroke-slate-500'}
        style={done ? { fill: GOLD } : undefined}
        strokeWidth={0.9}
      />
      {done ? (
        <path
          d={`M${x + 2.6} ${y + 0.2} l1.9 2 l3.2 -4`}
          className="fill-none"
          style={{ stroke: INK }}
          strokeWidth={1.3}
          strokeLinecap="round"
        />
      ) : null}
      <T x={x + 16} y={due ? y - 2.5 : y + 0.4} size={8.2} tone={done ? 'muted' : 'strong'}>
        {text}
      </T>
      {due ? (
        <Label
          x={x + 16}
          y={y + 7}
          size={7}
          weight={late ? 700 : 500}
          className={late ? 'fill-rose-700 dark:fill-rose-400' : 'fill-slate-500'}
        >
          {due}
        </Label>
      ) : null}
      {who ? <Who cx={x + w - 7} cy={y} initials={who} /> : null}
    </g>
  );
}

/** A reminder: its clock, its words and when it was set. */
export function ReminderRow({
  x,
  y,
  text,
  set,
}: {
  x: number;
  y: number;
  text: string;
  set?: string;
}) {
  return (
    <g>
      <rect x={x} y={y - 7} width={14} height={14} rx={4} className="fill-brand-100" />
      <g className="fill-none stroke-brand-800 dark:stroke-(--help-art-brand-200)" strokeWidth={1}>
        <circle cx={x + 7} cy={y + 0.6} r={3.6} />
        <path d={`M${x + 7} ${y - 1.2} v2 l1.4 0.8`} strokeLinecap="round" />
      </g>
      <T x={x + 20} y={set ? y - 2.5 : y + 0.4} size={8.2} tone="strong">
        {text}
      </T>
      {set ? (
        <T x={x + 20} y={y + 7} size={7} tone="muted">
          {set}
        </T>
      ) : null}
    </g>
  );
}

/** A field with its name above it. */
export function Field({
  x,
  y,
  w,
  name,
  value,
}: {
  x: number;
  y: number;
  w: number;
  name: string;
  value: string;
}) {
  return (
    <g>
      <T x={x} y={y} size={7.5} bold>
        {name}
      </T>
      <rect
        x={x}
        y={y + 7}
        width={w}
        height={18}
        rx={5}
        className="fill-white stroke-slate-300"
        strokeWidth={HAIR}
      />
      <T x={x + 7} y={y + 16.5} size={8.2}>
        {value}
      </T>
    </g>
  );
}

/** One of a row of choices: the chosen one in gold. */
export function Choice({
  x,
  y,
  w,
  h = 20,
  label,
  on = false,
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
  label: string;
  on?: boolean;
}) {
  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={6}
        className={on ? 'fill-brand-100 stroke-brand-700' : 'fill-white stroke-slate-200'}
        strokeWidth={on ? 1.2 : HAIR}
      />
      <T x={x + w / 2} y={y + h / 2 + 0.4} size={8} bold anchor="middle">
        {label}
      </T>
    </g>
  );
}

/** A quiet panel's heading. */
export function Head({ x, y, children }: { x: number; y: number; children: ReactNode }) {
  return (
    <T x={x} y={y} size={7.5} bold tone="muted">
      {children}
    </T>
  );
}
