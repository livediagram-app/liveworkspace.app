// The Time infographic layouts, part two (Work Tracker 1746; docs/specs/007-editor/pages-mode.md "Time
// infographics"): Project Plan, one project week by week, and Countdown, the days left to one date.
import type { Element } from '@livedocuments/document';
import type { Kit } from './page-layout-kit';
import {
  hairline,
  labelPx,
  markerLine,
  markerPill,
  milestoneDiamond,
  muted,
  tagPill,
  uprightHairline,
} from './slide-layout-kit';
import { bold, facts, header, kicker, shapeOf, type } from './page-layout-tall-kit';
import { below, block, footBlock, stackedFacts } from './page-layouts-set-content';
import { accentPill, figure, largest } from './page-layouts-set-highlights';
import { spread, timeIntro } from './page-layouts-set-time-2';

// ---------- Project Plan: one project week by week.

export const PLAN = {
  header: ['Hollins Bakery · Castle Street shop', 'Six weeks to opening'] as const,
  title: 'The fit-out runs late; opening day holds',
  lead: 'Where each part of the new shop stands, week by week, and who owns it.',
  weeks: ['16 Mar', '23 Mar', '30 Mar', '6 Apr', '13 Apr', '20 Apr'] as const,
  // Each workstream: its name, its owner, the weeks it starts and ends (0 the plan's first day, 6 its last) and how far
  // it has got (its progress bar's own figure).
  streams: [
    ['Permits', 'Dana Hollins', 0, 1.5, 100],
    ['Fit-out', 'Mark Ellis', 1, 3.5, 45],
    ['Ovens', 'Sam Okoro', 2, 4.5, 60],
    ['Hiring', 'Ana Ruiz', 1.5, 5, 50],
    ['Posters', 'Jo Webb', 4, 6, 10],
  ] as const,
  late: '1 week late',
  today: 2.5,
  opening: ['Opening', 'Sat 25 April'] as const,
  openingAt: 5.7,
  facts: [
    ['Done so far', '52%'],
    ['Days to opening', '22'],
    ['Budget used', '£38k of £60k'],
  ] as const,
};
// The late workstream, flagged in the accent.
const LATE = 1;

/** The plan from `y` to `bottom` (today's pill hangs under it): the weeks across over upright hairlines, the workstreams
 *  and the opening row between hairlines, each named over its owner with its bar, today's slate line. */
function planChart(k: Kit, w: number, y: number, bottom: number, labelW: number) {
  const { u } = k;
  const rowsN = PLAN.streams.length + 1;
  const gw = w - labelW;
  const ww = gw / PLAN.weeks.length;
  const at = (week: number) => labelW + week * ww;
  const weekHead = (units: number) =>
    PLAN.weeks.map((d, i) =>
      muted(block(k, at(i) + u * 1.2, y, ww - u * 1.6, d, bold(k, units * 0.78))),
    );
  // The type as large as a row holds its name over its owner.
  const rowWords = (units: number, ry: number, name: string, under: string) => {
    const nm = block(k, 0, ry + u * 1.3, labelW - u * 3, name, bold(k, units));
    return [nm, muted(block(k, 0, below(k, nm), labelW - u * 3, under, type(k, units * 0.8)))];
  };
  const layout = (units: number) => {
    const rowsTop = below(k, weekHead(units)[0]!) + u * 2;
    return { rowsTop, rh: (bottom - rowsTop) / rowsN };
  };
  const units = largest(3.6, 2.2, (a) => {
    const { rh } = layout(a);
    return PLAN.streams.every(([name, owner]) => {
      const [, ow] = rowWords(a, 0, name, owner);
      return below(k, ow!) <= rh - u * 1;
    });
  });
  const { rowsTop, rh } = layout(units);
  const barH = Math.min(u * 4, rh * 0.32);
  const tx = at(PLAN.today);
  const els: Element[] = [
    ...weekHead(units),
    ...PLAN.weeks.map((_, i) => uprightHairline(k, at(i), y, bottom - y)),
    // Today's line before the bars, so it runs under their fills; its pill at the rows' foot.
    markerLine(k, tx, rowsTop - u * 1, bottom - rowsTop + u * 1),
  ];
  PLAN.streams.forEach(([name, owner, from, to, done], i) => {
    const ry = rowsTop + i * rh;
    const mid = ry + rh / 2;
    els.push(
      hairline(k, 0, ry, w),
      ...rowWords(units, ry, name, owner),
      // The span one progress bar, filled to how far it has got with no percentage: its track the Tinted preset, which the
      // renderer holds off the page in every theme's light and dark halves (progressTrackColour).
      k.shape(
        'progress-bar',
        at(from) + u * 0.6,
        mid - barH / 2,
        (to - from) * ww - u * 1.2,
        barH,
        {
          progress: done,
          progressHidePercent: true,
          colorPreset: 'tinted',
          strokeWidth: 'none',
        },
      ),
    );
    if (i === LATE) {
      const pill = accentPill(
        k,
        at(to) + u * 1.5,
        mid - (u * units * 0.72 * 2.2) / 2,
        PLAN.late,
        units * 0.72,
      );
      els.push(pill);
    }
  });
  const oy = rowsTop + PLAN.streams.length * rh;
  els.push(
    hairline(k, 0, oy, w),
    ...rowWords(units, oy, ...PLAN.opening),
    milestoneDiamond(k, at(PLAN.openingAt), oy + rh / 2, Math.min(u * 5, rh * 0.5), 'accent'),
    hairline(k, 0, bottom, w),
    markerPill(k, tx, bottom + u * 1.5, u * 13, u * 4.6, 'TODAY'),
  );
  return els;
}

// How far today's pill hangs under the chart.
const PILL_FOOT = 6.1;

/** Project Plan: a header line, the title and a lead, the chart and three labelled facts at the foot; a square drops the
 *  lead and the facts so the chart keeps its rows, a landscape page drops the lead and stacks the facts beside it. */
export function projectPlanPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const top = header(k, ...PLAN.header);
  const shape = shapeOf(k);
  if (shape === 'square') {
    const title = block(k, 0, u * 11, W, PLAN.title, bold(k, 6.2));
    return [
      ...top,
      title,
      ...planChart(k, W, below(k, title) + u * 5, H - u * PILL_FOOT, W * 0.25),
    ];
  }
  if (shape === 'wide') {
    // The title across the page, the lead dropped so the rows keep their size; the facts down the right.
    const title = block(k, 0, u * 11, W, PLAN.title, bold(k, 6));
    const y0 = below(k, title) + u * 5;
    const cw = W * 0.72;
    const rx = cw + u * 6;
    return [
      ...top,
      title,
      ...planChart(k, cw, y0, H - u * PILL_FOOT, cw * 0.24),
      hairline(k, rx, y0, W - rx),
      ...stackedFacts(k, rx, y0 + u * 3, W - rx, PLAN.facts, H - u * 1),
    ];
  }
  const head = timeIntro(k, W, PLAN.title, PLAN.lead);
  const factsY = H - u * 10;
  return [
    ...top,
    ...head.els,
    ...planChart(k, W, head.bottom + u * 6, factsY - u * 9 - u * PILL_FOOT, W * 0.29),
    ...facts(k, 0, factsY, W, PLAN.facts),
  ];
}

// ---------- Countdown: the days left to one date, the gates before it.

export const COUNTDOWN = {
  header: ['Northmoor Runners', 'Race day countdown'] as const,
  days: '47',
  title: 'days to the Northmoor 10K',
  when: 'Sunday 14 June, 9am · Start and finish in Calder Park, Hebden Bridge',
  kicker: 'Before the day',
  gates: [
    ['1 May', 'Entries close', '£22 until then, £28 on the day'],
    ['24 May', 'Your last long run', '8 km at race pace, then rest'],
    ['11 June', 'Collect your number', 'Town hall, 4pm to 7pm'],
  ] as const,
  foot: 'Enter at northmoorrunners.org/10k',
};

/** The gates from `y`, `gap` apart: a kicker, then each over a hairline, its date in a pill (the next one solid in the
 *  accent, the rest tinted), its name in bold and a quiet line beside it, or under it where `under` (a narrow column).
 *  Returns them and where they end. */
function gates(k: Kit, x: number, y: number, w: number, units: number, gap: number, under = false) {
  const { u } = k;
  const pillW = u * units * 5.2;
  const pillH = u * units * 1.9;
  const tx = under ? x : x + pillW + u * 3.5;
  const els: Element[] = [kicker(k, x, y, w, COUNTDOWN.kicker)];
  let gy = y + u * 6;
  COUNTDOWN.gates.forEach(([date, name, line], i) => {
    const ny = under ? gy + u * 2 + pillH + u * 1.5 : gy + u * 2;
    const nm = block(k, tx, ny, x + w - tx, name, bold(k, units));
    const l = muted(block(k, tx, below(k, nm), x + w - tx, line, type(k, units * 0.85)));
    els.push(
      hairline(k, x, gy, w),
      tagPill(k, i === 0 ? 'accent' : 'tint', x, gy + u * 2, pillW, pillH, date, {
        textSize: labelPx(k, units * 0.72),
      }),
      nm,
      l,
    );
    gy = Math.max(below(k, l), gy + u * 2 + pillH) + (i < COUNTDOWN.gates.length - 1 ? gap : 0);
  });
  return { els, end: gy };
}

/** The days set as large as `room` is tall (and the width allows), what they count down to and the date under them.
 *  Returns them and where they end. */
function daysBlock(k: Kit, y: number, w: number, room: number, titleUnits: number) {
  const { u } = k;
  const title = block(k, 0, 0, w, COUNTDOWN.title, bold(k, titleUnits));
  const when = muted(block(k, 0, 0, w, COUNTDOWN.when, type(k, titleUnits * 0.55)));
  const words = title.height + when.height + u * 1.5;
  const units = largest(
    60,
    12,
    (a) => figure(k, 0, 0, w, COUNTDOWN.days, a).height <= room - words,
  );
  const fig = figure(k, 0, y, w, COUNTDOWN.days, units);
  const ty = below(k, fig);
  return {
    els: [
      fig,
      { ...title, y: Math.round(k.box.y + ty) },
      { ...when, y: Math.round(k.box.y + ty + title.height + u * 1.5) },
    ] as Element[],
    end: ty + words,
  };
}

/** Countdown: a header line, the days set enormous, what they count down to and the date, then the gates and where to
 *  sign up; a square and a landscape page set the title and date beside the gates under the days. */
export function countdownPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const top = header(k, ...COUNTDOWN.header);
  const minGap = u * 3;
  if (shapeOf(k) !== 'tall') {
    // Two columns: the days, what they count down to, the date and where to sign up down the left; the gates down the
    // right, spread to the foot.
    const colW = W * 0.54;
    const rx = colW + u * 6;
    const rw = W - rx;
    const foot = footBlock(k, 0, colW, COUNTDOWN.foot, bold(k, 2.9));
    const room = foot.y - k.box.y - u * 5 - u * 11;
    const days = daysBlock(k, u * 11, colW, room, 5.4);
    const units = 3.2;
    const under = shapeOf(k) === 'square';
    const g = gates(k, rx, 0, rw, units, minGap, under);
    const gs = gates(k, rx, u * 11, rw, units, spread(H - u * 11, g.end, 2, minGap), under);
    return [...top, ...days.els, foot, ...gs.els];
  }
  const roomy = H / u >= 140;
  const units = roomy ? 3.8 : 3.5;
  const foot = footBlock(k, 0, W, COUNTDOWN.foot, bold(k, 3.1));
  const footTop = foot.y - k.box.y - u * 6;
  const g = gates(k, 0, 0, W, units, minGap);
  const room = footTop - g.end - u * 8 - u * 11;
  const days = daysBlock(k, u * 11, W, room, roomy ? 6.6 : 6);
  const gy = days.end + u * 8;
  const gs = gates(k, 0, gy, W, units, spread(footTop - gy, g.end, 2, minGap));
  return [...top, ...days.els, ...gs.els, hairline(k, 0, footTop + u * 2.5, W), foot];
}
