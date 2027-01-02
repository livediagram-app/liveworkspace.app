// The small parts every card is made of.
import * as Icon from './icons';
import type { Sentiment, PersonStyle } from '@livemanage/people';
import { Chip, GlyphDisc, Tooltip } from '@liveworkspace/ui';
import { useState, type ButtonHTMLAttributes, type ComponentProps, type ReactNode } from 'react';

const FOCUS =
  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-own-ink';

export function Card({ className = '', ...rest }: ComponentProps<'section'>) {
  return (
    <section
      className={`min-w-0 rounded-[18px] border border-edge bg-card p-[22px] shadow-card max-sm:p-4 ${className}`}
      {...rest}
    />
  );
}

export const CardTitle = ({ children }: { children: ReactNode }) => (
  <h2 className="text-lg leading-snug font-bold tracking-tight text-ink">{children}</h2>
);

const BUTTON = `inline-flex shrink-0 cursor-pointer items-center justify-center gap-2 whitespace-nowrap font-semibold transition-[filter,background-color,border-color] duration-150 disabled:cursor-default disabled:opacity-50 ${FOCUS}`;

const LOOKS = {
  /** The person's own colour: one main thing to do. */
  own: 'min-h-[46px] rounded-xl bg-own-fill px-[18px] text-[15px] text-own-on hover:brightness-95 active:brightness-90 dark:hover:brightness-110',
  plain:
    'min-h-11 rounded-[10px] border border-edge bg-card px-4 text-sm font-medium text-ink hover:bg-inner',
  banner:
    'min-h-[46px] rounded-xl border border-white/45 bg-[rgb(6_16_36/0.38)] px-[18px] text-[15px] text-white hover:bg-[rgb(6_16_36/0.55)] focus-visible:outline-white',
  bannerMain:
    'min-h-[46px] rounded-xl border border-white bg-white px-[18px] text-[15px] text-[#12233f] hover:bg-white/90 focus-visible:outline-white',
  text: 'min-h-11 rounded-lg text-sm text-own-ink hover:underline',
  icon: 'size-11 rounded-[10px] text-muted hover:bg-inner hover:text-ink',
} as const;

export function Press({
  look,
  className = '',
  ...rest
}: { look: keyof typeof LOOKS } & ComponentProps<'button'>) {
  return <button type="button" className={`${BUTTON} ${LOOKS[look]} ${className}`} {...rest} />;
}

const TINTS = {
  own: 'bg-own-tint text-own-ink',
  good: 'bg-good text-good-ink',
  okay: 'bg-okay text-okay-ink',
  bad: 'bg-bad text-bad-ink',
  blue: 'bg-blue text-blue-ink',
  teal: 'bg-teal text-teal-ink',
  slate: 'bg-slate text-slate-ink',
} as const;
export type Tint = keyof typeof TINTS;
export const tintClass = (tint: Tint) => TINTS[tint];

export const IconBox = ({
  tint,
  size = 30,
  children,
}: {
  tint: Tint;
  size?: number;
  children: ReactNode;
}) => (
  <span
    aria-hidden
    style={{ width: size, height: size }}
    className={`flex shrink-0 items-center justify-center rounded-[9px] ${TINTS[tint]}`}
  >
    {children}
  </span>
);

export const Pill = ({
  tint = 'slate',
  icon,
  children,
}: {
  tint?: Tint;
  icon?: ReactNode;
  children: ReactNode;
}) => (
  <Chip
    height={26}
    icon={icon}
    className={`max-w-full px-3 text-[13px] font-semibold ${TINTS[tint]}`}
  >
    <span className="truncate">{children}</span>
  </Chip>
);

export const FEELINGS: Readonly<Record<Sentiment, { word: string; tint: Tint }>> = {
  rough: { word: 'Rough', tint: 'bad' },
  tough: { word: 'Tough', tint: 'bad' },
  okay: { word: 'Okay', tint: 'okay' },
  good: { word: 'Good', tint: 'good' },
  great: { word: 'Great', tint: 'good' },
};

const MOUTHS: Readonly<Record<Sentiment, string>> = {
  rough: 'M8 16.6c1-2 2.4-2.9 4-2.9s3 .9 4 2.9M7.6 7.8l2.2 1.1M16.4 7.8l-2.2 1.1',
  tough: 'M8 16.4c1-1.7 2.4-2.5 4-2.5s3 .8 4 2.5',
  okay: 'M8.4 15h7.2',
  good: 'M8 13.8c1 1.7 2.4 2.5 4 2.5s3-.8 4-2.5',
  great: 'M7.6 13.2h8.8c-.4 2.4-2 3.8-4.4 3.8s-4-1.4-4.4-3.8z',
};

/** A face says its word to a screen reader, unless the word is already beside it. */
export function Face({
  sentiment,
  size = 24,
  labelled = false,
}: {
  sentiment: Sentiment;
  size?: number;
  labelled?: boolean;
}) {
  const { word, tint } = FEELINGS[sentiment];
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      strokeWidth="1.9"
      strokeLinecap="round"
      className={`block shrink-0 rounded-full ${TINTS[tint]}`}
      stroke="currentColor"
      {...(labelled ? { 'aria-hidden': true } : { role: 'img', 'aria-label': word })}
    >
      <circle cx="12" cy="12" r="10" />
      <path d={MOUTHS[sentiment]} />
      <path d="M9 9.6v.4M15 9.6v.4" />
    </svg>
  );
}

/** The person's photo, or their initials on their own file's colour where `photo` is null. Undefined is one still
 *  loading. Their name is always beside it, so it says nothing itself. */
export function Portrait({
  name,
  colour,
  size,
  ring = 4,
  photo,
}: {
  name: string;
  colour: PersonStyle['colour'];
  size: number;
  ring?: number;
  photo: string | null | undefined;
}) {
  const frame = {
    width: size,
    height: size,
    borderRadius: size * 0.23,
    ...(ring ? { boxShadow: `0 0 0 ${ring}px #fff, 0 6px 18px rgb(4 12 28 / 0.4)` } : {}),
  };
  if (photo)
    return (
      <img
        src={photo}
        alt=""
        width={size}
        height={size}
        style={frame}
        className="block shrink-0 object-cover"
      />
    );
  return (
    <span
      aria-hidden
      data-person-colour={colour}
      style={{ ...frame, fontSize: size * 0.4 }}
      className="flex shrink-0 items-center justify-center bg-own-fill font-bold tracking-tight text-own-on select-none"
    >
      {photo === null ? (
        <span className="text-optical-centre">{initialsOf(name) || '?'}</span>
      ) : null}
    </span>
  );
}

export const initialsOf = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .flatMap((word, i, all) => (i === 0 || i === all.length - 1 ? [word[0] ?? ''] : []))
    .join('')
    .toUpperCase();

/** Whose action it is: the person's own in teal, an account's in indigo. */
export const Whose = ({
  name,
  theirs,
  size = 24,
}: {
  name: string;
  theirs: boolean;
  size?: number;
}) => (
  <Tooltip label={name}>
    <GlyphDisc
      size={size}
      role="img"
      aria-label={`For ${name}`}
      className={`font-bold text-white ${theirs ? 'bg-[#0f766e]' : 'bg-[#4338ca]'}`}
      style={{ fontSize: size * 0.38 }}
    >
      {initialsOf(name)}
    </GlyphDisc>
  </Tooltip>
);

export function TickBox({
  done,
  label,
  ...rest
}: { done: boolean; label: string } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={done}
      aria-label={label}
      className={`relative mt-px flex size-[22px] shrink-0 cursor-pointer items-center justify-center rounded-[7px] border-[1.5px] touch-target disabled:cursor-default ${FOCUS} ${done ? 'border-own-fill bg-own-fill text-own-on' : 'border-box bg-transparent text-transparent enabled:hover:text-muted'}`}
      {...rest}
    >
      <Icon.Tick aria-hidden weight={3} />
    </button>
  );
}

/** A bar out of a whole, in the person's colour. */
export const Bar = ({ share }: { share: number }) => (
  <div aria-hidden className="h-2 overflow-hidden rounded-full bg-inner">
    <div className="h-full rounded-full bg-own-fill" style={{ width: `${share * 100}%` }} />
  </div>
);

/** How many are done out of all, in the person's colour. */
export function Ring({ done, all, size = 64 }: { done: number; all: number; size?: number }) {
  const round = 2 * Math.PI * 26;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden className="shrink-0">
      <circle cx="32" cy="32" r="26" fill="none" strokeWidth="8" className="stroke-own-tint" />
      <circle
        cx="32"
        cy="32"
        r="26"
        fill="none"
        strokeWidth="8"
        strokeLinecap="round"
        transform="rotate(-90 32 32)"
        strokeDasharray={`${all ? (done / all) * round : 0} ${round}`}
        className={`stroke-own-fill ${done ? '' : 'opacity-0'}`}
      />
      <text x="32" y="38" textAnchor="middle" className="fill-ink text-[17px] font-bold">
        {done}
      </text>
    </svg>
  );
}

/** A box under a heading, with a button that folds it. */
export function Fold({
  mark,
  title,
  line,
  start = true,
  children,
}: {
  mark: ReactNode;
  title: string;
  line: string;
  /** Open from the start. */
  start?: boolean;
  children: ReactNode;
}) {
  const [shown, setShown] = useState(start);
  return (
    <Card aria-label={title} className="flex flex-col gap-4">
      <div className="flex items-center gap-3">
        {mark}
        <div className="min-w-0 flex-1">
          <h3 className="text-[17px] leading-snug font-bold tracking-tight wrap-anywhere text-ink">
            {title}
          </h3>
          <p className="text-[13px] text-body tabular-nums">{line}</p>
        </div>
        <GlyphButton
          label={shown ? `Hide ${title}` : `Show ${title}`}
          aria-expanded={shown}
          onClick={() => setShown((now) => !now)}
        >
          <Icon.Down className={`transition-transform ${shown ? 'rotate-180' : ''}`} />
        </GlyphButton>
      </div>
      {shown ? children : null}
    </Card>
  );
}

export const Quiet = ({
  children,
  className = '',
}: {
  children: ReactNode;
  className?: string;
}) => <p className={`text-sm leading-relaxed text-body ${className}`}>{children}</p>;

export const Label = ({ children }: { children: string }) => (
  <h3 className="text-sm font-semibold text-ink">{children}</h3>
);

/** A field's look, shared by every form over the page. */
export const FIELD =
  'w-full rounded-xl border border-edge bg-card px-3 text-[15px] text-ink placeholder:text-muted focus-visible:border-own-edge focus-visible:outline-2 focus-visible:outline-own-ink disabled:opacity-60 aria-invalid:scroll-mt-12 aria-invalid:scroll-mb-12 aria-invalid:border-wrong aria-invalid:shadow-[inset_0_0_0_1px_var(--wrong)] aria-invalid:focus-visible:border-wrong aria-invalid:focus-visible:shadow-none aria-invalid:focus-visible:outline-wrong phone:text-base';
export const LINE_FIELD = `${FIELD} h-11`;
export const NOTE_FIELD = `${FIELD} field-sizing-content min-h-24 resize-y py-2.5 leading-relaxed`;

/** An icon that is a button. Its name is its tooltip too. */
export const GlyphButton = ({ label, ...rest }: { label: string } & ComponentProps<'button'>) => (
  <Tooltip label={label}>
    <Press look="icon" aria-label={label} {...rest} />
  </Tooltip>
);
