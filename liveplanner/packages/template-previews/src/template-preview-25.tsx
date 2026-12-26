import type { ReactElement } from 'react';
import type { TemplateKind } from '@liveplanner/templates';
import { pv } from '@liveworkspace/template-previews/motion';
import { BOARD, BOARD_EDGE, TabStrip } from './template-preview-15';

// Group 25: the templates whose first board opens in Rows (docs/specs/026-plan/board-layouts.md "Templates"): Reminders,
// Shopping List and Bucket List, drawn as the Rows layout draws them, folding sections of one-line rows, each section
// led by its head (a chevron, its colour, its name and count) and each row by its tick circle, done rows ticked and
// struck through. Each hover story ticks a row off. Static SVG preview tiles; TemplatePreview chains the groups with ??.

const INK = 'rgb(148 163 184)';
const DONE_INK = 'rgb(203 213 225)';
const TICK = 'rgb(124 58 237)';
const RED = 'rgb(220 38 38)';
const AMBER = 'rgb(217 119 6)';
const GREEN = 'rgb(22 163 74)';
const BLUE = 'rgb(37 99 235)';
const TEAL = 'rgb(13 148 136)';
const PINK = 'rgb(219 39 119)';
const SKY = 'rgb(2 132 199)';

// A row's field on its right: a quiet tag, or a date chip (red when due).
type Field = { w: number; colour?: string };
type Row = { title: number; done?: boolean; fields?: Field[]; ticks?: number };
type Section = { colour: string; rows: Row[] };

const LEFT = 4;
const WIDTH = 72;
const HEAD_H = 3.4;
const ROW_H = 4;

// A tick circle at (cx, cy): a ring, or filled with its tick when done.
function TickCircle({ cx, cy, done }: { cx: number; cy: number; done?: boolean }) {
  return done ? (
    <g>
      <circle cx={cx} cy={cy} r="1.5" fill={TICK} />
      <path
        d={`M${cx - 0.7} ${cy}l0.5 0.55l0.95 -1.05`}
        fill="none"
        stroke="white"
        strokeWidth="0.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </g>
  ) : (
    <circle cx={cx} cy={cy} r="1.4" fill="white" stroke={INK} strokeWidth="0.5" />
  );
}

// One row at `y`: its tick, its title (struck through when done) and its fields at the right.
function RowLine({ y, row }: { y: number; row: Row }) {
  const cy = y + ROW_H / 2;
  // Each field sits left of the ones after it, right-aligned from the row's end.
  const fields = (row.fields ?? []).map((f, i, all) => ({
    ...f,
    x: LEFT + WIDTH - 2 - all.slice(0, i + 1).reduce((sum, g) => sum + g.w + 1.4, 0),
  }));
  return (
    <g>
      <TickCircle cx={LEFT + 3.4} cy={cy} done={!!row.done} />
      <rect
        x={LEFT + 6.6}
        y={cy - 0.55}
        width={row.title}
        height="1.1"
        rx="0.55"
        fill={row.done ? DONE_INK : INK}
      />
      {row.done ? (
        <rect x={LEFT + 6.2} y={cy - 0.15} width={row.title + 0.8} height="0.3" fill={INK} />
      ) : null}
      {fields.map((f, i) => (
        <rect
          key={i}
          x={f.x}
          y={cy - 0.9}
          width={f.w}
          height="1.8"
          rx="0.9"
          fill={f.colour ?? 'rgb(226 232 240)'}
          fillOpacity={f.colour ? 0.3 : 1}
        />
      ))}
      <rect x={LEFT + 1} y={y + ROW_H} width={WIDTH - 2} height="0.25" fill="rgb(241 245 249)" />
    </g>
  );
}

// A section's head at `y`: the full-width bar on its tint, a chevron, its colour as a small square, its name and count.
function SectionHead({ y, colour, name }: { y: number; colour: string; name: number }) {
  return (
    <g>
      <rect x={LEFT} y={y} width={WIDTH} height={HEAD_H} rx="1" fill={colour} fillOpacity="0.12" />
      <path
        d={`M${LEFT + 1.6} ${y + 1.25}l0.9 0.9l0.9 -0.9`}
        fill="none"
        stroke="rgb(100 116 139)"
        strokeWidth="0.45"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect x={LEFT + 4.4} y={y + 0.8} width="1.8" height="1.8" rx="0.4" fill={colour} />
      <rect x={LEFT + 7.4} y={y + 1.15} width={name} height="1.1" rx="0.55" fill="rgb(71 85 105)" />
      <rect
        x={LEFT + 8.6 + name}
        y={y + 1.15}
        width="2"
        height="1.1"
        rx="0.55"
        fill="rgb(148 163 184)"
      />
    </g>
  );
}

// The board in Rows under the template's tabs, and the story's tick drawn over the row it lands on.
function rowsBoard({
  tabs,
  sections,
  story,
}: {
  tabs: number;
  sections: Section[];
  // The row the story ticks (its section and row), and what else pops as it does.
  story: { section: number; row: number; extra?: (y: number) => ReactElement };
}) {
  let y = 9;
  let storyY = 0;
  const drawn = sections.map((s, si) => {
    const head = y;
    y += HEAD_H + 0.4;
    const rows = s.rows.map((row, ri) => {
      const at = y;
      if (si === story.section && ri === story.row) storyY = at;
      y += ROW_H;
      return <RowLine key={ri} y={at} row={row} />;
    });
    y += 0.8;
    return (
      <g key={si}>
        <SectionHead y={head} colour={s.colour} name={8 + ((si * 5) % 7)} />
        {rows}
      </g>
    );
  });
  const title = sections[story.section]!.rows[story.row]!.title;
  const cy = storyY + ROW_H / 2;
  return (
    <svg width="70" height="44" viewBox="0 0 80 50" aria-hidden>
      <rect
        x="1"
        y="1"
        width="78"
        height="48"
        rx="3"
        fill={BOARD}
        stroke={BOARD_EDGE}
        strokeWidth="0.8"
      />
      <TabStrip count={tabs} />
      {drawn}
      <g className="pv-new" opacity="0" style={pv({ '--pv-at': '900ms' })}>
        <TickCircle cx={LEFT + 3.4} cy={cy} done />
        <rect x={LEFT + 6.2} y={cy - 0.15} width={title + 0.8} height="0.3" fill={INK} />
      </g>
      {story.extra ? story.extra(storyY) : null}
    </svg>
  );
}

export function templatePreviewGroup25(kind: TemplateKind): ReactElement | null {
  switch (kind) {
    case 'reminders':
      // Today (amber) over To Do, each row with its list and due date, the ones due today in red; the story ticks off
      // the first of today's.
      return rowsBoard({
        tabs: 2,
        sections: [
          {
            colour: AMBER,
            rows: [
              { title: 26, fields: [{ w: 6, colour: RED }, { w: 7 }] },
              { title: 20, fields: [{ w: 6, colour: RED }, { w: 7 }] },
            ],
          },
          {
            colour: BLUE,
            rows: [
              { title: 30, fields: [{ w: 6 }, { w: 7 }] },
              { title: 22, fields: [{ w: 6 }, { w: 7 }] },
              { title: 18, fields: [{ w: 6 }, { w: 7 }] },
            ],
          },
          { colour: GREEN, rows: [{ title: 24, done: true, fields: [{ w: 6 }, { w: 7 }] }] },
        ],
        story: { section: 0, row: 0 },
      });
    case 'shopping-list':
      // A section an aisle, each row with how many and where; one item already in the basket; the story ticks the
      // next into it.
      return rowsBoard({
        tabs: 2,
        sections: [
          {
            colour: GREEN,
            rows: [
              { title: 14, done: true, fields: [{ w: 4 }, { w: 8 }] },
              { title: 18, fields: [{ w: 4 }, { w: 8 }] },
            ],
          },
          {
            colour: SKY,
            rows: [
              { title: 16, fields: [{ w: 5 }, { w: 8 }] },
              { title: 20, fields: [{ w: 4 }, { w: 8 }] },
            ],
          },
          { colour: AMBER, rows: [{ title: 22, fields: [{ w: 6 }, { w: 8 }] }] },
        ],
        story: { section: 0, row: 1 },
      });
    case 'bucket-list':
      // A section a group, each row with where it stands (Booked in teal, Been and Done in green) and its date; the
      // story ticks one off and a star pops beside it.
      return rowsBoard({
        tabs: 2,
        sections: [
          {
            colour: SKY,
            rows: [
              { title: 28, fields: [{ w: 7 }, { w: 9 }] },
              { title: 22, fields: [{ w: 7 }, { w: 9, colour: TEAL }] },
            ],
          },
          {
            colour: AMBER,
            rows: [
              { title: 26, fields: [{ w: 7 }, { w: 9 }] },
              { title: 20, done: true, fields: [{ w: 7 }, { w: 9, colour: GREEN }] },
            ],
          },
          { colour: PINK, rows: [{ title: 24, fields: [{ w: 7 }, { w: 9 }] }] },
        ],
        story: {
          section: 0,
          row: 1,
          extra: (y) => (
            <path
              className="pv-new"
              opacity="0"
              d={`M${LEFT + 35} ${y + 0.7}l0.55 1.15l1.25 0.15l-0.9 0.85l0.25 1.25l-1.15 -0.6l-1.15 0.6l0.25 -1.25l-0.9 -0.85l1.25 -0.15z`}
              fill="rgb(250 204 21)"
              stroke="rgb(202 138 4)"
              strokeWidth="0.3"
              style={pv({ '--pv-at': '1100ms' })}
            />
          ),
        },
      });
    default:
      return null;
  }
}
