// Slide copies of infographic layouts (docs/specs/007-editor/pages-mode.md "Slide layouts", Work Tracker 1728): the
// slide catalogue's own builders for its Agenda, Highlights, Time and Closing layouts, copied from the infographic ones they began as so each
// mode owns its layouts and a change to one never moves the other. Each stays until its category's card rebuilds it.
import type { Element } from '@livedocuments/document';
import { heading, kit, type Kit, type LayoutBox } from './page-layout-kit';
import { rule } from './page-layouts-set-steps-2';

const ROADMAP = [
  ['Now', ['Faster sign-up', 'Dark mode', 'Team billing']],
  ['Next', ['Mobile app', 'Templates library', 'Single sign-on']],
  ['Later', ['Offline mode', 'Public API', 'Integrations']],
] as const;

function roadmap(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, 'Roadmap', 'What we are working on, and what comes after.');
  const gap = u * 4;
  const colW = (W - gap * 2) / 3;
  const headerH = u * 12;
  const cardsTop = head.top + headerH + u * 4;
  const cardH = Math.min(u * 22, (H - cardsTop) / 3 - u * 4);
  return [
    ...head.els,
    ...ROADMAP.flatMap(([stage, items], c) => {
      const x = c * (colW + gap);
      return [
        k.shape('square', x, head.top, colW, headerH, {
          label: stage,
          textBold: true,
          textSize: 'lg',
          borderRadius: 'md',
        }),
        ...items.map((item, r) =>
          k.shape('square', x, cardsTop + r * (cardH + u * 4), colW, cardH, {
            label: item,
            borderRadius: 'md',
          }),
        ),
      ];
    }),
  ];
}

const AGENDA = [
  ['09:00', 'Welcome', 'Coffee and introductions.'],
  ['09:30', 'Where we are', 'The year so far, in numbers.'],
  ['10:30', 'Break', 'Fifteen minutes.'],
  ['10:45', 'Workshops', 'Three rooms, pick one.'],
  ['12:30', 'Lunch', 'In the garden, weather allowing.'],
  ['13:30', 'What is next', 'Plans and questions.'],
] as const;

function agenda(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, 'Agenda', 'Saturday 14 November');
  // A page not clearly taller than wide runs the day in two columns of three.
  const cols = W >= H * 0.9 ? 2 : 1;
  const gap = u * 6;
  const colW = (W - gap * (cols - 1)) / cols;
  const perCol = Math.ceil(AGENDA.length / cols);
  const rowH = (H - head.top) / perCol;
  const timeW = colW * (cols > 1 ? 0.3 : 0.22);
  return [
    ...head.els,
    ...AGENDA.flatMap(([time, item, note], i) => {
      const x = Math.floor(i / perCol) * (colW + gap);
      const y = head.top + (i % perCol) * rowH;
      return [
        k.text(x, y, timeW, u * 8, time, { textSize: 'lg', textBold: true }),
        k.text(x + timeW, y, colW - timeW, u * 8, item, { textSize: 'lg' }),
        k.text(x + timeW, y + u * 9, colW - timeW, Math.max(u * 5, rowH - u * 11), note),
      ];
    }),
  ];
}

// An avatar: a round image placeholder.
function avatar(k: Kit, x: number, y: number, d: number): Element {
  return { ...k.image(x, y, d, d), borderRadius: 'full', aspectLocked: true };
}

function quotePage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const markH = u * 24;
  const quoteH = H * (k.wide ? 0.4 : 0.34);
  const d = u * 16;
  // The quote, its mark and its attribution, as one block centred down the page.
  const blockH = markH + quoteH + u * 8 + d;
  const top = Math.max(0, (H - blockH) / 2);
  const attrY = top + markH + quoteH + u * 8;
  const textX = d + u * 5;
  return [
    k.title(0, top, u * 20, markH, '“'),
    k.text(
      0,
      top + markH,
      k.wide ? W * 0.85 : W,
      quoteH,
      'Put the one line people should remember here, in the words of someone who said it.',
      { textSize: 'lg', textScale: k.wide ? 1.5 : 1.8 },
    ),
    avatar(k, 0, attrY, d),
    k.text(textX, attrY + u * 2, W - textX, u * 7, 'Alex Morgan', {
      textSize: 'lg',
      textBold: true,
    }),
    k.text(textX, attrY + u * 9, W - textX, u * 7, 'Head of Product, Acme'),
  ];
}

const TEAM = [
  ['Amara Okafor', 'Chief executive'],
  ['Tom Reyes', 'Engineering'],
  ['Lena Fischer', 'Design'],
  ['Sam Patel', 'Sales'],
  ['Mia Chen', 'Operations'],
  ['Jon Ade', 'Support'],
] as const;

function teamPage(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const head = heading(k, 'Meet the team', 'The people behind the work.');
  // Three across unless the page is clearly taller than wide (a square takes three).
  const cols = W >= H * 0.9 ? 3 : 2;
  const rows = TEAM.length / cols;
  const cellW = W / cols;
  const cellH = (H - head.top) / rows;
  const d = Math.min(cellW * 0.5, cellH - u * 17, u * 28);
  return [
    ...head.els,
    ...TEAM.flatMap(([name, role], i) => {
      const x = (i % cols) * cellW;
      const y = head.top + Math.floor(i / cols) * cellH;
      return [
        avatar(k, x + (cellW - d) / 2, y, d),
        k.text(x, y + d + u * 3, cellW, u * 7, name, {
          textSize: 'lg',
          textBold: true,
          textAlignX: 'center',
        }),
        k.text(x, y + d + u * 10, cellW, u * 6, role, { textAlignX: 'center' }),
      ];
    }),
  ];
}

const WEEKS = ['5 Oct', '12 Oct', '19 Oct', '26 Oct', '2 Nov', '9 Nov'] as const;

// Each workstream: its name, its owner, the weeks it starts and ends (0 the plan's first day,
// 6 its last) and how much of it is done.
const TASKS = [
  ['Research', 'Priya', 0, 2, 100],
  ['Design', 'Leo', 1, 3.5, 80],
  ['Build', 'Sam', 2, 5.5, 45],
  ['Content', 'Ana', 3, 5, 30],
  ['Testing', 'Kit', 4.5, 6, 0],
] as const;

// Where today falls, in weeks from the start.
const TODAY = 2.5;

const DONE = Math.round(TASKS.reduce((sum, t) => sum + t[4], 0) / TASKS.length);

// Not clearly taller than wide (a square too), the summary sits beside the chart; taller, under it.
const PLAN_BESIDE_FROM = 0.9;

function projectPlan(k: Kit): Element[] {
  const { width: W, height: H } = k.box;
  const { u } = k;
  const beside = W >= H * PLAN_BESIDE_FROM;
  const head = beside
    ? heading(k, 'Website relaunch plan')
    : heading(k, 'Website relaunch plan', 'Six weeks from kick-off to launch day.');
  // Wide: a summary column at the right. Tall: a stat row under the chart.
  const sideW = beside ? W * 0.2 : 0;
  const gridW = beside ? W - sideW - u * 7 : W;
  const statH = u * 18;
  const nameW = gridW * (beside ? 0.24 : 0.25);
  const weekW = (gridW - nameW) / WEEKS.length;
  const atWeek = (w: number) => nameW + w * weekW;
  const headerH = u * 12;
  const rowsTop = head.top + headerH + u * 2;
  const todayH = u * 6;
  const rowsBottom = H - todayH - u * 3 - (beside ? 0 : statH + u * 6);
  const rows = TASKS.length + 1;
  const rowH = (rowsBottom - rowsTop) / rows;
  const hair = Math.max(1, u * 0.25);
  const els: Element[] = [...head.els];
  // The weeks across the top, a faint line at each week's start.
  WEEKS.forEach((date, i) => {
    const x = atWeek(i);
    els.push(
      k.text(x + u * 1.5, head.top, weekW - u * 2, u * 6, `Wk ${i + 1}`, { textBold: true }),
      k.text(x + u * 1.5, head.top + u * 6, weekW - u * 2, u * 6, date),
      rule(k, x, head.top, hair, rowsBottom - head.top),
    );
  });
  els.push(rule(k, 0, rowsTop - u, gridW, hair));
  const nameH = Math.min(u * 7, rowH * 0.55);
  const ownerH = Math.min(u * 6, rowH - nameH);
  const barH = Math.min(u * 6, rowH * 0.42);
  const row = (i: number, name: string, owner: string) => {
    const y = rowsTop + i * rowH;
    const ty = y + (rowH - nameH - ownerH) / 2;
    els.push(
      k.text(0, ty, nameW - u * 2, nameH, name, { textSize: 'lg', textBold: true }),
      k.text(0, ty + nameH, nameW - u * 2, ownerH, owner),
      rule(k, 0, y + rowH, gridW, hair),
    );
    return y;
  };
  TASKS.forEach(([name, owner, from, to, done], i) => {
    const y = row(i, name, owner);
    els.push(
      k.shape(
        'progress-bar',
        atWeek(from) + u,
        y + (rowH - barH) / 2,
        (to - from) * weekW - u * 2,
        barH,
        {
          progress: done,
        },
      ),
    );
  });
  // Launch day: a milestone diamond at the plan's end.
  const ly = row(TASKS.length, 'Launch', '9 November');
  const dd = Math.min(rowH * 0.7, u * 10);
  els.push(
    k.shape('diamond', atWeek(WEEKS.length) - dd, ly + (rowH - dd) / 2, dd, dd, { label: '' }),
  );
  // Today: a firm line through the rows and a tag under them.
  const tx = atWeek(TODAY);
  const tagW = u * 16;
  els.push(
    k.shape('square', tx - u * 0.4, rowsTop - u, u * 0.8, rowsBottom - rowsTop + u, { label: '' }),
    k.shape('square', tx - tagW / 2, rowsBottom + u * 2, tagW, todayH, {
      label: 'Today',
      textBold: true,
      borderRadius: 'full',
    }),
  );
  const facts = [
    ['6', 'Weeks'],
    ['5', 'Workstreams'],
    ['1', 'Launch day'],
  ] as const;
  if (!beside) {
    els.push(
      k.shape('stat-row', 0, H - statH, W, statH, {
        borderRadius: 'md',
        stats: [...facts.slice(0, 2), [`${DONE}%`, 'Done so far'] as const].map(
          ([value, caption]) => ({
            value,
            caption,
          }),
        ),
      }),
    );
    return els;
  }
  // The summary: how much is done as a ring, then the plan's size in figures.
  const sx = W - sideW;
  const ring = Math.min(sideW, (H - head.top) * 0.42);
  els.push(
    k.shape('progress-ring', sx + (sideW - ring) / 2, head.top, ring, ring, {
      progress: DONE,
      label: `${DONE}%`,
      textSize: 'lg',
    }),
    k.text(sx, head.top + ring + u * 2, sideW, u * 7, 'Done so far', {
      textAlignX: 'center',
      textBold: true,
    }),
  );
  const factsTop = head.top + ring + u * 13;
  const factH = (H - factsTop) / 2;
  facts.slice(0, 2).forEach(([value, caption], i) => {
    const y = factsTop + i * factH;
    els.push(
      rule(k, sx, y - u * 2, sideW, hair),
      k.title(sx, y, sideW, Math.min(u * 12, factH * 0.6), value),
      k.text(sx, y + Math.min(u * 12, factH * 0.6) + u, sideW, u * 6, caption),
    );
  });
  return els;
}

export const slideRoadmap = (b: LayoutBox): Element[] => roadmap(kit(b));
export const slideAgenda = (b: LayoutBox): Element[] => agenda(kit(b));
export const slideQuote = (b: LayoutBox): Element[] => quotePage(kit(b));
export const slideTeam = (b: LayoutBox): Element[] => teamPage(kit(b));
export const slideProjectPlan = (b: LayoutBox): Element[] => projectPlan(kit(b));
