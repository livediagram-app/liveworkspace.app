// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NAME_MAX_LENGTH, type Element, type Tab } from '@livedesign/design';
import { useTabActions } from './useTabActions';

// Duplicate copies a tab, named as a copy (docs/specs/006-design/name-length.md), its elements re-minted alongside.
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
const adopt = vi.hoisted(() => vi.fn());
vi.mock('@/lib/photo-editor/upload-queue', () => ({ photoUploads: { adopt } }));

const square = { id: 's1', type: 'shape', shape: 'square', x: 0, y: 0, width: 80, height: 80 };

function duplicate(src: Tab): Tab {
  const commitTabs = vi.fn();
  const deps = new Proxy<Record<string, unknown>>(
    {
      tabs: [src],
      activeId: src.id,
      canEditStructure: true,
      isTabLoaded: () => true,
      commitTabs,
    },
    // Every other dependency the hook takes is a no-op here.
    { get: (target, key: string) => (key in target ? target[key] : vi.fn()) },
  );
  const { result } = renderHook(() => useTabActions(deps as never));
  result.current.duplicateTab(src.id);
  const update = commitTabs.mock.calls[0]![0] as (ts: Tab[]) => Tab[];
  return update([src]).at(-1)!;
}

describe('duplicating a tab', () => {
  it('names the copy after its source', () => {
    const copy = duplicate({ id: 't1', name: 'Plans', elements: [square] } as unknown as Tab);
    expect(copy.name).toBe('Plans copy');
    expect(copy.elements).toHaveLength(1);
  });

  it("keeps a full-length name's copy under the name cap", () => {
    const name = 'Quarterly platform migration plan for the payments team 2027';
    expect([...name]).toHaveLength(NAME_MAX_LENGTH);
    const copy = duplicate({ id: 't1', name, elements: [] });
    expect([...copy.name].length).toBeLessThanOrEqual(NAME_MAX_LENGTH);
    expect(copy.name.endsWith('… copy')).toBe(true);
  });

  it("keeps an attached badge on its host's copy", () => {
    const badge = {
      id: 'b1',
      type: 'shape',
      shape: 'badge',
      attachedTo: 's1',
      attachAt: 'top-right',
    } as unknown as Element;
    const copy = duplicate({
      id: 't1',
      name: 'Plans',
      elements: [square, badge],
    } as unknown as Tab);
    const [host, chip] = copy.elements as { id: string; attachedTo?: string }[];
    expect(host!.id).not.toBe('s1');
    expect(chip!.attachedTo).toBe(host!.id);
  });

  // photo-store.md "Copies, duplicates and links": without refs in the copy's tab its pixels read as missing, and
  // were lost for good once the source tab was deleted.
  it("adopts its photo's blobs from the source tab before the copy's first save", () => {
    adopt.mockClear();
    const preview = 'pppppppppppppppppppppp';
    const copy = duplicate({
      id: 't1',
      name: 'Shoot',
      elements: [],
      photos: { 'page-1': { width: 100, height: 80, layers: [], preview } },
    });
    expect(adopt).toHaveBeenCalledWith(copy.id, 't1', [preview]);
  });

  // docs/specs/012-collaboration/assigned-actions.md "A copy doesn't carry the action": carried, the copy held a second
  // action under the original's id, listed twice in the Inbox under one key.
  it("leaves the original's comment thread and assigned action behind", () => {
    const noted = {
      ...square,
      commentThread: { comments: [{ text: 'Why?', createdAt: 1 }] },
      action: { id: 'act1', name: 'Check it' },
    } as unknown as Element;
    const copy = duplicate({ id: 't1', name: 'Plans', elements: [noted] });
    expect(copy.elements[0]).not.toHaveProperty('action');
    expect(copy.elements[0]).not.toHaveProperty('commentThread');
    expect(noted).toHaveProperty('action');
  });

  // docs/specs/009-elements/components.md "Editing the main": the open session stays on the source tab.
  it('shows the instance of a component being edited, without its members laid over it', () => {
    const instance = {
      ...square,
      id: 'i1',
      shape: 'instance',
      componentId: 'c1',
      componentEditBy: 'me',
    };
    const member = { ...square, id: 'm1', componentMember: { instanceId: 'i1', elementId: 'x' } };
    const copy = duplicate({
      id: 't1',
      name: 'Plans',
      elements: [square, instance, member],
    } as unknown as Tab);
    expect(copy.elements).toHaveLength(2);
    expect(copy.elements[1]).toMatchObject({ shape: 'instance', componentId: 'c1' });
    expect(copy.elements[1]).not.toHaveProperty('componentEditBy');
  });
});
