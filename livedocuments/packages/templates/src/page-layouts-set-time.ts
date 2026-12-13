// The Time infographic layouts, part four (Work Tracker 1746; docs/specs/007-editor/pages-mode.md "Time
// infographics"): Phases, a project's big stages, and the set's ids and catalogue entries, each with the whenToUse an
// assistant reads.
import type { Element } from '@livedocuments/document';
import { kit, type Kit } from './page-layout-kit';
import {
  accentShape,
  markerPill,
  milestoneDiamond,
  muted,
  onAccent,
  onAccentQuiet,
  outlined,
  tinted,
} from './slide-layout-kit';
import { bold, facts, header, kicker, shapeOf, type } from './page-layout-tall-kit';
import { below, block } from './page-layouts-set-content';
import { largest } from './page-layouts-set-highlights';
import { roadmapPage, timeIntro, timelinePage, wordsFit } from './page-layouts-set-time-2';
import { countdownPage, projectPlanPage } from './page-layouts-set-time-3';
import { keyDatesPage, monthCalendarPage } from './page-layouts-set-time-4';
import type { PageLayout } from './page-layouts';

// ---------- Phases: a project in a few big stages, where we are marked.

export const PHASES = {
  header: ['Calder Greenway', 'Town to coast'] as const,
  title: 'We’re building: the path opens next July',
  lead: 'Six miles of traffic-free path from Calder to the sea, in four phases.',
  phases: [
    ['Phase 1', 'Consult', 'Jan to Mar 2026', 'We asked 2,000 neighbours'],
    ['Phase 2', 'Design', 'Apr to Sep 2026', 'Route and crossings agreed'],
    ['Phase 3', 'Build', 'Oct 2026 to Jun 2027', 'Six miles, three bridges'],
    ['Phase 4', 'Open', 'July 2027', 'Town to the sea by bike'],
  ] as const,
  // The phase we are in: solid in the accent, We Are Here beside it.
  current: 2,
  here: 'WE ARE HERE',
  facts: [
    ['Budget', '£4.2m'],
    ['Length', '6 miles'],
    ['Opens', 'July 2027'],
  ] as const,
};

const BLOCK_PAD = 3;

/** The size every phase's name is set at in blocks `w` by `h`: the largest at which each name fits its block, its
 *  longest word on one line, so the four names read as one set at one size. */
function nameUnits(k: Kit, w: number, h: number) {
  const { u } = k;
  const pad = u * BLOCK_PAD;
  return largest(6, 2.6, (a) =>
    PHASES.phases.every(([, name]) => {
      const el = block(k, pad, 0, w - pad * 2, name, bold(k, a));
      return el.height <= h - pad * 1.6 - u * 5 && wordsFit(el);
    }),
  );
}

/** A phase's block at (x, y), `w` by `h`: tinted when done, solid in the accent when current (its words near white),
 *  outlined to come; "Phase n" over its name in bold at `units`. */
function phaseBlock(
  k: Kit,
  i: number,
  x: number,
  y: number,
  w: number,
  h: number,
  units: number,
): Element[] {
  const { u } = k;
  const [n, name] = PHASES.phases[i]!;
  const done = i < PHASES.current;
  const now = i === PHASES.current;
  const shape = now
    ? accentShape(k, 'square', x, y, w, h, { borderRadius: 'md', strokeWidth: 'none' })
    : done
      ? tinted(k, 'square', x, y, w, h, { borderRadius: 'md' })
      : outlined(k, 'square', x, y, w, h, { borderRadius: 'md', strokeWidth: 'medium' });
  const pad = u * BLOCK_PAD;
  const kick = kicker(k, x + pad, y + pad * 0.8, w - pad * 2, n);
  const nm = block(k, x + pad, y + pad * 0.8 + u * 5, w - pad * 2, name, bold(k, units));
  return [shape, now ? onAccentQuiet(kick) : kick, now ? onAccent(nm) : nm];
}

/** A phase's dates in bold and its line, quieter, from (x, y) across `w`. Returns them and where they end. */
function phaseWords(k: Kit, i: number, x: number, y: number, w: number, units: number) {
  const [, , dates, line] = PHASES.phases[i]!;
  const d = block(k, x, y, w, dates, bold(k, units));
  const l = muted(block(k, x, below(k, d), w, line, type(k, units * 0.85)));
  return { els: [d, l] as Element[], end: below(k, l) };
}

/** The gate between two phases: slate once passed, outlined while still to come. */
const gateTone = (i: number) => (i < PHASES.current ? 'slate' : 'outline');

/** Phases: a header line, the title and a lead, four phase blocks down the page (a band across a square or landscape
 *  page) with a gate between each, the current one in the accent with We Are Here, and three labelled facts. */
export function phasesPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const shape = shapeOf(k);
  const top = header(k, ...PHASES.header);
  const factsY = H - u * 10;
  const end = factsY - u * 9;
  const n = PHASES.phases.length;
  const gate = u * 3.6;
  if (shape !== 'tall') {
    // A band across: the pill over the current block, the words under each. A square drops the lead.
    const square = shape === 'square';
    const head = square
      ? { els: [block(k, 0, u * 11, W, PHASES.title, bold(k, 6.2))], bottom: 0 }
      : timeIntro(k, W * 0.8, PHASES.title, PHASES.lead);
    const headEnd = square ? below(k, head.els[0] as never) : head.bottom;
    const gap = u * 5;
    const bw = (W - gap * (n - 1)) / n;
    const units = square ? 2.9 : 3.2;
    const words = Math.max(...PHASES.phases.map((_, i) => phaseWords(k, i, 0, 0, bw, units).end));
    const pillY = headEnd + u * 5;
    const bandTop = pillY + u * 7;
    const bh = end - words - u * 3 - bandTop;
    const els: Element[] = [...top, ...head.els];
    const names = nameUnits(k, bw, bh);
    PHASES.phases.forEach((_, i) => {
      const x = i * (bw + gap);
      els.push(...phaseBlock(k, i, x, bandTop, bw, bh, names));
      els.push(...phaseWords(k, i, x, bandTop + bh + u * 3, bw, units).els);
      if (i < n - 1)
        els.push(milestoneDiamond(k, x + bw + gap / 2, bandTop + bh / 2, gate, gateTone(i)));
    });
    const cx = PHASES.current * (bw + gap) + bw / 2;
    els.push(
      markerPill(k, cx, pillY, u * 21, u * 4.8, PHASES.here),
      ...facts(k, 0, factsY, W, PHASES.facts),
    );
    return els;
  }
  // Down the page: each block on the left, its words beside it, a gate between blocks.
  const head = timeIntro(k, W, PHASES.title, PHASES.lead);
  const y0 = head.bottom + u * 6;
  const gap = u * 7;
  const bh = (end - y0 - gap * (n - 1)) / n;
  const bw = W * 0.36;
  const tx = bw + u * 6;
  const units = largest(4, 2.8, (a) =>
    PHASES.phases.every(
      (_, i) => phaseWords(k, i, tx, 0, W - tx, a).end <= bh - u * (i === PHASES.current ? 7 : 1),
    ),
  );
  const els: Element[] = [...top, ...head.els];
  const names = nameUnits(k, bw, bh);
  PHASES.phases.forEach((_, i) => {
    const y = y0 + i * (bh + gap);
    const words = phaseWords(k, i, tx, y + u * 1.5, W - tx, units);
    els.push(...phaseBlock(k, i, 0, y, bw, bh, names), ...words.els);
    if (i === PHASES.current)
      els.push(markerPill(k, tx + u * 10.5, words.end + u * 1.5, u * 21, u * 4.8, PHASES.here));
    if (i < n - 1) els.push(milestoneDiamond(k, bw / 2, y + bh + gap / 2, gate, gateTone(i)));
  });
  return [...els, ...facts(k, 0, factsY, W, PHASES.facts)];
}

// ---------- The set.

export type TimeSetLayoutId =
  | 'timeline'
  | 'roadmap'
  | 'project-plan'
  | 'days-to-go'
  | 'key-dates'
  | 'month-calendar'
  | 'phases';

export const TIME_SET_LAYOUTS: readonly PageLayout[] = [
  {
    id: 'timeline',
    category: 'time',
    label: 'Timeline',
    description: 'Six milestones down a rail, each year set large, the latest in the accent',
    whenToUse:
      'A history up to now. Not plans (Roadmap, Phases). Fill title, lead, 6 years, names, lines.',
    build: (b) => timelinePage(kit(b)),
  },
  {
    id: 'roadmap',
    category: 'time',
    label: 'Roadmap',
    description: 'Now, Next and Later, Now on a soft panel, certainty fading as the plan goes on',
    whenToUse:
      'A plan with no fixed dates. Not dated weeks (Project Plan). Fill title, lead, 3 items a horizon.',
    build: (b) => roadmapPage(kit(b)),
  },
  {
    id: 'project-plan',
    category: 'time',
    label: 'Project Plan',
    description:
      'Five workstreams as bars across six weeks, the late one flagged, today and the opening',
    whenToUse:
      'One project week by week. Not an undated plan (Roadmap). Fill title, weeks, 5 streams, owners.',
    build: (b) => projectPlanPage(kit(b)),
  },
  {
    id: 'days-to-go',
    category: 'time',
    label: 'Countdown',
    description: 'The days left set enormous, what they count down to and three gates before it',
    whenToUse:
      'Days left to one date. Not several dates (Key Dates). Fill days, what, date, 3 gates, sign-up.',
    build: (b) => countdownPage(kit(b)),
  },
  {
    id: 'key-dates',
    category: 'time',
    label: 'Key Dates',
    description: 'Six dates for a diary, each a tile beside the event, the next one in the accent',
    whenToUse:
      'Dates for a diary over weeks. Not one day’s times (Agenda). Fill title, 6 dates, events, lines.',
    build: (b) => keyDatesPage(kit(b)),
  },
  {
    id: 'month-calendar',
    category: 'time',
    label: 'Month Calendar',
    description: 'A month as a grid, the days with something on tinted, and the five events listed',
    whenToUse:
      'A month of events. Not a term (Key Dates). Name the month; place again for another. Fill 5 events.',
    build: (b) => monthCalendarPage(kit(b)),
  },
  {
    id: 'phases',
    category: 'time',
    label: 'Phases',
    description:
      'Four phases, the done ones tinted, the current one in the accent with We Are Here',
    whenToUse:
      'A project in big stages. Not weekly detail (Project Plan). Fill title, 4 phases, dates, facts.',
    build: (b) => phasesPage(kit(b)),
  },
];
