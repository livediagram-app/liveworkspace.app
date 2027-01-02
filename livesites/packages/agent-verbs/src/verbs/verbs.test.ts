import { describe, expect, it } from 'vitest';
import type { ChangesetSummary } from '@livesites/api-schema';
import { SITE_TEMPLATES, buildSiteFromTemplate } from '@livesites/templates/site';
import { contextOf, DOC_A, DOC_C, fakeApi, library, tabsOfA } from '../testing/fake-api';
import { changesetLs, changesetRevert, changesetShow } from './changeset';
import { siteLs, siteItemView } from './site';
import { columns } from './shared';
import { tabLs, tabView } from './tab';

const tabPath = `/sites/${DOC_A}/tabs/tab-one-0000`;

describe('columns', () => {
  it('pads every column but the last to its widest cell', () => {
    expect(
      columns([
        ['a', 'bbb', 'c'],
        ['dddd', 'e', 'f'],
      ]),
    ).toEqual(['a     bbb  c', 'dddd  e    f']);
  });
});

describe('site ls', () => {
  it('lists what others shared with --shared, with the role and the owner, and takes no other list with it', async () => {
    const theirs = { savedAt: Date.UTC(2026, 8, 1), teamId: null, role: 'view' };
    const api = fakeApi({
      '/sites?shared=1&limit=200&q=budget': {
        sites: [
          { ...theirs, id: DOC_C, name: 'Team budget', ownerName: 'Ada' },
          { ...theirs, id: DOC_A, name: 'Budget' },
        ],
      },
    });
    const ls = (input: object) => siteLs.run!(contextOf(api), siteLs.input.parse(input));
    const shared = await ls({ shared: true, query: 'budget', limit: '1' });
    expect(shared.sites[0]).toMatchObject({ id: DOC_C, role: 'view', owner: 'Ada' });
    expect(siteLs.text!(shared)).toEqual([
      'bbbb  "Team budget"  shared · view · Ada  2026-09-01',
      '… 1 more; --limit 2, or narrow with a query',
    ]);
    expect(api.calls).toEqual(['/sites?shared=1&limit=200&q=budget']);
    const bare = fakeApi({ '/sites?shared=1&limit=200': { sites: [] } });
    expect(await siteLs.run!(contextOf(bare), siteLs.input.parse({ shared: true }))).toEqual({
      sites: [],
      more: 0,
    });
    for (const more of [{ archived: true }, { team: 'personal' }, { trash: true }])
      await expect(ls({ shared: true, ...more })).rejects.toMatchObject({ code: 'usage' });
  });

  it('lists the Archived alone with --archived, from the index', async () => {
    const api = fakeApi({
      '/sites?team=all&limit=200&archived=1': {
        sites: [{ id: DOC_C, name: 'Put away', savedAt: Date.UTC(2026, 8, 1), teamId: null }],
      },
      '/teams': { teams: [] },
    });
    const archived = await siteLs.run!(contextOf(api), siteLs.input.parse({ archived: true }));
    expect(archived.sites.map((d) => [d.name, d.library])).toEqual([['Put away', 'personal']]);
    expect(api.calls).not.toContain('/sites');
  });

  it('lists newest first with refs, and narrows by a query', async () => {
    const ctx = contextOf(fakeApi(library));
    const all = await siteLs.run!(ctx, siteLs.input.parse({}));
    expect(all.sites.map((d) => [d.ref, d.name, d.updated])).toEqual([
      ['aaaa2', 'Auth flow v2', '2026-10-03'],
      ['bbbb', 'Shop', '2026-10-02'],
      ['aaaa1', 'Auth flow', '2026-10-01'],
    ]);
    expect(siteLs.text!(all)).toEqual([
      'aaaa2  "Auth flow v2"  personal  2026-10-03',
      'bbbb   "Shop"          personal  2026-10-02',
      'aaaa1  "Auth flow"     personal  2026-10-01',
    ]);
    expect(siteLs.quiet!(all)).toEqual(['aaaa2', 'bbbb', 'aaaa1']);
    // The index finds by name or folder name, as find_sites does: Shop sits in a folder called Auth.
    const search = contextOf(
      fakeApi({
        ...library,
        '/sites?team=all&limit=200&q=AUTH': {
          sites: [
            { id: DOC_A, name: 'Auth flow', savedAt: Date.UTC(2026, 9, 1), teamId: null },
            { id: DOC_C, name: 'Shop', savedAt: Date.UTC(2026, 9, 2), teamId: null },
          ],
        },
      }),
    );
    const some = await siteLs.run!(search, siteLs.input.parse({ query: 'AUTH', limit: '1' }));
    expect(some).toMatchObject({ more: 1, query: 'AUTH' });
    expect(some.sites.map((d) => [d.ref, d.name])).toEqual([['aaaa1', 'Auth flow']]);
    expect(siteLs.text!(some).at(-1)).toBe('… 1 more; --limit 2, or narrow with a query');
    // Past the flag's maximum, the line suggests narrowing, never a --limit the flag would refuse.
    expect(siteLs.text!({ sites: [], more: 250 }).at(-1)).toBe(
      '… 250 more; narrow with a query (--limit goes up to 200)',
    );
  });

  it('says when nothing is there, or nothing matches', async () => {
    const ctx = contextOf(fakeApi({ '/sites': { sites: [] }, '/teams': { teams: [] } }));
    expect(siteLs.text!(await siteLs.run!(ctx, siteLs.input.parse({})))).toEqual(['no sites']);
    expect(siteLs.text!(await siteLs.run!(ctx, siteLs.input.parse({ query: 'x' })))).toEqual([
      'no sites match "x"',
    ]);
  });

  it('refuses a limit out of range', () => {
    expect(siteLs.input.safeParse({ limit: '0' }).success).toBe(false);
    expect(siteLs.input.safeParse({ limit: '201' }).success).toBe(false);
  });
});

describe('site view', () => {
  it('prints the overview view the api renders', async () => {
    const api = fakeApi({
      ...library,
      [`/sites/${DOC_C}`]: { site: { id: DOC_C, name: 'Shop', tabs: [] } },
      [`/sites/${DOC_C}?view=overview`]: { text: 'design Shop · 1 tab' },
    });
    const out = await siteItemView.run!(contextOf(api), { site: 'shop' });
    expect(siteItemView.text!(out)).toEqual(['design Shop · 1 tab']);
  });

  it("sends a share link's code with the requests after it", async () => {
    const codes: string[] = [];
    const api = fakeApi({
      '/share/abc123': { site: { id: DOC_C, name: 'Shop' } },
      [`/sites/${DOC_C}`]: { site: { id: DOC_C, name: 'Shop', tabs: [] } },
      [`/sites/${DOC_C}?view=overview`]: { text: 'design Shop' },
    });
    await siteItemView.run!(contextOf(api, codes), {
      site: 'https://livesites.app/site/shared?s=abc123',
    });
    expect(codes).toEqual(['abc123']);
  });
});

describe('tab ls', () => {
  it('lists the tabs in order with refs', async () => {
    const out = await tabLs.run!(contextOf(fakeApi({ ...library, ...tabsOfA })), {
      site: 'Auth flow',
    });
    expect(tabLs.text!(out)).toEqual(['1  tab-o  "Overview"', '2  tab-t  "Details"']);
    expect(tabLs.quiet!(out)).toEqual(['tab-o', 'tab-t']);
    expect(tabLs.text!({ tabs: [] })).toEqual(['no tabs']);
  });
});

describe('tab view', () => {
  const site = buildSiteFromTemplate(SITE_TEMPLATES[0]!);
  const plain = { tab: { id: 'tab-one-0000', name: 'Overview', rev: 3, elements: [], site } };

  it('prints the site view by default, as site outline does', async () => {
    const api = fakeApi({ ...library, ...tabsOfA, [tabPath]: plain });
    const out = await tabView.run!(contextOf(api), tabView.input.parse({ site: 'Auth flow' }));
    expect(tabView.text!(out)[0]).toMatch(/^site "/);
    const one = await tabView.run!(
      contextOf(api),
      tabView.input.parse({ site: 'Auth flow', tab: 'Overview', ref: 'header', budget: '300' }),
    );
    expect(tabView.text!(one)[0]).toContain('header.');
  });

  it('asks the api for the comments view with its options, as text or JSON', async () => {
    const api = fakeApi({ ...library, ...tabsOfA, [tabPath]: { threads: [] } });
    const input = { site: 'Auth flow', view: 'comments', budget: '300', all: true };
    const out = await tabView.run!(contextOf(api), tabView.input.parse(input));
    expect(tabView.text!(out)).toEqual(['{"threads":[]}']);
    expect(tabView.json!(out)).toEqual({ text: '{"threads":[]}' });
    expect(api.calls.at(-1)).toBe(`${tabPath}?view=comments&budget=300&all=1`);
    const json = await tabView.run!(
      contextOf(api),
      tabView.input.parse({ site: 'Auth flow', view: 'comments', json: true }),
    );
    expect(tabView.json!(json)).toEqual({ threads: [] });
    expect(api.calls.at(-1)).toBe(`${tabPath}?view=comments&json=1`);
  });

  it('prints the plain tab as stored with --raw', async () => {
    const api = fakeApi({ ...library, ...tabsOfA, [tabPath]: plain });
    const out = await tabView.run!(
      contextOf(api),
      tabView.input.parse({ site: 'Auth flow', raw: true }),
    );
    expect(tabView.json!(out)).toEqual(plain.tab);
    expect(tabView.text!(out)).toEqual([JSON.stringify(plain.tab)]);
  });
});

const changeset = (over: Partial<ChangesetSummary>): ChangesetSummary => ({
  id: 'cs_8k2m4q7d1x',
  tabId: 'tab-one-0000',
  rev: 4,
  author: { name: 'Claude', color: '#000' },
  agent: true,
  summary: 'Add sign in',
  counts: { added: 2, changed: 1, removed: 0 },
  revertOf: null,
  createdAt: Date.UTC(2026, 9, 5, 7, 30),
  ...over,
});

describe('changeset ls', () => {
  // docs/specs/015-api/blueprints/cli.md: --limit is held to the list route's cap (CHANGESET_LIST_MAX).
  it("refuses a --limit past the api's cap of 100 before asking it", () => {
    expect(changesetLs.input.parse({ site: 'x', limit: 100 }).limit).toBe(100);
    expect(() => changesetLs.input.parse({ site: 'x', limit: 150 })).toThrow();
  });

  it('lists the changesets of a site, or of one tab', async () => {
    const api = fakeApi({
      ...library,
      ...tabsOfA,
      [`/sites/${DOC_A}/changesets?limit=20`]: {
        changesets: [
          changeset({}),
          changeset({
            id: 'cs_2',
            tabId: 'gone',
            agent: false,
            summary: null,
            revertOf: 'cs_1',
            author: { name: 'Webber', color: '#fff' },
          }),
        ],
      },
      [`/sites/${DOC_A}/changesets?limit=5&tab=tab-two-0000`]: { changesets: [] },
    });
    const out = await changesetLs.run!(
      contextOf(api),
      changesetLs.input.parse({ site: 'Auth flow' }),
    );
    expect(changesetLs.text!(out)).toEqual([
      'cs_8k2m4q7d1x  rev 4  "Overview"  Claude (agent)  "Add sign in"  +2 ~1 -0  2026-10-05 07:30',
      'cs_2  rev 4  "gone"  Webber  reverts cs_1  +2 ~1 -0  2026-10-05 07:30',
    ]);
    expect(changesetLs.quiet!(out)).toEqual(['cs_8k2m4q7d1x', 'cs_2']);
    const none = await changesetLs.run!(
      contextOf(api),
      changesetLs.input.parse({ site: 'Auth flow', tab: 'Details', limit: 5 }),
    );
    expect(changesetLs.text!(none)).toEqual(['no changesets']);
  });
});

describe('changeset show', () => {
  it('prints the summary line, then the result lines', async () => {
    const api = fakeApi({
      ...library,
      ...tabsOfA,
      [`/sites/${DOC_A}/changesets/cs_8k2m4q7d1x`]: {
        changeset: changeset({}),
        results: [],
        text: '+ n3 square "Sign in"',
      },
      [`/sites/${DOC_A}/changesets/cs_9`]: {
        changeset: changeset({ tabId: 'gone' }),
        results: [],
        text: '',
      },
    });
    const out = await changesetShow.run!(contextOf(api), {
      site: 'Auth flow',
      changeset: 'cs_8k2m4q7d1x',
    });
    expect(changesetShow.text!(out)).toEqual([
      'cs_8k2m4q7d1x  rev 4  "Overview"  Claude (agent)  "Add sign in"  +2 ~1 -0  2026-10-05 07:30',
      '+ n3 square "Sign in"',
    ]);
    expect(
      (await changesetShow.run!(contextOf(api), { site: 'Auth flow', changeset: 'cs_9' })).line,
    ).toContain('"gone"');
  });
});

describe('changeset revert', () => {
  const path = `/sites/${DOC_A}/changesets/cs_8k2m4q7d1x/revert`;

  it('reverts one changeset as a new one, naming what it kept', async () => {
    const api = fakeApi({
      ...library,
      ...tabsOfA,
      [path]: {
        changeset: { id: 'cs_9', tabId: 'tab-one-0000', rev: 6, previousRev: 5, rebasedOver: 0 },
        reverted: 2,
        kept: [{ id: 'n3', reason: 'changed' }],
        lint: null,
      },
    });
    const out = await changesetRevert.run!(contextOf(api), {
      site: 'Auth flow',
      changeset: 'cs_8k2m4q7d1x',
    });
    expect(changesetRevert.text!(out)).toEqual([
      'reverted 2 · rev 5→6 · cs_9',
      'kept n3 (changed)',
    ]);
    expect(changesetRevert.quiet!(out)).toEqual(['cs_9']);
  });

  it('says when there was nothing left to revert', async () => {
    const api = fakeApi({
      ...library,
      ...tabsOfA,
      [path]: { changeset: null, reverted: 0, kept: [{ id: 'n1', reason: 'gone' }], lint: null },
    });
    const out = await changesetRevert.run!(contextOf(api), {
      site: 'Auth flow',
      changeset: 'cs_8k2m4q7d1x',
    });
    expect(changesetRevert.text!(out)).toEqual(['nothing to revert', 'kept n1 (gone)']);
    expect(changesetRevert.quiet!(out)).toEqual([]);
  });
});
