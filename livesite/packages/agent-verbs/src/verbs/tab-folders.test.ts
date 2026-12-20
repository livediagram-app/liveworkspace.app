import { describe, expect, it } from 'vitest';
import { contextOf, DOC_A, fakeApi, library } from '../testing/fake-api';
import { listedTabsOf } from '../mcp/tab-folder-tools';
import { tabLs } from './tab';

// docs/specs/006-design/tab-folders.md "Agents": a site has one tab, so agents change no tab folders; tab ls and
// read_design still show a fork-era tab's folder.

const FILE = `/designs/${DOC_A}`;

type Tab = { id: string; name: string; orderIndex: number; folder?: string };

// The file's tabs, answering a read and recording each tab-order write (applied, as the api would).
function fileWith(tabs: Tab[], status = 200) {
  const writes: unknown[] = [];
  let current = tabs;
  const route = async (request: Request) => {
    if (request.method === 'PUT') {
      const body = (await request.json()) as { tabs: { id: string; folder: string | null }[] };
      writes.push(body);
      if (status !== 200) return Response.json({ error: 'forbidden' }, { status });
      current = body.tabs.map((t, i) => {
        const name = current.find((c) => c.id === t.id)!.name;
        return t.folder
          ? { id: t.id, name, orderIndex: i, folder: t.folder }
          : { id: t.id, name, orderIndex: i };
      });
    }
    return Response.json({ design: { id: DOC_A, name: 'Auth flow', tabs: current } });
  };
  return { writes, route };
}

const TABS: Tab[] = [
  { id: 'tab-one-0000', name: 'Overview', orderIndex: 0, folder: 'Plans' },
  { id: 'tab-two-0000', name: 'Details', orderIndex: 1 },
];

describe('tab ls', () => {
  it('prints the tab folder of a tab in one', async () => {
    const { route } = fileWith(TABS);
    const out = await tabLs.run!(
      contextOf(fakeApi({ ...library, [FILE]: route })),
      tabLs.input.parse({ site: 'Auth flow' }),
    );
    expect(out.tabs.map((t) => t.folder)).toEqual(['Plans', undefined]);
    expect(tabLs.text!(out)).toEqual(['1  tab-o  "Overview"  in "Plans"', '2  tab-t  "Details"']);
  });
});

describe('a fork-era tab folder, read', () => {
  it('lists a tab with its folder for read_design', () => {
    expect(listedTabsOf(TABS)).toEqual([
      { id: 'tab-one-0000', name: 'Overview', folder: 'Plans' },
      { id: 'tab-two-0000', name: 'Details' },
    ]);
  });
});
