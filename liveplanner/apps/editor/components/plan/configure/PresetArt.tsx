// A Configure preset's drawing (docs/specs/026-plan/plan-board.md "Configure"): each preset its own small picture of
// what it does, in colour, so a glance tells them apart. A board laid out in rows shows what leads each row (a
// person, a card type, a priority, a label, a field's stages); a sorted board shows its cards in their order beside
// the idea's glyph (a warning, a calendar, a bolt, a cube, a flag, a sparkle, a pencil, a bar chart, a clock). Drawn
// on the dialog hero's tokens (HERO_TOKEN_STYLE, light and dark through the colour scheme) with the product palette's
// hues (preset-art-parts.ts). Decorative: aria-hidden, plain SVG, nothing to load.
import type { ReactNode } from 'react';
import { HERO_TOKEN_STYLE } from '@liveworkspace/ui/dialog-hero';
import type { PresetArtKind } from './board-presets';
import { Badge, Card, Column, Lane, SortedColumns, Tint, type Hue } from './preset-art-parts';

// Three swimlanes down the board.
const LANE_Y = [4, 21, 38] as const;

// A board in rows: each lane led by `lead(row)`, two cards in it marked by `mark(row)`.
function Rows({
  lead,
  mark,
  tint,
}: {
  lead: (row: number, y: number) => ReactNode;
  mark?: (row: number, x: number, y: number) => ReactNode;
  tint?: readonly Hue[];
}) {
  return (
    <>
      {LANE_Y.map((y, row) => (
        <g key={y}>
          <Lane y={y} {...(tint ? { hue: tint[row]! } : {})} />
          {lead(row, y)}
          {[19, 38, 57].slice(0, row === 1 ? 2 : 3).map((x) => (
            <Card key={x} x={x} y={y + 3.5} w={17}>
              {mark?.(row, x, y + 3.5)}
            </Card>
          ))}
        </g>
      ))}
    </>
  );
}

// Signal bars, `lit` of three, as a card's priority shows.
function Bars({ x, y, lit, hue }: { x: number; y: number; lit: number; hue: Hue }) {
  return (
    <Tint hue={hue}>
      {[2, 3.5, 5].map((h, i) => (
        <rect
          key={h}
          x={x + i * 2}
          y={y - h}
          width={1.4}
          height={h}
          rx={0.5}
          fillOpacity={i < lit ? 1 : 0.25}
        />
      ))}
    </Tint>
  );
}

const PEOPLE: readonly Hue[] = ['sky', 'pink', 'emerald'];
const TYPES: readonly Hue[] = ['sky', 'red', 'emerald'];
const PRIORITIES: readonly Hue[] = ['red', 'amber', 'slate'];
const LABELS: readonly Hue[] = ['pink', 'violet', 'teal'];

// A type's glyph at a lane's head: a task's square, a bug's diamond, a story's circle.
function TypeGlyph({
  row,
  cx,
  cy,
  size = 3.2,
}: {
  row: number;
  cx: number;
  cy: number;
  size?: number;
}) {
  const hue = TYPES[row]!;
  return (
    <Tint hue={hue}>
      {row === 0 ? (
        <rect x={cx - size} y={cy - size} width={size * 2} height={size * 2} rx={1} />
      ) : row === 1 ? (
        <path
          d={`M${cx} ${cy - size * 1.2}L${cx + size * 1.2} ${cy}L${cx} ${cy + size * 1.2}L${cx - size * 1.2} ${cy}Z`}
        />
      ) : (
        <circle cx={cx} cy={cy} r={size} />
      )}
    </Tint>
  );
}

const DRAWINGS: Record<PresetArtKind, () => ReactNode> = {
  // By Person: a lane per person, their face at its head and on each of their cards.
  people: () => (
    <Rows
      lead={(row, y) => (
        <Tint hue={PEOPLE[row]!}>
          <circle cx={10} cy={y + 4.6} r={2.6} />
          <path d={`M5.4 ${y + 12}a4.6 4 0 0 1 9.2 0Z`} />
        </Tint>
      )}
      mark={(row, x, y) => (
        <Tint hue={PEOPLE[row]!}>
          <circle cx={x + 13} cy={y + 3.5} r={1.7} />
        </Tint>
      )}
    />
  ),
  // By Card Type: a lane per type, led by its glyph, its cards carrying its colour.
  types: () => (
    <Rows
      lead={(row, y) => <TypeGlyph row={row} cx={10} cy={y + 7} />}
      mark={(row, x, y) => <TypeGlyph row={row} cx={x + 3.5} cy={y + 3.5} size={1.5} />}
    />
  ),
  // By Priority: lanes tinted red, amber and grey, each led by its signal bars.
  'priority-lanes': () => (
    <Rows
      tint={PRIORITIES}
      lead={(row, y) => <Bars x={6} y={y + 10} lit={3 - row} hue={PRIORITIES[row]!} />}
    />
  ),
  // By Label: a lane per label, led by its chip, its cards wearing it.
  labels: () => (
    <Rows
      lead={(row, y) => (
        <Tint hue={LABELS[row]!}>
          <rect x={5} y={y + 4.5} width={11} height={5} rx={2.5} />
        </Tint>
      )}
      mark={(row, x, y) => (
        <Tint hue={LABELS[row]!}>
          <rect x={x + 2.5} y={y + 2.3} width={7} height={2.4} rx={1.2} />
        </Tint>
      )}
    />
  ),
  // A card type's Choice or Checkbox field: a lane per value, its stages filling in from first to last.
  'field-lanes': () => (
    <Rows
      lead={(row, y) => (
        <Tint hue="teal">
          {[0, 1, 2].map((i) => (
            <circle key={i} cx={6.5 + i * 4} cy={y + 7} r={1.5} fillOpacity={i <= row ? 1 : 0.25} />
          ))}
        </Tint>
      )}
    />
  ),
  // Most Urgent First: the highest priority on top of each column, beside a warning.
  urgent: () => (
    <>
      <SortedColumns
        hue="red"
        mark={(row, x, y) => (
          <Bars x={x + 11} y={y + 5.5} lit={Math.max(1, 3 - row)} hue={row < 2 ? 'red' : 'slate'} />
        )}
      />
      <Badge hue="red">
        <path d="M64.5 18.5L73.5 34.5H55.5Z" fill="currentColor" strokeLinejoin="round" />
        <rect x={63.7} y={23.5} width={1.6} height={6} rx={0.8} fill="var(--hero-plate)" />
        <circle cx={64.5} cy={32} r={0.9} fill="var(--hero-plate)" />
      </Badge>
    </>
  ),
  // Deadlines First: the soonest due on top, its due pill red, beside a calendar.
  deadlines: () => (
    <>
      <SortedColumns
        hue="red"
        mark={(row, x, y) => (
          <Tint hue={row === 0 ? 'red' : row === 1 ? 'amber' : 'slate'}>
            <rect x={x + 8} y={y + 2.2} width={7} height={2.6} rx={1.3} />
          </Tint>
        )}
      />
      <Badge hue="red">
        <rect
          x={57}
          y={21}
          width={15}
          height={14}
          rx={2}
          fill="var(--hero-plate)"
          stroke="currentColor"
          strokeWidth={1.4}
        />
        <rect x={57} y={21} width={15} height={4.5} rx={1.5} fill="currentColor" />
        <rect x={60} y={18.8} width={1.5} height={4} rx={0.75} fill="currentColor" />
        <rect x={67.5} y={18.8} width={1.5} height={4} rx={0.75} fill="currentColor" />
        <rect x={60} y={28.5} width={4} height={3.5} rx={0.8} fill="currentColor" />
      </Badge>
    </>
  ),
  // Quick Wins First: the smallest cards on top, growing down, beside a bolt.
  'quick-wins': () => (
    <>
      <SortedColumns hue="emerald" heights={[4, 6, 8, 11]} />
      <Badge hue="emerald">
        <path
          d="M66.5 16.5L58.5 29.5H64L62.5 39.5L70.5 26.5H65Z"
          fill="currentColor"
          strokeLinejoin="round"
        />
      </Badge>
    </>
  ),
  // Biggest First: the largest cards on top, shrinking down, beside an estimate's cube.
  biggest: () => (
    <>
      <SortedColumns hue="indigo" heights={[11, 8, 6, 4]} />
      <Badge hue="indigo">
        <path
          d="M64.5 19L72.5 23.3V32.7L64.5 37L56.5 32.7V23.3Z"
          fill="currentColor"
          fillOpacity={0.45}
        />
        <path d="M64.5 19L72.5 23.3L64.5 27.6L56.5 23.3Z" fill="currentColor" />
        <path d="M64.5 27.6V37L72.5 32.7V23.3Z" fill="currentColor" fillOpacity={0.75} />
      </Badge>
    </>
  ),
  // Starting Soon: the soonest start on top, each card's start marked, beside a flag.
  starting: () => (
    <>
      <SortedColumns
        hue="sky"
        mark={(row, x, y) =>
          row < 2 ? (
            <Tint hue={row === 0 ? 'sky' : 'slate'}>
              <path d={`M${x + 11} ${y + 1.8}L${x + 14.5} ${y + 3.5}L${x + 11} ${y + 5.2}Z`} />
            </Tint>
          ) : null
        }
      />
      <Badge hue="sky">
        <rect x={58.5} y={18} width={1.6} height={20} rx={0.8} fill="currentColor" />
        <path d="M60 18.5H71.5L68.5 23L71.5 27.5H60Z" fill="currentColor" />
      </Badge>
    </>
  ),
  // Newest First: the latest card on top, marked new, beside a sparkle.
  newest: () => (
    <>
      <SortedColumns
        hue="amber"
        mark={(row, x, y) =>
          row === 0 ? (
            <Tint hue="amber">
              <circle cx={x + 14} cy={y + 3.5} r={1.6} />
            </Tint>
          ) : null
        }
      />
      <Badge hue="amber">
        <path
          d="M64.5 16.5Q65.6 26.9 76 28Q65.6 29.1 64.5 39.5Q63.4 29.1 53 28Q63.4 26.9 64.5 16.5Z"
          fill="currentColor"
        />
        <circle cx={72} cy={19.5} r={1.4} fill="currentColor" />
      </Badge>
    </>
  ),
  // Recently Changed: the card edited last on top, beside a pencil.
  recent: () => (
    <>
      <SortedColumns
        hue="violet"
        mark={(row, x, y) =>
          row === 0 ? (
            <Tint hue="violet">
              <rect x={x + 4} y={y + 2.8} width={7} height={1.4} rx={0.7} />
            </Tint>
          ) : null
        }
      />
      <Badge hue="violet">
        <g transform="rotate(45 64.5 28)">
          <rect x={61.5} y={15.5} width={6} height={18} rx={1.2} fill="currentColor" />
          <path d="M61.5 35L67.5 35L64.5 40.5Z" fill="currentColor" fillOpacity={0.6} />
          <rect
            x={61.5}
            y={15.5}
            width={6}
            height={3.5}
            rx={1}
            fill="var(--hero-plate)"
            fillOpacity={0.55}
          />
        </g>
      </Badge>
    </>
  ),
  // A card type's number field, largest first: bars falling from tallest, beside the board.
  'field-number': () => (
    <>
      <SortedColumns
        hue="teal"
        mark={(row, x, y) => (
          <Tint hue="teal">
            <rect x={x + 4} y={y + 2.8} width={11 - row * 2.5} height={1.4} rx={0.7} />
          </Tint>
        )}
      />
      <Badge hue="teal">
        <rect x={56.5} y={20} width={4} height={16} rx={1} fill="currentColor" />
        <rect x={62.5} y={25} width={4} height={11} rx={1} fill="currentColor" fillOpacity={0.75} />
        <rect x={68.5} y={30} width={4} height={6} rx={1} fill="currentColor" fillOpacity={0.5} />
      </Badge>
    </>
  ),
  // A card type's date field, soonest first: beside a clock.
  'field-date': () => (
    <>
      <SortedColumns hue="orange" />
      <Badge hue="orange">
        <circle
          cx={64.5}
          cy={28}
          r={8}
          fill="var(--hero-plate)"
          stroke="currentColor"
          strokeWidth={1.8}
        />
        <path
          d="M64.5 23V28L68 30"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.8}
          strokeLinecap="round"
        />
      </Badge>
    </>
  ),
  // Compact Overview: three columns packed with small cards of every colour.
  overview: () => {
    const hues: readonly Hue[] = ['sky', 'pink', 'amber', 'emerald', 'violet', 'teal'];
    return (
      <>
        {[4, 29, 54].map((x, c) => (
          <g key={x}>
            <Column x={x} />
            {Array.from({ length: 7 - c }, (_, i) => (
              <Card
                key={i}
                x={x + 2}
                y={7 + i * 6.2}
                h={4.4}
                strip={hues[(i + c * 2) % hues.length]}
              />
            ))}
          </g>
        ))}
      </>
    );
  },
  // Simple Columns: three columns, each headed in the brand, a few cards as they were put.
  simple: () => (
    <>
      {[4, 29, 54].map((x, c) => (
        <g key={x}>
          <Column x={x} />
          <Tint hue="brand">
            <rect x={x + 3} y={7.5} width={9} height={2.2} rx={1.1} />
          </Tint>
          {Array.from({ length: c === 1 ? 2 : 3 }, (_, i) => (
            <Card key={i} x={x + 2} y={13 + i * 12.5} h={10} />
          ))}
        </g>
      ))}
    </>
  ),
};

export function PresetArt({ id, className }: { id: PresetArtKind; className?: string }) {
  return (
    <svg
      viewBox="0 0 80 56"
      className={`[color-scheme:light] dark:[color-scheme:dark] ${className ?? ''}`}
      style={HERO_TOKEN_STYLE}
      aria-hidden="true"
      data-preset-art={id}
    >
      <rect width={80} height={56} fill="var(--hero-paper)" />
      {DRAWINGS[id]()}
    </svg>
  );
}
