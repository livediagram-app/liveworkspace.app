// Restyling tabs (docs/specs/024-agents/pages-for-agents.md "Restyling a tab"): style_document on the MCP and
// `tab style` on the CLI. tab_style on the tab named, or on every tab the caller may reach, one edit each, so a
// theme can change at any time. A refusal names the tabs restyled before it.
import { PART_WAY } from '@liveworkspace/agent-verbs/part-way';
import type { ApiClient } from '@liveworkspace/api-client';
import type { DocumentResponse } from '@livedocuments/api-schema';
import { changePages, type PagesRefused } from './pages-calls';

export type TabLook = {
  style?: string;
  theme?: string;
  font?: string;
  finish?: 'flexible' | 'professional' | 'sketch' | 'marker';
};

export type TabsRestyled = {
  ok: true;
  tabs: { tabId: string; name: string; rev: number }[];
  lines: string[];
};

export const NO_LOOK = 'Give at least one of style, theme, font and finish.';

export async function styleTabs(
  api: ApiClient,
  documentId: string,
  tabId: string | undefined,
  look: TabLook,
  door: 'mcp' | 'cli',
): Promise<TabsRestyled | PagesRefused> {
  const given = Object.fromEntries(Object.entries(look).filter(([, v]) => v !== undefined));
  if (Object.keys(given).length === 0)
    return { ok: false, code: 'invalid_value', message: NO_LOOK };
  const { document } = await api.json<DocumentResponse>(
    `/documents/${encodeURIComponent(documentId)}`,
  );
  const nameOf = (id: string) => document.tabs.find((t) => t.id === id)?.name ?? id;
  // Every tab is every tab of the document's own: a connected tab stands for another file.
  const ids = tabId
    ? [tabId]
    : document.tabs.filter((t) => !t.outOfScope && !t.connection).map((t) => t.id);
  if (ids.length === 0)
    return { ok: false, code: 'tab_needed', message: 'This document has no tab you can reach.' };
  const tabs: TabsRestyled['tabs'] = [];
  const lines: string[] = [];
  for (const id of ids) {
    const done = await changePages(
      api,
      documentId,
      { tabId: id, changes: [{ op: 'tab_style', ...given }] },
      door,
    ).catch((err: unknown) => {
      // The api failing part way: the tabs restyled before it are named, as for a refusal.
      if (tabs.length === 0) throw err;
      return { ok: false as const, ...PART_WAY };
    });
    if (!done.ok) {
      const before = tabs.length
        ? ` (${tabs.map((t) => `"${t.name}"`).join(', ')} restyled first)`
        : '';
      return { ...done, message: `${done.message}${before}` };
    }
    const name = nameOf(done.tabId);
    tabs.push({ tabId: done.tabId, name, rev: done.tab.rev });
    lines.push(...done.lines.map((l) => `"${name}": ${l}`));
  }
  return { ok: true, tabs, lines };
}
