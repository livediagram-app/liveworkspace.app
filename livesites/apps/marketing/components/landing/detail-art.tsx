import type { ReactNode } from 'react';
import { FONT } from '@liveworkspace/marketing-site/lib/art-tokens';

// The site details grid's art (components/landing/SiteDetails.tsx): each detail as the one control or moment it is
// about, drawn small in SVG in the brand's cyan, with the page white in light and slate in dark (classes, so it follows
// the page's appearance). Decoration: the card's words carry the meaning, so every picture is hidden.

const PAGE = 'fill-white dark:fill-slate-800';
const EDGE = 'stroke-slate-200 dark:stroke-slate-700';
const LINE = 'fill-slate-200 dark:fill-slate-600';
const SOFT = 'fill-slate-100 dark:fill-slate-700/60';
const INK = 'fill-slate-700 dark:fill-slate-200';
const TEXT = 'fill-slate-600 dark:fill-slate-300';
const BRAND = 'fill-brand-700 dark:fill-brand-400';
const BRAND_STROKE = 'stroke-brand-700 dark:stroke-brand-400';
const BRAND_TINT = 'fill-brand-100 dark:fill-brand-500/25';

function Art({ children }: { children: ReactNode }) {
  return (
    <svg viewBox="0 0 280 120" aria-hidden focusable="false" className="block h-auto w-full">
      {children}
    </svg>
  );
}

/** A Contact form's answer arriving two ways: as an email and as a card in a plan. */
export function ContactDetailArt() {
  return (
    <Art>
      <rect x={16} y={14} width={104} height={92} rx={8} className={`${PAGE} ${EDGE}`} />
      <rect x={28} y={26} width={48} height={5} rx={2.5} className={INK} />
      <rect x={28} y={38} width={80} height={10} rx={3} className={SOFT} />
      <rect x={28} y={53} width={80} height={22} rx={3} className={SOFT} />
      <rect x={28} y={82} width={40} height={12} rx={6} className={BRAND} />
      <path
        d="M124 60 C 146 60, 146 34, 166 34 M124 60 C 146 60, 146 86, 166 86"
        fill="none"
        strokeWidth={1.75}
        strokeDasharray="4 4"
        strokeLinecap="round"
        className={BRAND_STROKE}
      />
      <g>
        <rect x={170} y={16} width={96} height={36} rx={7} className={`${PAGE} ${EDGE}`} />
        <rect x={180} y={25} width={20} height={14} rx={2} className={BRAND_TINT} />
        <path d="M180 26 L190 33 L200 26" fill="none" strokeWidth={1.5} className={BRAND_STROKE} />
        <rect x={206} y={26} width={50} height={4} rx={2} className={INK} />
        <rect x={206} y={34} width={36} height={3} rx={1.5} className={LINE} />
        <text x={180} y={47} fontFamily={FONT} fontSize={6.5} className={TEXT}>
          Reply-To: the visitor
        </text>
      </g>
      <g>
        <rect x={170} y={68} width={96} height={36} rx={7} className={`${PAGE} ${EDGE}`} />
        <rect x={180} y={77} width={26} height={6} rx={3} fill="#7c3aed" fillOpacity={0.8} />
        <rect x={180} y={88} width={70} height={4} rx={2} className={INK} />
        <rect x={180} y={95} width={46} height={3} rx={1.5} className={LINE} />
      </g>
    </Art>
  );
}

/** The draft in Preview: a thin bar over the page, the phone menu open, and forms off. */
export function PreviewDetailArt() {
  return (
    <Art>
      <rect x={16} y={10} width={248} height={100} rx={8} className={`${PAGE} ${EDGE}`} />
      <rect x={16} y={10} width={248} height={18} rx={8} className={BRAND_TINT} />
      <rect x={16} y={20} width={248} height={8} className={BRAND_TINT} />
      <circle cx={28} cy={19} r={3} className={BRAND} />
      <text x={36} y={21.5} fontFamily={FONT} fontSize={7} fontWeight={600} className={INK}>
        Preview
      </text>
      <rect x={190} y={14} width={64} height={10} rx={5} className={PAGE} />
      <text x={198} y={21.3} fontFamily={FONT} fontSize={6} className={TEXT}>
        Forms are off
      </text>
      <rect x={30} y={40} width={86} height={8} rx={4} className={INK} />
      <rect x={30} y={54} width={110} height={4} rx={2} className={LINE} />
      <rect x={30} y={62} width={94} height={4} rx={2} className={LINE} />
      <rect x={30} y={76} width={44} height={14} rx={7} className={BRAND} />
      {/* A phone, its menu open over the page. */}
      <rect
        x={176}
        y={34}
        width={64}
        height={70}
        rx={9}
        className={`${PAGE} ${EDGE}`}
        strokeWidth={1.5}
      />
      <rect x={182} y={42} width={52} height={56} rx={4} className={SOFT} />
      <rect x={188} y={48} width={22} height={4} rx={2} className={INK} />
      {[60, 70, 80].map((y, i) => (
        <rect
          key={y}
          x={188}
          y={y}
          width={i === 0 ? 34 : 28}
          height={4}
          rx={2}
          className={i === 0 ? BRAND : LINE}
        />
      ))}
    </Art>
  );
}

/** A domain connected: the free address and your own, HTTPS set up. */
export function DomainDetailArt() {
  const bar = (y: number, text: string, on: boolean) => (
    <g>
      <rect
        x={30}
        y={y}
        width={220}
        height={26}
        rx={13}
        className={on ? `${PAGE} ${BRAND_STROKE}` : `${PAGE} ${EDGE}`}
        strokeWidth={on ? 1.5 : 1}
      />
      <rect x={42} y={y + 8} width={8} height={9} rx={2} className={on ? BRAND : LINE} />
      <text x={58} y={y + 16.5} fontFamily={FONT} fontSize={8.5} className={on ? INK : TEXT}>
        {text}
      </text>
    </g>
  );
  return (
    <Art>
      {bar(18, 'livesites.app/live/harbourandhearth', false)}
      {bar(58, 'harbourandhearth.co.uk', true)}
      <rect
        x={190}
        y={91}
        width={60}
        height={14}
        rx={7}
        className="fill-emerald-100 dark:fill-emerald-500/20"
      />
      <circle cx={199} cy={98} r={2.5} className="fill-emerald-600 dark:fill-emerald-400" />
      <text
        x={205}
        y={100.5}
        fontFamily={FONT}
        fontSize={6.5}
        fontWeight={600}
        className="fill-emerald-800 dark:fill-emerald-200"
      >
        HTTPS ready
      </text>
    </Art>
  );
}

/** A comment pinned to a section, a teammate mentioned in its thread. */
export function CommentsDetailArt() {
  return (
    <Art>
      <rect x={16} y={14} width={160} height={92} rx={8} className={`${PAGE} ${EDGE}`} />
      <rect x={28} y={26} width={136} height={40} rx={5} className={SOFT} strokeDasharray="4 3" />
      <rect
        x={28}
        y={26}
        width={136}
        height={40}
        rx={5}
        fill="none"
        strokeWidth={1.5}
        className={BRAND_STROKE}
      />
      <rect x={38} y={36} width={64} height={6} rx={3} className={INK} />
      <rect x={38} y={48} width={96} height={4} rx={2} className={LINE} />
      <rect x={28} y={76} width={120} height={4} rx={2} className={LINE} />
      <rect x={28} y={86} width={90} height={4} rx={2} className={LINE} />
      <circle cx={164} cy={26} r={9} fill="#ec4899" />
      <text
        x={164}
        y={29}
        textAnchor="middle"
        fontFamily={FONT}
        fontSize={7.5}
        fontWeight={700}
        fill="#fff"
      >
        SO
      </text>
      <rect x={160} y={44} width={106} height={56} rx={8} className={`${PAGE} ${EDGE}`} />
      <text x={170} y={60} fontFamily={FONT} fontSize={7} fontWeight={600} className={INK}>
        Sam Okafor
      </text>
      <text x={170} y={73} fontFamily={FONT} fontSize={7} className={TEXT}>
        Can we say 7am here?
      </text>
      <rect x={170} y={81} width={40} height={11} rx={5.5} className={BRAND_TINT} />
      <text x={175} y={88.8} fontFamily={FONT} fontSize={6.5} fontWeight={600} className={BRAND}>
        @Priya
      </text>
    </Art>
  );
}

/** An agent at work: its request, then the tool calls it makes on the site. */
export function AgentsDetailArt() {
  const call = (y: number, name: string) => (
    <g>
      <rect x={40} y={y} width={200} height={18} rx={5} className={SOFT} />
      <circle cx={51} cy={y + 9} r={3} className="fill-emerald-500" />
      <text x={60} y={y + 12} fontFamily="ui-monospace, monospace" fontSize={7.5} className={TEXT}>
        {name}
      </text>
    </g>
  );
  return (
    <Art>
      <rect x={16} y={8} width={248} height={104} rx={8} className={`${PAGE} ${EDGE}`} />
      <rect x={110} y={18} width={140} height={20} rx={10} className={BRAND} />
      <text
        x={120}
        y={31}
        fontFamily={FONT}
        fontSize={7.5}
        className="fill-white dark:fill-slate-950"
      >
        Add our opening hours to Visit
      </text>
      {call(46, 'find_items  Harbour & Hearth')}
      {call(68, 'read_item   /visit')}
      {call(90, 'change_with_app_tool  add Hours')}
    </Art>
  );
}

/** Shuffle: three looks of one page, the locked colour kept in each. */
export function ShuffleDetailArt() {
  const looks = [
    { bg: '#f5efe6', ink: '#1c1917', accent: '#9a3412', r: 2 },
    { bg: '#ecfeff', ink: '#083344', accent: '#9a3412', r: 7 },
    { bg: '#1c1917', ink: '#f5efe6', accent: '#9a3412', r: 4 },
  ];
  return (
    <Art>
      {looks.map((l, i) => (
        <g key={i} transform={`translate(${16 + i * 86} ${i === 1 ? 8 : 16})`}>
          <rect width={76} height={i === 1 ? 100 : 88} rx={8} fill={l.bg} className={EDGE} />
          <rect x={10} y={14} width={40} height={6} rx={3} fill={l.ink} />
          <rect x={10} y={26} width={56} height={3} rx={1.5} fill={l.ink} fillOpacity={0.35} />
          <rect x={10} y={33} width={46} height={3} rx={1.5} fill={l.ink} fillOpacity={0.35} />
          <rect x={10} y={44} width={30} height={11} rx={l.r} fill={l.accent} />
          <rect x={10} y={64} width={56} height={14} rx={l.r} fill={l.ink} fillOpacity={0.08} />
        </g>
      ))}
    </Art>
  );
}
