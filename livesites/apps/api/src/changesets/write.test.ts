import type { Tab } from '@livesites/design';
import { defaultSiteTheme, type Site, type SiteSection } from '@livesites/design/site';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleSites } from '../routes/sites';
import { makeTestRouteContext } from '../routes/test-route-context';
import { sqliteD1, type SqliteD1 } from '../test-sqlite-d1';
import { readStoredTab } from './stored-tab';
import { writeChangeset } from './write';

// What a changeset's write keeps of who wrote it, beside the tab (docs/specs/050-connected-content/connected-content.md
// "What a rule may publish"; section-library.md "Who chose the plan"): settled from the author, never from what the
// content says, and in the one batch with the content it is about.

const ANA = 'user_ana';
const section = (id: string, more: object): SiteSection =>
  ({
    id,
    pageId: 'home',
    kind: 'hero',
    root: { id: `r-${id}`, type: 'section', props: {} },
    ...more,
  }) as SiteSection;
const site = (...sections: SiteSection[]): Site => ({
  v: 1,
  settings: { name: 'Harbour' },
  theme: defaultSiteTheme(),
  pages: [{ id: 'home', route: '/', title: 'Home' }],
  sections,
});
const box = { id: 'a', type: 'shape', shape: 'square', x: 0, y: 0, width: 10, height: 10 };
const source = {
  kind: 'diagram',
  app: 'livediagram',
  itemId: 'd1',
  name: 'Map',
  tabs: ['t'],
  show: 'full',
  by: 'user_eve',
};
const connected = section('s1', { kind: 'diagram', source });
const contact = section('s2', {
  kind: 'contact',
  sendTo: { kind: 'plan', planId: 'p1', chosenBy: 'user_eve' },
});

let db: SqliteD1;

async function write(next: (tab: Tab) => Tab) {
  const stored = (await readStoredTab(db.env, 'D', 't1'))!;
  return writeChangeset(db.env, {
    siteId: 'D',
    tabId: 't1',
    stored,
    next: next(stored.tab),
    author: { id: ANA, name: 'Ana', color: '#123456' },
    tokenId: null,
    baseRev: null,
    prevRev: null,
    textFor: (w) => w.id,
    revertOf: null,
  });
}
const people = () => db.sql.prepare('SELECT person, here FROM source_people').all();
const kept = () =>
  JSON.parse(db.sql.prepare("SELECT data FROM tabs WHERE id = 't1'").get()!.data as string) as Tab;
const withBoth = (tab: Tab): Tab => ({
  ...tab,
  elements: [{ ...box, x: 5 }] as never,
  site: site(connected, contact),
});

beforeEach(async () => {
  vi.spyOn(console, 'info').mockImplementation(() => {});
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  db = sqliteD1();
  const made = await handleSites(
    makeTestRouteContext('POST', '/api/sites', {
      env: db.env,
      owner: ANA,
      verifiedUserId: ANA,
      body: { id: 'D', name: 'Site', tabs: [{ id: 't1', name: 'Site', elements: [box] }] },
    }),
  );
  expect(made.status).toBe(201);
});
afterEach(() => vi.restoreAllMocks());

describe('writeChangeset', () => {
  it('names its author beside a source it brings, and as who chose a form’s plan', async () => {
    expect(people()).toEqual([]);
    expect((await write(withBoth)).kind).toBe('written');
    expect(people().map((row) => ({ ...row }))).toEqual([{ person: ANA, here: 1 }]);
    const sendTo = kept().site!.sections.find((s) => s.id === 's2')!.sendTo;
    expect(sendTo).toMatchObject({ planId: 'p1', chosenBy: ANA });
  });

  it('keeps nobody for a write that lost its race, and none for one that brings no source', async () => {
    const raced = await write((tab) => {
      db.sql.prepare("UPDATE tabs SET rev = rev + 1 WHERE id = 't1'").run();
      return withBoth(tab);
    });
    expect(raced).toEqual({ kind: 'stale' });
    expect(people()).toEqual([]);
    const moved = await write((tab) => ({ ...tab, elements: [{ ...box, x: 5 }] as never }));
    expect(moved.kind).toBe('written');
    expect(people()).toEqual([]);
  });
});
