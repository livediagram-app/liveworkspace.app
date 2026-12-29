// A site's edits over the room (docs/specs/030-site/site-model.md "Where it lives"): a change rides a tab-meta op
// with its site steps, and a receiver applies them over its own site, so two people editing different sections at
// once both keep theirs. The save to the api carries the same steps (tab-save-changes).
import { describe, expect, it } from 'vitest';
import type { Tab } from '@livesites/design';
import { defaultSiteTheme, setNodeProps, insertSection, type Site } from '@livesites/design/site';
import { mergeSaveOverStored, tabSaveChanges } from '@livesites/design';
import { tabBroadcastOps } from './tab-broadcast-ops';
import { applyRoomOpToTabs } from './room-op-apply';

const site = (): Site => ({
  v: 1,
  settings: { name: 'Test' },
  theme: defaultSiteTheme(),
  pages: [{ id: 'home', route: '/', title: 'Home' }],
  sections: ['a', 'b'].map((id) => ({
    id,
    pageId: 'home',
    kind: 'text' as const,
    root: {
      id: `${id}r`,
      type: 'section' as const,
      props: {},
      children: [{ id: `${id}t`, type: 'text' as const, props: { text: id } }],
    },
  })),
});

const tab = (s: Site): Tab => ({ id: 't1', name: 'Site', elements: [], site: s });
const textOf = (t: Tab, sectionId: string) =>
  t.site!.sections.find((s) => s.id === sectionId)!.root.children![0]!.props.text;

describe('site ops over the room', () => {
  it('sends a site change as a tab-meta op with its steps', () => {
    const before = tab(site());
    const after = tab(setNodeProps(site(), 'a', 'at', 'desktop', { text: 'A2' }));
    const ops = tabBroadcastOps(before, after);
    expect(ops).toHaveLength(1);
    const op = ops[0]!;
    expect(op.kind).toBe('tab-meta');
    expect(op.kind === 'tab-meta' && op.siteSteps?.sections).toEqual([{ kind: 'put', id: 'a' }]);
  });

  it('keeps a local edit to another section when a peer changes one', () => {
    const base = site();
    const peer = tab(setNodeProps(base, 'a', 'at', 'desktop', { text: 'Peer' }));
    const [op] = tabBroadcastOps(tab(base), peer);
    const mine = tab(setNodeProps(base, 'b', 'bt', 'desktop', { text: 'Mine' }));
    const [merged] = applyRoomOpToTabs([mine], op!);
    expect(textOf(merged!, 'a')).toBe('Peer');
    expect(textOf(merged!, 'b')).toBe('Mine');
  });

  it('merges a save over the stored site by its steps', () => {
    const base = site();
    const stored = tab(setNodeProps(base, 'a', 'at', 'desktop', { text: 'Stored' }));
    const savedAfter = tab(
      insertSection(base, 'home', {
        id: 'c',
        kind: 'text',
        root: { id: 'cr', type: 'section', props: {} },
      }),
    );
    const changes = tabSaveChanges(tab(base), savedAfter);
    const body = mergeSaveOverStored(stored, savedAfter, changes);
    expect(textOf(body, 'a')).toBe('Stored');
    expect(body.site!.sections.map((s) => s.id)).toEqual(['a', 'b', 'c']);
  });

  it("keeps its own site when a peer's is unreadable", () => {
    const op = {
      kind: 'tab-meta' as const,
      tabId: 't1',
      patch: { site: { pages: 'nope' } } as unknown as Partial<Tab>,
    };
    const [next] = applyRoomOpToTabs([tab(site())], op);
    expect(next!.site).toEqual(site());
  });
});
