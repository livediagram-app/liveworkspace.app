import { describe, expect, it } from 'vitest';
import type { Tab } from '@livesites/design';
import { defaultSiteTheme, setNodeProps, type Site } from '@livesites/design/site';
import {
  historyApplyRemoteOp,
  historyCommit,
  historyUndo,
  type History,
} from '@/hooks/canvas/useSiteHistory';
import { remoteRoomOp, remoteTabOp } from './room-op-apply';
import { tabBroadcastOps } from './tab-broadcast-ops';

// Undo on a site someone else edits too (liveworkspace/docs/specs/011-workbench/undo-with-others.md "Sites"): a change
// carries the whole site, and my own edit still comes off.

const site = (): Site => ({
  v: 1,
  settings: { name: 'Test' },
  theme: defaultSiteTheme(),
  pages: [{ id: 'home', route: '/', title: 'Home' }],
  sections: [
    {
      id: 's',
      pageId: 'home',
      kind: 'text',
      root: {
        id: 'r',
        type: 'section',
        props: {},
        children: ['a', 'b'].map((id) => ({ id, type: 'text' as const, props: { text: id } })),
      },
    },
  ],
});
const tab = (s: Site): Tab => ({ id: 't1', name: 'Site', elements: [], site: s });
const set = (s: Site, id: string, text: string) => setNodeProps(s, 's', id, 'desktop', { text });
const words = (h: History) =>
  h.present[0]!.site!.sections[0]!.root.children!.map((n) => n.props.text);
const edited = (next: Site): History =>
  historyCommit({ past: [], present: [tab(site())], future: [] }, () => [tab(next)]);

describe('undo after a peer changed the same site', () => {
  const mine = set(site(), 'a', 'mine');

  it('takes back my words and keeps theirs in the same section', () => {
    const [op] = tabBroadcastOps(tab(mine), tab(set(mine, 'b', 'theirs')));
    const h = historyUndo(historyApplyRemoteOp(edited(mine), remoteRoomOp(op!, [tab(mine)])));
    expect(words(h)).toEqual(['a', 'theirs']);
    expect(h.leftAsIs).toBeUndefined();
  });

  it('leaves the words they wrote over and says so', () => {
    const [op] = tabBroadcastOps(tab(mine), tab(set(mine, 'a', 'theirs')));
    const h = historyUndo(historyApplyRemoteOp(edited(mine), remoteRoomOp(op!, [tab(mine)])));
    expect(words(h)).toEqual(['theirs', 'b']);
    expect(h.leftAsIs).toBeDefined();
  });

  it('does the same for a whole tab of theirs, and leaves a tab without a site alone', () => {
    const op = { kind: 'tab' as const, tabId: 't1', tab: tab(set(mine, 'b', 'theirs')) };
    const h = historyUndo(historyApplyRemoteOp(edited(mine), remoteTabOp(op, [tab(mine)])));
    expect(words(h)).toEqual(['a', 'theirs']);
    const bare = { id: 't1', name: 'T', elements: [] };
    const none = historyCommit({ past: [], present: [bare], future: [] }, () => [
      { ...bare, name: 'Mine' },
    ]);
    const left = historyUndo(
      historyApplyRemoteOp(none, remoteTabOp({ kind: 'tab', tabId: 't1', tab: bare }, [bare])),
    );
    expect(left.present[0]!.site).toBeUndefined();
  });
});
