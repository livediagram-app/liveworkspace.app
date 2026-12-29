import { describe, expect, it } from 'vitest';
import { cpuBudgetMs, cpuMsOf } from '@liveworkspace/vitest-config/cpu-time';
import { relative } from 'node:path';
import { COLOUR, PAGE_SHEETS, REPO, read, scan } from './lib/stylesheet-scan';

// An element that darkens its text on hover in light mode (`hover:text-slate-900`) and sets its own text in dark
// (`dark:text-slate-300`) needs a dark hover text as well (`dark:hover:text-white`): without one the light hover
// rule applies in dark mode too and paints near-black text on the dark hover fill. The People tab's Everyone,
// Admins and Members chips did (Work Tracker 2043). This reads every file the site's sheets draw, the way
// hover-tie-guard.test.ts does, one class string or one line at a time
// (liveworkspace/docs/specs/010-site/site.md "Stylesheets").

type Gap = { file: string; hover: string };

// A text colour class's mode (dark or not) and whether a hover is among its states.
function textClass(token: string): { dark: boolean; hover: boolean } | null {
  const parts = token.split(':');
  const utility = parts.pop()!.replace(/^!|!$/g, '');
  const match = COLOUR.exec(utility);
  if (!match || match[1] !== 'text' || parts.some((v) => v.startsWith('['))) return null;
  // A hover on a group or peer is another element's state; its own pair is checked the same way.
  return { dark: parts.includes('dark'), hover: parts.some((v) => v === 'hover') };
}

function gapsIn(file: string, text: string): Gap[] {
  if (/\.test\.tsx?$/.test(file)) return [];
  const units = [...text.matchAll(/`[^`]*`|'[^'\n]*'|"[^"\n]*"/g)].map(([m]) => m);
  const gaps = new Map<string, Gap>();
  for (const unit of units) {
    const classes = unit
      .split(/[\s'"`,()]+/)
      .filter(Boolean)
      .map((token) => ({ token, at: textClass(token) }))
      .filter((c) => c.at);
    const darkText = classes.some((c) => c.at!.dark && !c.at!.hover);
    const darkHover = classes.some((c) => c.at!.dark && c.at!.hover);
    if (!darkText || darkHover) continue;
    for (const c of classes) {
      if (!c.at!.dark && c.at!.hover) gaps.set(c.token, { file, hover: c.token });
    }
  }
  return [...gaps.values()];
}

describe('a light hover text with a dark text beside it has a dark hover text', () => {
  const sheets = ['app/globals.css', ...PAGE_SHEETS].map(scan);
  let gaps: Gap[] = [];
  const ms = cpuMsOf(() => {
    const drawn = new Set(sheets.flatMap(({ files }) => [...files]));
    gaps = [...drawn].flatMap((file) => gapsIn(file, read(file)));
  });

  it('reads every file the site draws, within budget', () => {
    expect(ms).toBeLessThan(cpuBudgetMs(5_000));
  });

  it('leaves no hover text that paints over a dark-mode text', () => {
    expect(gaps.map((g) => `${relative(REPO, g.file)}: ${g.hover}`)).toEqual([]);
  });

  it("fails on the People tab's chip as it was before Work Tracker 2043, and passes with the dark hover", () => {
    const before =
      "'text-slate-600 hover:bg-slate-50 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-700/60'";
    expect(gapsIn('/TeamView.tsx', before).map((g) => g.hover)).toEqual(['hover:text-slate-900']);
    const after = before.replace(/'$/, " dark:hover:text-white'");
    expect(gapsIn('/TeamView.tsx', after)).toEqual([]);
  });

  it('reads a state-qualified dark hover as one, and leaves light-only and test files alone', () => {
    expect(
      gapsIn(
        '/x.tsx',
        "'enabled:hover:text-slate-900 dark:text-slate-300 dark:enabled:hover:text-white'",
      ),
    ).toEqual([]);
    expect(gapsIn('/x.tsx', "'text-slate-600 hover:text-slate-900'")).toEqual([]);
    expect(
      gapsIn('/x.tsx', "'hover:text-slate-900 group-hover:text-white dark:bg-slate-800'"),
    ).toEqual([]);
    expect(gapsIn('/x.test.tsx', "'hover:text-slate-900 dark:text-slate-300'")).toEqual([]);
  });
});
