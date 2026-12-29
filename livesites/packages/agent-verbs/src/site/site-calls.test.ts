import { describe, expect, it } from 'vitest';
import type { SiteChangesAnswer } from '@livesites/api-schema';
import { SITE_TEMPLATES, buildSiteFromTemplate } from '@livesites/templates/site';
import { DOC_A, fakeApi } from '../testing/fake-api';
import {
  changeSite,
  changeSiteTab,
  publishSite,
  readSite,
  siteTabIdOf,
  siteViewOf,
} from './site-calls';

// The site calls (docs/specs/024-agents/site-for-agents.md "The front doors"): which tab, the view with its publish
// state, the changes with Describe It's words, and publishing, each answering in the api's own words when refused.
const ONE = 'tab-one-0000';
const TWO = 'tab-two-0000';
const DESIGN = `/designs/${DOC_A}`;
const TAB = `${DESIGN}/tabs/${ONE}`;
const site = buildSiteFromTemplate(SITE_TEMPLATES.find((t) => t.id === 'bakery')!);
const STATUS = {
  state: 'live',
  address: { url: 'https://harbour.livesites.app' },
  changes: 1,
  can: { publish: true, manage: true, signedIn: true },
};
const ANSWER: SiteChangesAnswer = { tab: { id: ONE, rev: 5 }, lines: [], pages: [], checks: [] };
const failure = (status: number, body: unknown) => () =>
  new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });

const designWith = (
  tabs: { id: string; name: string; orderIndex: number; outOfScope?: true }[],
) => ({
  [DESIGN]: { design: { id: DOC_A, name: 'Auth flow', tabs } },
});

describe('siteTabIdOf', () => {
  it('takes the first tab by order, a tab by id, and a tab by the name it alone has', async () => {
    const api = fakeApi({
      [DESIGN]: {
        design: {
          tabs: [
            { id: TWO, name: 'Details', orderIndex: 1 },
            { id: ONE, name: 'Overview', orderIndex: 0 },
            { id: 'gone', name: 'Hidden', orderIndex: 2, outOfScope: true },
          ],
        },
      },
    });
    expect(await siteTabIdOf(api, DOC_A, undefined)).toBe(ONE);
    expect(await siteTabIdOf(api, DOC_A, TWO)).toBe(TWO);
    expect(await siteTabIdOf(api, DOC_A, ' details ')).toBe(TWO);
  });

  it('names the tabs for one it does not hold, and says when there are none to reach', async () => {
    const api = fakeApi(designWith([{ id: ONE, name: 'Overview', orderIndex: 0 }]));
    expect(await siteTabIdOf(api, DOC_A, 'Nope')).toEqual({
      ok: false,
      code: 'unknown_tab',
      message: `No tab "Nope" in this site. Tabs: Overview (${ONE}).`,
    });
    const none = fakeApi(
      designWith([{ id: ONE, name: 'Overview', orderIndex: 0, outOfScope: true }]),
    );
    expect(await siteTabIdOf(none, DOC_A, undefined)).toMatchObject({
      ok: false,
      code: 'tab_needed',
    });
  });

  it('answers the api’s refusal when the site cannot be read', async () => {
    const api = fakeApi({
      [DESIGN]: failure(404, { error: 'not_found', message: 'No such site.' }),
    });
    expect(await siteTabIdOf(api, DOC_A, undefined)).toMatchObject({ ok: false });
  });
});

describe('siteViewOf and readSite', () => {
  const routes = (extra: Record<string, unknown> = {}) => ({
    ...designWith([{ id: ONE, name: 'Overview', orderIndex: 0 }]),
    [TAB]: { tab: { id: ONE, rev: 4, elements: [], site } },
    [`${DESIGN}/publish`]: STATUS,
    ...extra,
  });

  it('prints the view with the publish state, and a tab with no site says how to start one', async () => {
    const read = await readSite(fakeApi(routes()), DOC_A, { budget: 8000 });
    expect(read).toMatchObject({ ok: true, hasSite: true, rev: 4, tabId: ONE });
    expect('text' in read && read.text).toContain(
      'publishing: live at https://harbour.livesites.app',
    );
    const none = await readSite(
      fakeApi(routes({ [TAB]: { tab: { id: ONE, rev: 1, elements: [] } } })),
      DOC_A,
      { budget: 8000 },
    );
    expect(none).toMatchObject({ ok: true, hasSite: false });
    expect('text' in none && none.text).toContain('"op": "start"');
  });

  it('names a ref that is not there, listing the pages', async () => {
    const out = await readSite(fakeApi(routes()), DOC_A, { budget: 8000, ref: '/nowhere' });
    expect(out).toMatchObject({ ok: false, code: 'ref_unknown' });
    expect('message' in out && out.message).toContain('No page or section "/nowhere"');
  });

  it('prints a page by ref, and leaves the address out when there is none', async () => {
    const api = fakeApi(
      routes({ [`${DESIGN}/publish`]: { ...STATUS, address: null, state: 'draft' } }),
    );
    const out = await readSite(api, DOC_A, { budget: 8000, ref: '/' });
    expect('text' in out && out.text).toContain('page 1');
    const whole = await readSite(api, DOC_A, { budget: 8000 });
    expect('text' in whole && whole.text).toContain('publishing: draft, 1 change');
  });

  it('says publishing is off or not shown, and passes a server failure on', async () => {
    const view = (status: number) =>
      siteViewOf(
        fakeApi(routes({ [`${DESIGN}/publish`]: failure(status, { error: 'x' }) })),
        DOC_A,
        { id: ONE, rev: 4, elements: [], site } as never,
        { budget: 8000 },
      );
    const off = await view(503);
    expect('text' in off && off.text).toContain('publishing: not set up here');
    const hidden = await view(403);
    expect('text' in hidden && hidden.text).toContain('publishing: shown to the site’s Editors');
    await expect(view(500)).rejects.toThrow();
  });

  it('passes the tab refusals on', async () => {
    const lost = await readSite(
      fakeApi({ [DESIGN]: failure(404, { error: 'not_found' }) }),
      DOC_A,
      {
        budget: 8000,
      },
    );
    expect(lost).toMatchObject({ ok: false });
    const noTab = await readSite(fakeApi(routes()), DOC_A, { budget: 8000, tabId: 'Nope' });
    expect(noTab).toMatchObject({ ok: false, code: 'unknown_tab' });
    const gone = await readSite(
      fakeApi(routes({ [TAB]: failure(404, { error: 'tab_not_found', message: 'No tab.' }) })),
      DOC_A,
      { budget: 8000 },
    );
    expect(gone).toMatchObject({ ok: false, code: 'tab_not_found' });
  });
});

describe('changeSite', () => {
  const routes = (extra: Record<string, unknown> = {}) => ({
    ...designWith([{ id: ONE, name: 'Overview', orderIndex: 0 }]),
    [`${TAB}/site`]: ANSWER,
    '/site-ai': { reply: '{"pages":[]}', provider: 'test' },
    ...extra,
  });

  it('sends the changes as one batch, with Describe It’s reply for a described start', async () => {
    const api = fakeApi(routes());
    const done = await changeSite(
      api,
      DOC_A,
      {
        changes: [
          { op: 'start', describe: 'A pottery studio' } as never,
          { op: 'add_page', title: 'Menu' },
        ],
      },
      'mcp',
    );
    expect(done).toMatchObject({ ok: true, designId: DOC_A, tabId: ONE });
    expect(api.calls).toEqual([DESIGN, '/site-ai', `${TAB}/site`]);
  });

  it('names the change whose description could not be drafted, and the tab it could not find', async () => {
    const api = fakeApi(
      routes({ '/site-ai': failure(400, { error: 'ai_failed', message: 'Try other words.' }) }),
    );
    expect(
      await changeSiteTab(
        api,
        DOC_A,
        ONE,
        [{ op: 'add_page', title: 'X' }, { op: 'start', describe: 'A shop' } as never],
        'cli',
      ),
    ).toMatchObject({ ok: false, code: 'ai_failed', change: 1 });
    expect(
      await changeSite(fakeApi(routes()), DOC_A, { tabId: 'Nope', changes: [] }, 'cli'),
    ).toMatchObject({
      ok: false,
      code: 'unknown_tab',
    });
  });

  it('answers the api’s refusal naming the change', async () => {
    const api = fakeApi(
      routes({
        [`${TAB}/site`]: failure(400, {
          error: 'page_unknown',
          message: 'No page "/x".',
          change: 0,
        }),
      }),
    );
    expect(
      await changeSiteTab(api, DOC_A, ONE, [{ op: 'remove_page', page: '/x' }], 'cli'),
    ).toEqual({ ok: false, code: 'page_unknown', message: 'No page "/x".', change: 0 });
  });
});

describe('publishSite', () => {
  const publishing = (extra: Record<string, unknown> = {}) =>
    fakeApi({
      [`${DESIGN}/publish`]: (r: Request) =>
        Response.json({
          status: STATUS,
          warnings:
            r.method === 'POST'
              ? [
                  { route: '/menu', message: 'No description.' },
                  { route: null, message: 'No logo.' },
                ]
              : [],
        }),
      [`${DESIGN}/publish/unpublish`]: { ...STATUS, state: 'unpublished', address: null },
      ...extra,
    });

  it('publishes with its warnings, and says where the site is', async () => {
    expect(await publishSite(publishing(), DOC_A, { name: 'harbour' })).toMatchObject({
      ok: true,
      state: 'live',
      url: 'https://harbour.livesites.app',
      warnings: ['/menu: No description.', 'No logo.'],
      lines: ['+ the site is live at https://harbour.livesites.app'],
    });
  });

  it('publishes with no warnings listed and no address yet', async () => {
    const api = fakeApi({
      [`${DESIGN}/publish`]: { status: { ...STATUS, state: 'publishing', address: null } },
    });
    expect(await publishSite(api, DOC_A, {})).toMatchObject({
      url: null,
      warnings: [],
      lines: ['+ the site is publishing'],
    });
  });

  it('unpublishes, holding the address for 30 days', async () => {
    const done = await publishSite(publishing(), DOC_A, { unpublish: true });
    expect(done).toMatchObject({
      ok: true,
      state: 'unpublished',
      lines: ['- the site is unpublished; its address is held for 30 days'],
    });
    const other = await publishSite(
      fakeApi({ [`${DESIGN}/publish/unpublish`]: { ...STATUS, state: 'live' } }),
      DOC_A,
      { unpublish: true },
    );
    expect(other).toMatchObject({ lines: ['- the site is live; its address is held for 30 days'] });
  });

  it('says why a publish was refused, naming up to ten problems', async () => {
    const problems = Array.from({ length: 12 }, (_, i) => ({
      route: i === 0 ? null : `/p${i}`,
      message: `Problem ${i}.`,
    }));
    const refused = await publishSite(
      publishing({
        [`${DESIGN}/publish`]: failure(422, {
          error: 'site_has_problems',
          message: 'Fix these.',
          problems,
        }),
      }),
      DOC_A,
      {},
    );
    expect(refused).toMatchObject({ ok: false, code: 'site_has_problems' });
    const message = 'message' in refused ? refused.message : '';
    expect(message).toMatch(/^Fix these\. the site: Problem 0\. \/p1: Problem 1\./);
    expect(message).not.toContain('Problem 10');
    const plain = await publishSite(
      publishing({
        [`${DESIGN}/publish`]: failure(409, { error: 'name_taken', message: 'Taken.' }),
      }),
      DOC_A,
      {},
    );
    expect(plain).toEqual({ ok: false, code: 'name_taken', message: 'Taken.' });
  });

  it('falls back to the api’s generic refusal when the body is not a publish failure', async () => {
    for (const body of ['not json', JSON.stringify({ error: 'x' })]) {
      const out = await publishSite(
        publishing({ [`${DESIGN}/publish`]: failure(404, body) }),
        DOC_A,
        {},
      );
      expect(out).toMatchObject({ ok: false });
    }
  });

  it('passes a server failure on', async () => {
    const api = publishing({ [`${DESIGN}/publish`]: failure(500, 'boom') });
    await expect(publishSite(api, DOC_A, {})).rejects.toThrow();
  });
});
