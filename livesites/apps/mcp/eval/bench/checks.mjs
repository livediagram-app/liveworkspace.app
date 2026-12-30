// What a task's checks are written with: plain readers over a run's snapshot (what was made, read back through the
// tools) and its transcript (what was said). A check states one requirement of the prompt and answers yes or no, so
// a round's score is a count, never an opinion. Pure: no server, no clock.

export const lc = (s) => (s ?? '').toString().toLowerCase();

function asRegex(word) {
  return word instanceof RegExp
    ? word
    : new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
}

// ---- what was made ---------------------------------------------------------------------------------------------

// Every page of the sites made, from the site view: `page 2 p2 /menu "Menu" (nav off)`, then one line a section.
export function pagesOf(snap) {
  const out = [];
  for (const site of snap.sites ?? []) {
    for (const line of (site.view ?? '').split('\n')) {
      const page = /^page (\d+) (\S+) (\S+) ("(?:[^"\\]|\\.)*")/.exec(line);
      if (page)
        out.push({
          siteId: site.id,
          n: Number(page[1]),
          id: page[2],
          route: page[3],
          title: JSON.parse(page[4]),
          sections: [],
        });
      const section = /^ {2}\d+ (\S+) ([\w-]+)/.exec(line);
      if (section && out.length) out.at(-1).sections.push({ id: section[1], variant: section[2] });
    }
  }
  return out;
}

// The gallery pictures the pages place, by id: `src /api/images/<id>?d=<site>` on a node line.
export function placedPictures(snap) {
  const text = (snap.sites ?? []).flatMap((s) => s.pages ?? []).join('\n');
  return new Set([...text.matchAll(/\/api\/images\/([\w-]+)/g)].map((m) => m[1]));
}

// ---- everything as text ---------------------------------------------------------------------------------------

// One lowercase string of every word the run made: the sites' names, their views and each page's nodes.
function allText(snap) {
  return lc(
    (snap.sites ?? [])
      .flatMap((s) => [s.name, s.view, ...(s.pages ?? [])])
      .filter(Boolean)
      .join('\n'),
  );
}

// ---- checks with a reason --------------------------------------------------------------------------------------

const show = (w) => (w instanceof RegExp ? w.source : w);

// Every word appears in what was made; the detail names the missing.
export function mentionsAll(snap, words) {
  const text = allText(snap);
  const missing = words.filter((w) => !asRegex(w).test(text));
  return {
    pass: missing.length === 0,
    detail: missing.length ? `missing: ${missing.map(show).join(', ')}` : null,
  };
}

export function atLeast(n, have, what) {
  return { pass: have >= n, detail: have >= n ? null : `${have} ${what}, wanted ${n}+` };
}

// ---- running a task's checks ---------------------------------------------------------------------------------------

// Every task's first check: the run made or changed something, and ended with a reply.
const BASE_CHECKS = [
  ['made something', ({ snap }) => (snap.sites ?? []).some((d) => !d.missing)],
  ['replied', ({ run }) => (run.finalText ?? '').trim().length > 0],
];

export function runChecks(task, ctx) {
  const all = [...BASE_CHECKS, ...(task.checks ?? [])];
  return all.map(([name, fn]) => {
    try {
      const got = fn(ctx);
      if (typeof got === 'object' && got !== null)
        return { name, pass: !!got.pass, detail: got.detail ?? null };
      return { name, pass: !!got, detail: null };
    } catch (err) {
      return { name, pass: false, detail: `check threw: ${err?.message ?? err}` };
    }
  });
}
