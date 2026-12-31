import { describe, expect, it } from 'vitest';
import { opForScope, opFromScopedSender, scopedSenderMayRelay } from './room-scope';

// docs/specs/013-workspace/tab-scoped-share-links.md, Realtime. A session admitted on a link scoped to one
// tab must receive nothing about another tab and must not be able to change
// one. These are the pure rules the room applies to every frame; the tests
// fail closed on anything they don't name.

const SCOPE = 't2';

describe('opForScope (what a scoped session receives)', () => {
  it('passes everything through to an unscoped session', () => {
    const op = { kind: 'el', tabId: 't1', op: {} };
    expect(opForScope(op, null)).toBe(op);
  });

  it('delivers ops on its own tab', () => {
    for (const kind of ['el', 'tab', 'tab-meta', 'el-delta', 'vote', 'cursor', 'laser']) {
      const op = { kind, tabId: SCOPE };
      expect(opForScope(op, SCOPE), kind).toBe(op);
    }
  });

  it('drops ops on any other tab', () => {
    for (const kind of ['el', 'tab', 'tab-meta', 'el-delta', 'vote', 'cursor', 'laser']) {
      expect(opForScope({ kind, tabId: 't1' }, SCOPE), kind).toBeNull();
    }
  });

  it('drops a selection that does not say which tab it is on', () => {
    expect(opForScope({ kind: 'select', elementId: 'e1' }, SCOPE)).toBeNull();
    expect(opForScope({ kind: 'select', elementId: 'e1', tabId: SCOPE }, SCOPE)).not.toBeNull();
  });

  it('withholds the retired activity-log ops a stale client may still send', () => {
    expect(opForScope({ kind: 'log', entry: { tabId: SCOPE } }, SCOPE)).toBeNull();
    expect(opForScope({ kind: 'log-remove', entryId: 'e1' }, SCOPE)).toBeNull();
  });

  it('redacts document-meta the way the REST document is redacted', () => {
    const op = {
      kind: 'document-meta',
      name: 'Plan',
      tabs: [
        { id: 't1', name: 'Pricing', orderIndex: 0, folder: 'Money' },
        { id: 't2', name: 'Roadmap', orderIndex: 1 },
      ],
    };
    expect(opForScope(op, SCOPE)).toEqual({
      kind: 'document-meta',
      name: 'Plan',
      tabs: [
        { id: 't1', name: '', orderIndex: 0, outOfScope: true },
        { id: 't2', name: 'Roadmap', orderIndex: 1 },
      ],
    });
  });

  it('delivers the tab-less notices', () => {
    for (const kind of ['share-revoked', 'share-rescoped', 'document-trashed']) {
      const op = { kind };
      expect(opForScope(op, SCOPE), kind).toBe(op);
    }
  });

  it('fails closed on anything it does not recognise', () => {
    expect(opForScope({ kind: 'something-new' }, SCOPE)).toBeNull();
    expect(opForScope(null, SCOPE)).toBeNull();
    expect(opForScope('el', SCOPE)).toBeNull();
    expect(opForScope({ kind: 'document-meta', tabs: 'nope' }, SCOPE)).toBeNull();
  });
});

describe('scopedSenderMayRelay (what a scoped session may send)', () => {
  it('lets an unscoped session send anything the role allows', () => {
    expect(scopedSenderMayRelay({ kind: 'document-meta' }, null)).toBe(true);
  });

  it('lets it act on its own tab', () => {
    expect(scopedSenderMayRelay({ kind: 'el', tabId: SCOPE }, SCOPE)).toBe(true);
  });

  // docs/specs/012-collaboration/follow-me-viewport.md "Who follows whom": a follow names a person, not a tab.
  it('lets a scoped visitor follow someone', () => {
    expect(scopedSenderMayRelay({ kind: 'follow', target: 'p-a' }, SCOPE)).toBe(true);
  });

  it('refuses any other tab', () => {
    expect(scopedSenderMayRelay({ kind: 'el', tabId: 't1' }, SCOPE)).toBe(false);
    expect(scopedSenderMayRelay({ kind: 'tab-focus', tabId: 't1' }, SCOPE)).toBe(false);
    expect(scopedSenderMayRelay({ kind: 'select', elementId: 'e1' }, SCOPE)).toBe(false);
  });

  it('refuses document-meta outright: the structure is not theirs', () => {
    expect(scopedSenderMayRelay({ kind: 'document-meta', name: 'x', tabs: [] }, SCOPE)).toBe(false);
  });

  // A tab's name is structure (docs/specs/013-workspace/tab-scoped-share-links.md).
  it('refuses a rename of its own tab, set or cleared', () => {
    const rename = { kind: 'tab-meta', tabId: SCOPE, patch: { name: 'Mine now' } };
    expect(scopedSenderMayRelay(rename, SCOPE)).toBe(false);
    expect(scopedSenderMayRelay({ ...rename, patch: {}, clear: ['name'] }, SCOPE)).toBe(false);
    expect(scopedSenderMayRelay({ ...rename, patch: { theme: 'dark' } }, SCOPE)).toBe(true);
    expect(scopedSenderMayRelay(rename, null)).toBe(true);
  });

  // liveworkspace/docs/specs/004-index/connected-tabs.md "A tab's own name".
  it("refuses a change of a connected tab's file name, set or cleared", () => {
    const patch = { kind: 'tab-meta', tabId: SCOPE, patch: { targetName: 'Plan' } };
    expect(scopedSenderMayRelay(patch, SCOPE)).toBe(false);
    expect(scopedSenderMayRelay({ ...patch, patch: {}, clear: ['targetName'] }, SCOPE)).toBe(false);
    expect(scopedSenderMayRelay(patch, null)).toBe(true);
  });

  it('fails closed on anything else', () => {
    expect(scopedSenderMayRelay({ kind: 'something-new' }, SCOPE)).toBe(false);
    expect(scopedSenderMayRelay(undefined, SCOPE)).toBe(false);
  });
});

describe('opFromScopedSender (a scoped whole-tab op keeps no name)', () => {
  const op = { kind: 'tab', tabId: SCOPE, tab: { id: SCOPE, name: 'Renamed', elements: [] } };

  it("drops the name from a scoped session's whole tab", () => {
    expect(opFromScopedSender(op, SCOPE)).toEqual({
      kind: 'tab',
      tabId: SCOPE,
      tab: { id: SCOPE, elements: [] },
    });
  });

  it("drops a connected tab's file name too, with or without a name beside it", () => {
    const bare = { kind: 'tab', tabId: SCOPE, tab: { id: SCOPE, elements: [] } };
    const named = { ...op, tab: { ...op.tab, targetName: 'Launch plan' } };
    expect(opFromScopedSender(named, SCOPE)).toEqual(bare);
    const only = { ...bare, tab: { ...bare.tab, targetName: 'Launch plan' } };
    expect(opFromScopedSender(only, SCOPE)).toEqual(bare);
    expect(opFromScopedSender(only, SCOPE, () => ({ parent: 'top' }))).toEqual({
      ...bare,
      tab: { ...bare.tab, parent: 'top' },
    });
    expect(opFromScopedSender(only, null)).toBe(only);
  });

  it('passes everything else through untouched', () => {
    expect(opFromScopedSender(op, null)).toBe(op);
    const el = { kind: 'el', tabId: SCOPE };
    expect(opFromScopedSender(el, SCOPE)).toBe(el);
    const nameless = { kind: 'tab', tabId: SCOPE, tab: { id: SCOPE, elements: [] } };
    expect(opFromScopedSender(nameless, SCOPE)).toBe(nameless);
  });
});

// The page tree is structure (docs/specs/030-knowledgebase/links-and-embeds.md "Share roles"): a receiving editor takes
// a tab's parent from what reaches it, and its next save stores it, so a scoped session's never moves its page.
describe('opFromScopedSender (a scoped op keeps its page where it is stored)', () => {
  it('relays a scoped whole tab under the stored parent, sent, changed or left out', () => {
    const under = () => ({ parent: 'top' });
    const moved = { kind: 'tab', tabId: SCOPE, tab: { id: SCOPE, parent: 'other', elements: [] } };
    expect(opFromScopedSender(moved, SCOPE, under)).toEqual({
      kind: 'tab',
      tabId: SCOPE,
      tab: { id: SCOPE, parent: 'top', elements: [] },
    });
    const lifted = { kind: 'tab', tabId: SCOPE, tab: { id: SCOPE, elements: [] } };
    expect(opFromScopedSender(lifted, SCOPE, under)).toEqual({
      kind: 'tab',
      tabId: SCOPE,
      tab: { id: SCOPE, parent: 'top', elements: [] },
    });
    // A stored top-level page stays at the top level.
    expect(opFromScopedSender(moved, SCOPE, () => ({}))).toEqual({
      kind: 'tab',
      tabId: SCOPE,
      tab: { id: SCOPE, elements: [] },
    });
  });

  it('relays a scoped tab-meta without its parent, set or cleared, and the rest of it', () => {
    const meta = { kind: 'tab-meta', tabId: SCOPE, patch: { parent: 'other', theme: 'dark' } };
    expect(opFromScopedSender(meta, SCOPE)).toEqual({
      kind: 'tab-meta',
      tabId: SCOPE,
      patch: { theme: 'dark' },
    });
    const cleared = { kind: 'tab-meta', tabId: SCOPE, patch: {}, clear: ['parent', 'icon'] };
    expect(opFromScopedSender(cleared, SCOPE)).toEqual({
      kind: 'tab-meta',
      tabId: SCOPE,
      patch: {},
      clear: ['icon'],
    });
    const plain = { kind: 'tab-meta', tabId: SCOPE, patch: { theme: 'dark' } };
    expect(opFromScopedSender(plain, SCOPE)).toBe(plain);
    expect(opFromScopedSender(meta, null)).toBe(meta);
  });
});
