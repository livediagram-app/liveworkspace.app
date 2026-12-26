import { describe, expect, it } from 'vitest';
import { contextOf, DOC_A, fakeApi, library, tabsOfA } from '../testing/fake-api';
import { styleTabs } from '../pages/style-tabs';
import { tabStyle } from './tab-style';

// `tab style`, the MCP's style_design (docs/specs/015-api/mcp-server.md §4.9g): one tab_style change a tab on the pages
// route, every tab in order when none is named.
const tabPages = (id: string) => `/designs/${DOC_A}/tabs/${id}/pages`;

function styled(refuse?: string) {
  const seen: { path: string; body: unknown }[] = [];
  const answer = (id: string) => async (req: Request) => {
    seen.push({
      path: new URL(req.url).pathname.replace(/^\/api/, ''),
      body: JSON.parse(await req.text()) as unknown,
    });
    if (id === refuse)
      return Response.json({ error: 'tab_locked', message: 'The tab is locked.' }, { status: 409 });
    return Response.json({ tab: { rev: 4 }, lines: [], pages: [] });
  };
  const api = fakeApi({
    ...library,
    ...tabsOfA,
    [tabPages('tab-one-0000')]: answer('tab-one-0000'),
    [tabPages('tab-two-0000')]: answer('tab-two-0000'),
  });
  return { seen, api };
}

describe('tab style', () => {
  it('restyles every tab in tab order when none is named', async () => {
    const { seen, api } = styled();
    const out = await tabStyle.run!(
      contextOf(api),
      tabStyle.input.parse({ site: 'Auth flow', theme: 'ocean', finish: 'sketch' }),
    );
    expect(seen.map((s) => s.path)).toEqual([tabPages('tab-one-0000'), tabPages('tab-two-0000')]);
    expect(seen[0]!.body).toEqual({
      pages: [{ op: 'tab_style', theme: 'ocean', finish: 'sketch' }],
    });
    expect(tabStyle.text!(out)).toEqual([
      '~ Restyled tab "Overview": theme ocean, finish sketch.',
      '~ Restyled tab "Details": theme ocean, finish sketch.',
    ]);
    expect(tabStyle.quiet!(out)).toEqual(['tab-one-0000', 'tab-two-0000']);
  });

  it('restyles only the tab named, by name or prefix, font included', async () => {
    const { seen, api } = styled();
    const out = await tabStyle.run!(
      contextOf(api),
      tabStyle.input.parse({ site: 'Auth flow', tab: 'Details', font: 'lora' }),
    );
    expect(seen).toHaveLength(1);
    expect(seen[0]!.body).toEqual({ pages: [{ op: 'tab_style', font: 'lora' }] });
    expect(out.tabs).toEqual([{ tabId: 'tab-two-0000', name: 'Details', rev: 4 }]);
  });

  it("checks each value with the MCP's own schema", () => {
    expect(tabStyle.input.safeParse({ site: 'A', theme: 'nope' }).success).toBe(false);
    expect(tabStyle.input.safeParse({ site: 'A', font: 'comic' }).success).toBe(false);
    expect(tabStyle.input.safeParse({ site: 'A', finish: 'glossy' }).success).toBe(false);
  });

  it('refuses nothing to change, and names the tabs restyled before a refused one', async () => {
    const { api } = styled('tab-two-0000');
    await expect(
      tabStyle.run!(contextOf(api), tabStyle.input.parse({ site: 'Auth flow' })),
    ).rejects.toMatchObject({
      code: 'usage',
      message: 'Give at least one of theme, finish or font.',
    });
    await expect(
      tabStyle.run!(contextOf(api), tabStyle.input.parse({ site: 'Auth flow', theme: 'ocean' })),
    ).rejects.toMatchObject({
      message: 'Tab "Details": The tab is locked. Restyled before it: "Overview".',
    });
    // The api failing part way names them too; failing at the first is the failure itself.
    const down = (id: string) =>
      fakeApi({
        ...library,
        ...tabsOfA,
        [tabPages('tab-one-0000')]: () => Response.json({ tab: { rev: 4 }, lines: [], pages: [] }),
        [tabPages(id)]: () => new Response('down', { status: 500 }),
      });
    const look = tabStyle.input.parse({ site: 'Auth flow', theme: 'ocean' });
    await expect(tabStyle.run!(contextOf(down('tab-two-0000')), look)).rejects.toMatchObject({
      message: expect.stringContaining('Restyled before it: "Overview".'),
    });
    await expect(tabStyle.run!(contextOf(down('tab-one-0000')), look)).rejects.toMatchObject({
      status: 500,
    });
    const first = styled('tab-one-0000');
    await expect(
      tabStyle.run!(
        contextOf(first.api),
        tabStyle.input.parse({ site: 'Auth flow', theme: 'ocean' }),
      ),
    ).rejects.toMatchObject({ message: 'Tab "Overview": The tab is locked.' });
  });
});

describe('styleTabs', () => {
  it('names the tabs when the one asked for is not there, and says when none is reachable', async () => {
    const { api } = styled();
    expect(await styleTabs(api, DOC_A, 'tab-nine', { theme: 'ocean' }, 'mcp')).toEqual({
      ok: false,
      code: 'unknown_tab',
      message:
        'No tab "tab-nine" in this site. Tabs: Overview (tab-one-0000), Details (tab-two-0000).',
    });
    const empty = fakeApi({
      [`/designs/${DOC_A}`]: { design: { id: DOC_A, tabs: [{ id: 'x', outOfScope: true }] } },
    });
    expect(await styleTabs(empty, DOC_A, undefined, { theme: 'ocean' }, 'mcp')).toMatchObject({
      message: 'This site has no tab you can reach.',
    });
  });
});
