import { describe, expect, it } from 'vitest';
import type { Tab } from '@livedocuments/document';
import type { RoomOp } from '@livedocuments/api-schema';
import { applyRoomOpToTabs } from './room-op-apply';
import { keepUnsavedTabChanges } from '@liveworkspace/document-editor/lib/meta-keep-local';

// Two editors change the tab list at once (docs/specs/012-collaboration/collab-race-hardening.md "Tab lists"):
// each list op leaves before the other arrives, and the room orders them. Each screen takes the other's op as
// room-op-receive.ts does (the saves have landed, so the baseline is the screen).
const t = (id: string): Tab => ({ id, name: id, elements: [] });
type Meta = Extract<RoomOp, { kind: 'document-meta' }>;
const listOp = (tabs: Tab[], added: string[], removed: string[]): Meta => ({
  kind: 'document-meta',
  name: 'Doc',
  tabs: tabs.map((x, i) => ({ id: x.id, name: x.name, orderIndex: i })),
  added,
  removed,
});
const receive = (screen: Tab[], op: Meta) =>
  keepUnsavedTabChanges(screen, applyRoomOpToTabs(screen, op), screen).map((x) => x.id);

describe('crossing tab list ops converge', () => {
  it('a tab added on one screen survives a peer moving tabs at the same time', () => {
    const a = [t('one'), t('two'), t('three')];
    const b = [t('two'), t('one')];
    const fromA = listOp(a, ['three'], []);
    const fromB = listOp(b, [], []);
    // Room order: A's op, then B's.
    const onB = receive(b, fromA);
    const onA = receive(a, fromB);
    // The same tabs on both screens. (Their order follows each screen's last list: crossing moves stay apart.)
    expect([...onA].sort()).toEqual(['one', 'three', 'two']);
    expect([...onB].sort()).toEqual(['one', 'three', 'two']);
  });

  it('a tab deleted on one screen does not come back from a peer renaming at the same time', () => {
    const a = [t('one')];
    const b = [{ ...t('one'), name: 'renamed' }, t('two')];
    const fromA = listOp(a, [], ['two']);
    const fromB = listOp(b, [], []);
    const onB = receive(b, fromA);
    const onA = receive(a, fromB);
    expect(onA).toEqual(['one']);
    expect(onA).toEqual(onB);
  });

  it('a list without the fields is taken as it is (an older peer, the room)', () => {
    const a = [t('one'), t('two'), t('three')];
    const op: RoomOp = {
      kind: 'document-meta',
      name: 'Doc',
      tabs: [t('two'), t('one')].map((x, i) => ({ id: x.id, name: x.name, orderIndex: i })),
    };
    expect(applyRoomOpToTabs(a, op).map((x) => x.id)).toEqual(['two', 'one']);
  });
});
