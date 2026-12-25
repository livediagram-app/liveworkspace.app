// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NAME_MAX_LENGTH, type Element, type Tab } from '@livedocuments/document';
import { useTabActions } from './useTabActions';

// Duplicate copies a tab, named as a copy, its elements alongside.
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

function duplicate(src: Tab, onPagesCopied = vi.fn()): Tab {
  const commitTabs = vi.fn();
  const deps = new Proxy<Record<string, unknown>>(
    {
      tabs: [src],
      activeId: src.id,
      commitTabs,
      isTabLoaded: () => true,
      onPagesCopied,
    },
    { get: (target, key: string) => (key in target ? target[key] : vi.fn()) },
  );
  const { result } = renderHook(() => useTabActions(deps as never));
  result.current.duplicateTab(src.id);
  const update = commitTabs.mock.calls[0]![0] as (ts: Tab[]) => Tab[];
  return update([src]).at(-1)!;
}

const square = { id: 's1', type: 'shape', shape: 'square' } as unknown as Element;

describe('duplicating a tab', () => {
  it('names the copy as a copy and carries its elements', () => {
    const copy = duplicate({ id: 't1', name: 'Plans', elements: [square] });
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
    const copy = duplicate({ id: 't1', name: 'Plans', elements: [square, badge] });
    const [host, chip] = copy.elements as { id: string; attachedTo?: string }[];
    expect(host!.id).not.toBe('s1');
    expect(chip!.attachedTo).toBe(host!.id);
  });

  // docs/specs/007-editor/pages-mode.md "A copy keeps its slide's notes".
  it("hands the deck each page and its copy, so the copy's slides keep their notes", () => {
    const copied = vi.fn();
    const copy = duplicate(
      {
        id: 't1',
        name: 'Talk',
        elements: [],
        pages: [{ id: 'p1', orientation: 'landscape', kind: 'slide' }],
      } as never,
      copied,
    );
    expect(copied).toHaveBeenCalledWith([
      { from: { tabId: 't1', pageId: 'p1' }, to: { tabId: copy.id, pageId: 'p1' } },
    ]);
    expect(copy.pages).toMatchObject([{ id: 'p1' }]);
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
});
