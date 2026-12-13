// The Time infographic layouts, part three (Work Tracker 1746; docs/specs/007-editor/pages-mode.md "Time
// infographics"): Key Dates, dates for a diary, and Month Calendar, a month of events at a glance.
import type { Element } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import { accentShape, hairline, muted, onAccent, tinted } from './slide-layout-kit';
import { bold, dateTile, header, kicker, shapeOf, type } from './page-layout-tall-kit';
import { below, block, footBlock } from './page-layouts-set-content';
import { largest } from './page-layouts-set-highlights';
import { spread, timeIntro } from './page-layouts-set-time-2';

// ---------- Key Dates: dates to keep in a diary, the next one first in the eye.

export const KEY_DATES = {
  header: ['Ashby Primary School', 'Spring term 2027'] as const,
  title: 'Dates for your diary',
  lead: 'Everything happening this term, in one place. Pin it to the fridge.',
  dates: [
    ['MON', '4', 'JAN', 'Term starts', 'Doors open at 8.40am'],
    ['WED', '10', 'FEB', 'Parents’ evening', 'Book a slot on the app by 3 February'],
    ['MON', '15', 'FEB', 'Half term', 'Back to school on Monday 22 February'],
    ['THU', '4', 'MAR', 'World Book Day', 'Come dressed as a favourite character'],
    ['FRI', '26', 'MAR', 'Spring concert', '2pm in the hall, families welcome'],
    ['THU', '1', 'APR', 'Term ends', 'Home time is 1.30pm'],
  ] as const,
  // The next date, its tile solid in the accent.
  next: 1,
  foot: 'Every date, and any change: ashbyprimary.org/dates',
};

/** One date from (x, y) across `w`: a hairline, its tile `d` wide (tinted, the next one's in the accent) and beside it
 *  the event in bold over its line, level with the tile's middle. Returns them and where they end. */
function dateRow(k: Kit, i: number, x: number, y: number, w: number, d: number, units: number) {
  const { u } = k;
  const [wd, day, mo, event, line] = KEY_DATES.dates[i]!;
  const tileY = y + u * 2.5;
  const tileH = d * 1.12;
  const tx = x + d + u * 4;
  const ev = block(k, tx, 0, x + w - tx, event, bold(k, units));
  const l = muted(block(k, tx, 0, x + w - tx, line, type(k, units * 0.85)));
  const words = ev.height + l.height;
  const wy = tileY + Math.max(0, (tileH - words) / 2);
  return {
    els: [
      hairline(k, x, y, w),
      ...dateTile(k, x, tileY, d, [wd, day, mo], i === KEY_DATES.next ? 'accent' : 'tint'),
      { ...ev, y: Math.round(k.box.y + wy) },
      { ...l, y: Math.round(k.box.y + wy + ev.height) },
    ] as Element[],
    end: Math.max(tileY + tileH, wy + words),
  };
}

/** The dates in `cols` columns from `y`, in date order across each row (as the eye reads), every row level and
 *  starting `gap` under the tallest date of the row above. Returns them and where the last row ends. */
function dateGrid(k: Kit, y: number, cols: number, units: number, gap: number) {
  const { u } = k;
  const colGap = u * 6;
  const cw = (k.box.width - colGap * (cols - 1)) / cols;
  const rows = Math.ceil(KEY_DATES.dates.length / cols);
  const els: Element[] = [];
  let ry = y;
  let end = y;
  for (let r = 0; r < rows; r += 1) {
    for (let c = 0; c < cols && r * cols + c < KEY_DATES.dates.length; c += 1) {
      const row = dateRow(k, r * cols + c, c * (cw + colGap), ry, cw, u * units * 3.3, units);
      els.push(...row.els);
      end = Math.max(end, row.end);
    }
    ry = end + gap;
  }
  return { els, end };
}

/** Key Dates: a header line, the title and a lead, six dates (two columns of three on a square, three of two on a
 *  landscape page), each
 *  a tile beside the event and a line, the next one's tile in the accent, and where to find them all. */
export function keyDatesPage(k: Kit): Element[] {
  const { width: W } = k.box;
  const { u } = k;
  const tall = shapeOf(k) === 'tall';
  const top = header(k, ...KEY_DATES.header);
  const head = timeIntro(k, tall ? W : W * 0.8, KEY_DATES.title, KEY_DATES.lead);
  const foot = footBlock(k, 0, W, KEY_DATES.foot, bold(k, tall ? 3.1 : 2.9));
  const y0 = head.bottom + u * 5;
  const end = foot.y - k.box.y - u * 5;
  const shape = shapeOf(k);
  const cols = tall ? 1 : shape === 'wide' ? 3 : 2;
  const rows = KEY_DATES.dates.length / cols;
  const minGap = u * 2;
  // A landscape page's two rows set the dates larger rather than leave a band between them.
  const most = tall ? 4.2 : shape === 'wide' ? 5 : 3.8;
  const units = largest(
    most,
    2.6,
    (a) => dateGrid(k, y0, cols, a, shape === 'wide' ? minGap * 4 : minGap).end <= end,
  );
  const gap = spread(end - y0, dateGrid(k, y0, cols, units, minGap).end - y0, rows - 1, minGap);
  return [
    ...top,
    ...head.els,
    ...dateGrid(k, y0, cols, units, gap).els,
    hairline(k, 0, end + u * 2.5, W),
    foot,
  ];
}

// ---------- Month Calendar: a month of events at a glance.

export const MONTH = {
  header: ['Ashby Library', 'What’s on in June'] as const,
  title: 'June at the library',
  lead: 'Free events all month, for every age. Just turn up, or book at the desk.',
  weekdays: ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'] as const,
  // The sample month: June 2027 starts on a Tuesday (0 is Monday) and has 30 days.
  first: 1,
  days: 30,
  events: [
    [5, 'Sat 5', 'Repair café', '10am to 1pm'],
    [9, 'Wed 9', 'Author talk: Ruth Ozeki', '7pm, free'],
    [12, 'Sat 12', 'Seed swap', 'All day in the garden'],
    [19, 'Sat 19', 'Summer reading starts', 'Sign up at the desk'],
    [26, 'Sat 26', 'Quiz night', '7.30pm, teams of four'],
  ] as const,
  // The big day, its tile in the accent.
  big: 19,
};

/** The month's grid from (x, y), `w` wide, its weeks `cellH` tall: the weekdays as quiet capitals, each week over a
 *  hairline, each day its number (the days with something on tinted and bold, the big day's tile in the accent). */
function monthGrid(k: Kit, x: number, y: number, w: number, cellH: number): Element[] {
  const { u } = k;
  const cw = w / 7;
  const weeks = Math.ceil((MONTH.first + MONTH.days) / 7);
  const rowsTop = y + u * 6;
  const units = Math.min(3.4, cellH / u / 3.2, cw / u / 3.2);
  const on = new Set<number>(MONTH.events.map(([d]) => d));
  const els: Element[] = MONTH.weekdays.map((d, i) =>
    kicker(k, x + i * cw + u * 1.2, y, cw - u * 1.2, d),
  );
  for (let r = 0; r < weeks; r += 1) els.push(hairline(k, x, rowsTop + r * cellH, w));
  for (let day = 1; day <= MONTH.days; day += 1) {
    const slot = MONTH.first + day - 1;
    const cx = x + (slot % 7) * cw;
    const cy = rowsTop + Math.floor(slot / 7) * cellH;
    const inset = u * 0.6;
    const num = block(k, cx + u * 1.6, cy + u * 1.4, cw - u * 2.4, String(day), bold(k, units));
    if (day === MONTH.big) {
      els.push(
        accentShape(k, 'square', cx + inset, cy + inset * 2, cw - inset * 2, cellH - inset * 3, {
          borderRadius: 'md',
          strokeWidth: 'none',
        }),
        onAccent(num),
      );
    } else if (on.has(day)) {
      els.push(
        tinted(k, 'square', cx + inset, cy + inset * 2, cw - inset * 2, cellH - inset * 3, {
          borderRadius: 'md',
        }),
        num,
      );
    } else {
      els.push(muted({ ...num, textBold: false }));
    }
  }
  return els;
}

/** The events from `y`, `gap` apart, each over a hairline: its date in bold, then its name in bold and when, quieter;
 *  `inline` sets when on the name's line at the right (a tall page's full width), else under the name. Returns them and
 *  where they end. */
function eventList(
  k: Kit,
  x: number,
  y: number,
  w: number,
  units: number,
  gap: number,
  inline: boolean,
) {
  const { u } = k;
  const dateW = u * units * 4.8;
  const nx = x + dateW + u * 2;
  const nw = inline ? (x + w - nx) * 0.54 : x + w - nx;
  const els: Element[] = [];
  let ey = y;
  MONTH.events.forEach(([, date, name, when], i) => {
    const ty = ey + u * 1.8;
    const dt = block(k, x, ty, dateW, date, bold(k, units));
    const nm = block(k, nx, ty, nw, name, bold(k, units));
    const wh = muted(
      inline
        ? {
            ...block(k, nx + nw + u * 2, ty, x + w - nx - nw - u * 2, when, type(k, units * 0.85)),
            textAlignX: 'right' as const,
          }
        : block(k, nx, below(k, nm), nw, when, type(k, units * 0.85)),
    );
    els.push(hairline(k, x, ey, w), dt, nm, wh);
    ey =
      Math.max(below(k, dt), below(k, nm), below(k, wh)) + (i < MONTH.events.length - 1 ? gap : 0);
  });
  return { els, end: ey };
}

/** Month Calendar: a header line, the title and a lead, the month's grid and the events under it (beside it on a square
 *  or landscape page). */
export function monthCalendarPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const tall = shapeOf(k) === 'tall';
  const top = header(k, ...MONTH.header);
  const head = timeIntro(k, tall ? W : W * 0.8, MONTH.title, MONTH.lead);
  const y0 = head.bottom + u * 5;
  const weeks = Math.ceil((MONTH.first + MONTH.days) / 7);
  const minGap = u * 2;
  const n = MONTH.events.length;
  if (tall) {
    // The events from the foot up, at their own size; the grid takes the room left above them.
    const units = H / u >= 140 ? 3.4 : 3.2;
    const list = eventList(k, 0, 0, W, units, minGap, true);
    const cw = W / 7;
    const cellH = Math.min(cw * 0.9, (H - list.end - u * 5 - y0 - u * 6) / weeks);
    const gridEnd = y0 + u * 6 + cellH * weeks;
    const ly = gridEnd + u * 5;
    return [
      ...top,
      ...head.els,
      ...monthGrid(k, 0, y0, W, cellH),
      ...eventList(k, 0, ly, W, units, spread(H - ly, list.end, n - 1, minGap), true).els,
    ];
  }
  // The grid down the left to the page's foot, the events down the right.
  const gw = W * 0.56;
  const rx = gw + u * 6;
  const rw = W - rx;
  const cellH = Math.min((gw / 7) * 1.4, (H - y0 - u * 6) / weeks);
  const units = largest(3.4, 2.4, (a) => eventList(k, rx, y0, rw, a, minGap, false).end <= H);
  const list = eventList(k, rx, 0, rw, units, minGap, false);
  return [
    ...top,
    ...head.els,
    ...monthGrid(k, 0, y0, gw, cellH),
    ...eventList(k, rx, y0, rw, units, spread(H - y0, list.end, n - 1, minGap), false).els,
  ];
}
