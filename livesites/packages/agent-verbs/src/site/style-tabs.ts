// Restyling tabs that exist (docs/specs/015-api/mcp-server.md §4.9g): the MCP's style_site and the CLI's
// `tab style`. A tab's theme, finish or font changes, one tab or every tab of the site, each as one tab_style change
// on the pages route, so the api applies the theme as the editor's pick does and everyone with the site open sees it
// at once. Both doors answer and refuse in these words.
import { PART_WAY } from '@liveworkspace/agent-verbs/part-way';
import type { ApiClient } from '@liveworkspace/api-client';
import {
  CLIENT_HEADER,
  type SiteResponse,
  type TabStyleAnswer,
  type TabStyleChange,
} from '@livesites/api-schema';
import type { Finish } from '@livesites/design';
import { tabPath } from '../verbs/shared';
import { refusedBy, type SiteRefused } from './refused-by';

export type StyleAsked = { theme?: string; finish?: Finish; font?: string };
export type Styled = { tabId: string; name: string; rev: number };
export type StyleDone = { ok: true; tabs: Styled[]; lines: string[] };
export type StyleRefused = SiteRefused;

/** One tab_style change sent for a tab, with the revision it left the tab at. */
async function styleTab(
  api: ApiClient,
  siteId: string,
  tabId: string,
  change: TabStyleChange,
  door: 'mcp' | 'cli',
): Promise<{ ok: true; rev: number } | SiteRefused> {
  try {
    const { tab } = await api.json<TabStyleAnswer>(`${tabPath(siteId, tabId)}/pages`, {
      method: 'POST',
      headers: { [CLIENT_HEADER]: door },
      body: JSON.stringify({ pages: [change] }),
    });
    return { ok: true, rev: tab.rev };
  } catch (err) {
    return refusedBy(err);
  }
}

/** `tabId` restyles that tab alone (by its id); absent, every tab the caller reaches, in tab order. */
export async function styleTabs(
  api: ApiClient,
  siteId: string,
  tabId: string | undefined,
  asked: StyleAsked,
  door: 'mcp' | 'cli',
): Promise<StyleDone | StyleRefused> {
  const change: TabStyleChange = {
    op: 'tab_style',
    ...(asked.theme ? { theme: asked.theme } : {}),
    ...(asked.finish ? { finish: asked.finish } : {}),
    ...(asked.font ? { font: asked.font } : {}),
  };
  const said = [
    ...(asked.theme ? [`theme ${asked.theme}`] : []),
    ...(asked.finish ? [`finish ${asked.finish}`] : []),
    ...(asked.font ? [`font ${asked.font}`] : []),
  ];
  if (said.length === 0)
    return { ok: false, code: 'usage', message: 'Give at least one of theme, finish or font.' };
  const { site: siteItem } = await api.json<SiteResponse>(`/sites/${encodeURIComponent(siteId)}`);
  const tabs = siteItem.tabs
    .filter((t) => !t.outOfScope)
    .sort((a, b) => a.orderIndex - b.orderIndex);
  // Every tab is every tab of the site's own: a connected tab stands for another file.
  const targets = tabs.filter((t) => (tabId ? t.id === tabId : !t.connection));
  if (targets.length === 0)
    return {
      ok: false,
      code: 'unknown_tab',
      message: tabId
        ? `No tab "${tabId}" in this site. Tabs: ${tabs.map((t) => `${t.name} (${t.id})`).join(', ')}.`
        : 'This site has no tab you can reach.',
    };
  // One tab after another: a refusal, or the api failing part way, stops the run, and the tabs before it stay restyled and are named.
  const styled: Styled[] = [];
  for (const tab of targets) {
    const done = await styleTab(api, siteId, tab.id, change, door).catch((err: unknown) => {
      if (styled.length === 0) throw err;
      return { ok: false as const, ...PART_WAY };
    });
    if (!done.ok) {
      const before = styled.length
        ? ` Restyled before it: ${styled.map((s) => `"${s.name}"`).join(', ')}.`
        : '';
      return { ok: false, code: done.code, message: `Tab "${tab.name}": ${done.message}${before}` };
    }
    styled.push({ tabId: tab.id, name: tab.name, rev: done.rev });
  }
  return {
    ok: true,
    tabs: styled,
    lines: styled.map((s) => `Restyled tab "${s.name}": ${said.join(', ')}.`),
  };
}
