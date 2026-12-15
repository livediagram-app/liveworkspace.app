// The card layouts in miniature (docs/specs/026-plan/item-types.md "Editing a type": Layout): one small drawing of
// the card panel per layout, its header, its columns and the shape of its signature part (the status track, the
// tiles, the chat column, the time bar), in the type's colour over slate neutrals. Decorative: the picker's tile
// names the layout in words.
import type { ReactNode } from 'react';
import type { CardPanelLayout } from '@liveplanner/items';

const W = 160;
const H = 96;

// Neutral parts, light and dark.
const PANEL = 'fill-white stroke-slate-200 dark:fill-slate-900 dark:stroke-slate-700';
const STRONG = 'fill-slate-400 dark:fill-slate-500';
const LINE = 'fill-slate-200 dark:fill-slate-700';
const SOFT = 'fill-slate-100 dark:fill-slate-800';
const BOX = 'fill-white stroke-slate-300 dark:fill-slate-900 dark:stroke-slate-600';

function Bar({
  x,
  y,
  w,
  h = 3,
  className = LINE,
}: {
  x: number;
  y: number;
  w: number;
  h?: number;
  className?: string;
}) {
  return <rect x={x} y={y} width={w} height={h} rx={h / 2} className={className} />;
}

// The panel's frame and its header: the type's glyph on its colour and the card's title line.
function Frame({ color, children }: { color: string; children: ReactNode }) {
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      width={W}
      height={H}
      aria-hidden
      focusable="false"
      className="h-auto w-full"
    >
      <rect x={0.5} y={0.5} width={W - 1} height={H - 1} rx={6} className={PANEL} />
      <rect x={8} y={7} width={6} height={6} rx={1.5} fill={color} />
      <Bar x={18} y={8.5} w={44} className={STRONG} />
      {children}
    </svg>
  );
}

// Command Center: a stepped status track across the top, the work on the left (title, two progress cards), the
// details in a column on the right, the comment box pinned at the bottom.
function CommandCenter({ color }: { color: string }) {
  return (
    <Frame color={color}>
      <rect x={8} y={18} width={34} height={5} rx={2.5} fill={color} />
      <rect x={44} y={18} width={34} height={5} rx={2.5} fill={color} />
      <rect x={80} y={18} width={34} height={5} rx={2.5} fill={color} opacity={0.4} />
      <rect x={116} y={18} width={36} height={5} rx={2.5} className={LINE} />
      <Bar x={8} y={30} w={84} h={4} className={STRONG} />
      <Bar x={8} y={38} w={70} />
      <Bar x={8} y={44} w={78} />
      {[8, 56].map((x, i) => (
        <g key={x}>
          <rect x={x} y={52} width={44} height={20} rx={3} className={BOX} />
          <Bar x={x + 5} y={57} w={20} />
          <rect x={x + 5} y={64} width={34} height={3} rx={1.5} className={LINE} />
          <rect x={x + 5} y={64} width={i === 0 ? 24 : 12} height={3} rx={1.5} fill={color} />
        </g>
      ))}
      <rect x={108} y={30} width={44} height={42} rx={3} className={SOFT} />
      {[35, 45, 55, 65].map((y) => (
        <g key={y}>
          <Bar x={113} y={y} w={12} />
          <Bar x={129} y={y} w={18} className={STRONG} />
        </g>
      ))}
      <rect x={8} y={78} width={144} height={11} rx={5.5} className={BOX} />
      <Bar x={14} y={82} w={50} />
      <circle cx={145} cy={83.5} r={3} fill={color} />
    </Frame>
  );
}

// Bento Hero: the cover behind the title, then the card's parts as tiles: two rings and a strip of days.
function BentoHero({ color }: { color: string }) {
  const ring = (cx: number, share: number) => {
    const r = 7;
    const round = 2 * Math.PI * r;
    return (
      <g>
        <circle
          cx={cx}
          cy={58}
          r={r}
          fill="none"
          strokeWidth={3}
          className="stroke-slate-200 dark:stroke-slate-700"
        />
        <circle
          cx={cx}
          cy={58}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={3}
          strokeLinecap="round"
          strokeDasharray={`${round * share} ${round}`}
          transform={`rotate(-90 ${cx} 58)`}
        />
      </g>
    );
  };
  return (
    <Frame color={color}>
      <rect x={8} y={18} width={144} height={26} rx={4} fill={color} opacity={0.85} />
      <rect x={14} y={28} width={70} height={5} rx={2.5} fill="#fff" />
      <rect x={14} y={36} width={44} height={3} rx={1.5} fill="#fff" opacity={0.7} />
      <rect x={8} y={48} width={46} height={20} rx={3} className={BOX} />
      <rect x={58} y={48} width={46} height={20} rx={3} className={BOX} />
      <rect x={108} y={48} width={44} height={40} rx={3} className={BOX} />
      {ring(20, 0.7)}
      {ring(70, 0.4)}
      <Bar x={31} y={54} w={18} className={STRONG} />
      <Bar x={31} y={60} w={14} />
      <Bar x={81} y={54} w={18} className={STRONG} />
      <Bar x={81} y={60} w={14} />
      <Bar x={113} y={53} w={30} className={STRONG} />
      <Bar x={113} y={59} w={34} />
      <Bar x={113} y={65} w={26} />
      <rect x={8} y={72} width={96} height={16} rx={3} className={BOX} />
      {Array.from({ length: 8 }, (_, i) => (
        <rect
          key={i}
          x={13 + i * 11}
          y={76}
          width={8}
          height={8}
          rx={1.5}
          {...(i === 2 || i === 3 || i === 5
            ? { fill: color, opacity: i === 5 ? 0.45 : 1 }
            : { className: LINE })}
        />
      ))}
    </Frame>
  );
}

// Work and Conversation: details on the left, the work in the middle, one chat on the right (a small switch above
// bubbles from either side, the reply box under them).
function WorkConversation({ color }: { color: string }) {
  return (
    <Frame color={color}>
      <rect x={8} y={18} width={30} height={70} rx={3} className={SOFT} />
      {[23, 32, 41, 50].map((y) => (
        <g key={y}>
          <Bar x={12} y={y} w={10} />
          <Bar x={12} y={y + 4} w={20} className={STRONG} />
        </g>
      ))}
      <Bar x={44} y={20} w={52} h={4} className={STRONG} />
      <Bar x={44} y={28} w={56} />
      <Bar x={44} y={34} w={48} />
      <Bar x={44} y={40} w={54} />
      <rect x={44} y={48} width={56} height={22} rx={3} className={BOX} />
      <rect x={49} y={53} width={4} height={4} rx={1} fill={color} />
      <Bar x={56} y={53.5} w={30} />
      <rect x={49} y={61} width={4} height={4} rx={1} className={LINE} />
      <Bar x={56} y={61.5} w={24} />
      <line
        x1={106}
        y1={18}
        x2={106}
        y2={88}
        strokeWidth={1}
        className="stroke-slate-200 dark:stroke-slate-700"
      />
      <rect x={112} y={19} width={40} height={8} rx={4} className={SOFT} />
      <rect x={113} y={20} width={19} height={6} rx={3} fill={color} />
      <rect x={112} y={31} width={28} height={8} rx={3} className={LINE} />
      <rect x={124} y={42} width={28} height={8} rx={3} fill={color} opacity={0.35} />
      <rect x={112} y={53} width={24} height={8} rx={3} className={LINE} />
      <rect x={128} y={64} width={24} height={8} rx={3} fill={color} opacity={0.35} />
      <rect x={112} y={77} width={40} height={11} rx={5.5} className={BOX} />
      <circle cx={146} cy={82.5} r={2.5} fill={color} />
    </Frame>
  );
}

// Card Story: time in each status as a bar of uneven steps, what it waits on in an amber box at the top, its
// history told as a timeline down the right.
function CardStory({ color }: { color: string }) {
  const steps: { x: number; w: number; o: number | null }[] = [
    { x: 8, w: 28, o: 1 },
    { x: 38, w: 52, o: 0.7 },
    { x: 92, w: 18, o: 0.4 },
    { x: 112, w: 40, o: null },
  ];
  return (
    <Frame color={color}>
      {steps.map((s) =>
        s.o === null ? (
          <rect key={s.x} x={s.x} y={18} width={s.w} height={7} rx={2} className={LINE} />
        ) : (
          <rect key={s.x} x={s.x} y={18} width={s.w} height={7} rx={2} fill={color} opacity={s.o} />
        ),
      )}
      <rect
        x={8}
        y={31}
        width={84}
        height={18}
        rx={3}
        className="fill-amber-50 stroke-amber-300 dark:fill-amber-500/15 dark:stroke-amber-500/50"
      />
      <circle cx={14} cy={40} r={2.5} className="fill-amber-500" />
      <Bar x={20} y={36} w={46} className="fill-amber-400 dark:fill-amber-500/70" />
      <Bar x={20} y={42} w={60} className="fill-amber-200 dark:fill-amber-500/30" />
      <Bar x={8} y={56} w={80} h={4} className={STRONG} />
      <Bar x={8} y={64} w={70} />
      <Bar x={8} y={70} w={76} />
      <Bar x={8} y={76} w={58} />
      <line
        x1={106}
        y1={33}
        x2={106}
        y2={86}
        strokeWidth={1.5}
        className="stroke-slate-200 dark:stroke-slate-700"
      />
      {[36, 50, 64, 78].map((y, i) => (
        <g key={y}>
          <circle
            cx={106}
            cy={y}
            r={3}
            {...(i === 0
              ? { fill: color }
              : {
                  className:
                    'fill-white stroke-slate-300 dark:fill-slate-900 dark:stroke-slate-600',
                })}
          />
          <Bar x={114} y={y - 3} w={i === 0 ? 34 : 28} className={i === 0 ? STRONG : LINE} />
          <Bar x={114} y={y + 2} w={20} />
        </g>
      ))}
    </Frame>
  );
}

const PREVIEWS: Record<CardPanelLayout, (p: { color: string }) => ReactNode> = {
  'command-center': CommandCenter,
  'bento-hero': BentoHero,
  'work-conversation': WorkConversation,
  'card-story': CardStory,
};

// One layout's drawing in the type's colour.
export function CardLayoutPreview({ layout, color }: { layout: CardPanelLayout; color: string }) {
  const Preview = PREVIEWS[layout];
  return <Preview color={color} />;
}
