import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

// Every app's write path names the agent that wrote (Work Tracker 1381): miss one and History silently shows the
// person. So each call of recordItemEditor in a product's api passes itemAgentOf, and each API client's create
// (createItemGrant) names its agent too. Scans the products' api sources and the routes they share
// (packages/api-core), never imports them.
const ROOT = join(__dirname, '../../..');

function sources(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    // testing/: the shared test suites, which write no one's item.
    if (name === 'testing') continue;
    if (statSync(path).isDirectory()) sources(path, out);
    else if (name.endsWith('.ts') && !name.endsWith('.test.ts')) out.push(path);
  }
  return out;
}

const apis = readdirSync(ROOT)
  .filter((name) => name.startsWith('live'))
  .map((name) => join(ROOT, name, 'apps/api/src'))
  .filter((dir) => {
    try {
      return statSync(dir).isDirectory();
    } catch {
      return false;
    }
  });

// Where a write path can be: each product's own, and the one they share.
const writers = [...apis, join(ROOT, 'packages/api-core/src')];

// Each call of `fn` in `text`, from its name to its closing parenthesis.
function callsOf(text: string, fn: string): string[] {
  const out: string[] = [];
  for (let at = text.indexOf(`${fn}(`); at >= 0; at = text.indexOf(`${fn}(`, at + 1)) {
    let depth = 0;
    let end = at + fn.length;
    for (; end < text.length; end++) {
      if (text[end] === '(') depth++;
      else if (text[end] === ')' && --depth === 0) break;
    }
    out.push(text.slice(at, end + 1));
  }
  return out;
}

// livemanage's room is handed the agent its route already read (person's `Caller`), so its one call names that instead;
// and it takes no changesets, each record being its own request.
const READ_AT_THE_ROUTE: Readonly<Record<string, string>> = {
  'livemanage/apps/api/src/person/room.ts': 'livemanage/apps/api/src/routes/persons.ts',
};
const NO_CHANGESETS = new Set(['livemanage']);

describe("every app's write path names its agent", () => {
  it('finds the apps', () => {
    expect(apis.length).toBeGreaterThanOrEqual(6);
  });

  it('passes itemAgentOf to every recordItemEditor and createItemGrant call', () => {
    const missing: string[] = [];
    let seen = 0;
    for (const file of writers.flatMap((dir) => sources(dir))) {
      const text = readFileSync(file, 'utf8');
      for (const fn of ['recordItemEditor', 'createItemGrant'])
        for (const call of callsOf(text, fn)) {
          seen++;
          const path = file.slice(ROOT.length + 1);
          const route = READ_AT_THE_ROUTE[path];
          const named = route
            ? /\bagent\b/.test(call) &&
              readFileSync(join(ROOT, route), 'utf8').includes('itemAgentOf(')
            : call.includes('itemAgentOf(');
          if (!named) missing.push(`${path}: ${fn}`);
        }
    }
    expect(missing).toEqual([]);
    // Each product's room records its editors, liveplanner's contact form makes a plan, and the shared route makes
    // every product's item.
    expect(seen).toBeGreaterThanOrEqual(9);
    const shared = readFileSync(join(ROOT, 'packages/api-core/src/routes/item-doors.ts'), 'utf8');
    expect(callsOf(shared, 'createItemGrant')).toHaveLength(1);
  });
});

// A create the index files before its room refuses it would sit in the person's lists, empty: every file that makes
// an API client's item (createItemGrant) also drops it when the room refuses (dropRefusedCreate).
describe("every app's create undoes a refused one", () => {
  it('calls dropRefusedCreate wherever it calls createItemGrant', () => {
    const missing: string[] = [];
    for (const file of writers.flatMap((dir) => sources(dir))) {
      const text = readFileSync(file, 'utf8');
      if (
        callsOf(text, 'createItemGrant').length > 0 &&
        callsOf(text, 'dropRefusedCreate').length === 0
      )
        missing.push(file.slice(ROOT.length + 1));
    }
    expect(missing).toEqual([]);
  });
});

// inbox-reading.md "AI comments": an agent's changeset can carry a new comment (a whole-tab replace), so every app's
// changeset route hands the submit the stamp a comment route puts on one.
describe("every app's changeset marks an agent's comments", () => {
  it('passes agentCommentStampOf to every submitChangeset route call', () => {
    const missing: string[] = [];
    let seen = 0;
    for (const dir of apis) {
      if (NO_CHANGESETS.has(dir.slice(ROOT.length + 1).split('/')[0]!)) continue;
      const file = join(dir, 'routes/changesets.ts');
      const text = readFileSync(file, 'utf8');
      for (const call of callsOf(text, 'submitChangeset')) {
        seen++;
        if (!call.includes('agentCommentStampOf(')) missing.push(file.slice(ROOT.length + 1));
      }
    }
    expect(missing).toEqual([]);
    expect(seen).toBeGreaterThanOrEqual(6);
  });
});
