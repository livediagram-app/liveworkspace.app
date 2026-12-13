// The Project Plan infographic layout (docs/specs/007-editor/pages-mode.md "Layouts", Time): a Gantt chart of
// workstreams across six weeks. Same contract as page-layouts.ts: the page's content box in, uncoloured elements out, a
// tall page stacking and a wide one setting side by side. (It sat beside the old Steps layouts until Work Tracker 1745
// rebuilt those; it is the Time category's.)
import type { Element } from '@livedocuments/document';
import { heading, type Kit } from './page-layout-kit';

// A faint hairline between rows: a filled sliver at this opacity.
const RULE_FAINT = 0.25;
function rule(k: Kit, x: number, y: number, w: number, h: number): Element {
  return k.shape('square', x, y, w, h, { label: '', opacity: RULE_FAINT });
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

export function projectPlan(k: Kit): Element[] {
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
