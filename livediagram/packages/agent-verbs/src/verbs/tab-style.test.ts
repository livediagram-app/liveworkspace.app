import { describe, expect, it } from 'vitest';
import { contextOf, DOC_A, fakeApi, library } from '../testing/fake-api';
import { tabStyle } from './tab-style';

// `tab style` (docs/specs/015-api/cli.md "Commands"), the MCP's style_document: one `style` changeset a tab.
const TABS = [
  { id: 'tab-one-0000', name: 'Overview', orderIndex: 0 },
  { id: 'tab-two-0000', name: 'Details', orderIndex: 1 },
  { id: 'tab-ext-0000', name: 'Linked', orderIndex: 2, connection: { kind: 'plan', id: 'p' } },
];

const answer = (tabId: string, dryRun = false) =>
  Response.json({
    dryRun,
    changeset: dryRun
      ? null
      : { id: `cs_${tabId.slice(4, 7)}`, tabId, rev: 4, previousRev: 3, rebasedOver: 1 },
    results: [],
    text: dryRun
      ? 'dry run · rev 3 · nothing written'
      : `~ tab theme default→forest\nrev 3→4 · revert`,
    warnings: [],
    lint: null,
  });

function host(refuse?: (tabId: string) => Response | undefined) {
  const sent: { tabId: string; body: unknown; dryRun: boolean }[] = [];
  const changesets = (tabId: string) => async (request: Request) => {
    const body: unknown = JSON.parse(await request.text());
    const dryRun = new URL(request.url).searchParams.get('dryRun') === '1';
    sent.push({ tabId, body, dryRun });
    return refuse?.(tabId) ?? answer(tabId, dryRun);
  };
  const routes: Record<string, unknown> = {
    ...library,
    [`/documents/${DOC_A}`]: { document: { id: DOC_A, name: 'Auth flow', tabs: TABS } },
    [`/documents/${DOC_A}/tabs/tab-one-0000`]: {
      tab: { elements: Array.from({ length: 3 }, (_, i) => ({ id: `s${i}`, type: 'sticky' })) },
    },
  };
  for (const tab of TABS) {
    routes[`/documents/${DOC_A}/tabs/${tab.id}/changesets`] = changesets(tab.id);
    routes[`/documents/${DOC_A}/tabs/${tab.id}/changesets?dryRun=1`] = changesets(tab.id);
  }
  return { sent, ctx: contextOf(fakeApi(routes)) };
}

describe('tab style', () => {
  it('restyles every own tab without --tab, one changeset each and no base, skipping a connected tab', async () => {
    const { sent, ctx } = host();
    const out = await tabStyle.run!(
      ctx,
      tabStyle.input.parse({ doc: 'Auth flow', theme: 'forest' }),
    );
    expect(sent).toEqual([
      { tabId: 'tab-one-0000', body: { style: { theme: 'forest' } }, dryRun: false },
      { tabId: 'tab-two-0000', body: { style: { theme: 'forest' } }, dryRun: false },
    ]);
    expect(tabStyle.text!(out)).toEqual([
      'Restyled tab "Overview": theme forest.\n~ tab theme default→forest\nrev 3→4 · revert\nRestyled tab "Details": theme forest.\n~ tab theme default→forest\nrev 3→4 · revert',
    ]);
    expect(tabStyle.quiet!(out)).toEqual(['cs_one', 'cs_two']);
  });

  it("picks one tab's look from its elements for --style auto, and says a dry run would", async () => {
    const { sent, ctx } = host();
    const out = await tabStyle.run!(
      ctx,
      tabStyle.input.parse({ doc: 'Auth flow', tab: 'Overview', style: 'auto', dryRun: true }),
    );
    expect(sent).toEqual([
      {
        tabId: 'tab-one-0000',
        body: { style: { theme: 'sand', finish: 'marker' } },
        dryRun: true,
      },
    ]);
    expect(out).toMatchObject({ dryRun: true, changesets: [] });
    expect(out.text).toBe(
      'Would restyle tab "Overview": theme sand, finish marker.\ndry run · rev 3 · nothing written',
    );
  });

  it('refuses nothing to set, an unknown id, and a document with no tabs of its own', async () => {
    const { sent, ctx } = host();
    const refusal = (input: Record<string, unknown>, c = ctx) =>
      tabStyle.run!(c, tabStyle.input.parse({ doc: 'Auth flow', ...input })).catch(
        (e: unknown) => e,
      );
    expect(await refusal({})).toMatchObject({ status: 400, code: 'usage' });
    expect(await refusal({ finish: 'glossy' })).toMatchObject({
      status: 400,
      code: 'invalid_value',
      message: expect.stringMatching(/^Unknown finish "glossy"/),
    });
    expect(sent).toEqual([]);
    const linked = contextOf(
      fakeApi({
        ...library,
        [`/documents/${DOC_A}`]: { document: { id: DOC_A, name: 'Auth flow', tabs: [TABS[2]] } },
      }),
    );
    expect(await refusal({ theme: 'forest' }, linked)).toMatchObject({
      status: 404,
      message: 'That document has no tabs to restyle.',
      hint: 'livediagram tab ls "Auth flow"',
    });
  });

  it('says the tabs already restyled before a refusal', async () => {
    const locked = () =>
      Response.json({ error: 'tab_locked', message: 'the tab is locked' }, { status: 423 });
    const { ctx } = host((tabId) => (tabId === 'tab-two-0000' ? locked() : undefined));
    const err = await tabStyle.run!(
      ctx,
      tabStyle.input.parse({ doc: 'Auth flow', font: 'inter' }),
    ).catch((e: unknown) => e);
    expect(err).toMatchObject({ status: 423 });
    expect(ctx.notices[0]).toBe('Restyled tab "Overview": font inter.');
  });

  it('says them too when the next tab cannot be read to pick its look', async () => {
    // tab-two has no answer to a read in the host.
    const { ctx } = host();
    await expect(
      tabStyle.run!(ctx, tabStyle.input.parse({ doc: 'Auth flow', style: 'auto' })),
    ).rejects.toThrow();
    expect(ctx.notices[0]).toMatch(/^Restyled tab "Overview": /);
  });
});
