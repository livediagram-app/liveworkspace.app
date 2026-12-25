// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { NAME_MAX_LENGTH, type Element, type Tab } from '@livehuddle/document';
import { useTabActions } from './useTabActions';

// Duplicate copies a tab, named as a copy, its elements alongside.
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));

function duplicate(src: Tab): Tab {
  const commitTabs = vi.fn();
  const deps = new Proxy<Record<string, unknown>>(
    {
      tabs: [src],
      activeId: src.id,
      commitTabs,
      isTabLoaded: () => true,
    },
    { get: (target, key: string) => (key in target ? target[key] : vi.fn()) },
  );
  const { result } = renderHook(() => useTabActions(deps as never));
  result.current.duplicateTab(src.id);
  const update = commitTabs.mock.calls[0]![0] as (ts: Tab[]) => Tab[];
  return update([src]).at(-1)!;
}

const square = { id: 's1', type: 'shape', shape: 'focus-button' } as unknown as Element;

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

  // livediagram/docs/specs/012-collaboration/assigned-actions.md "A copy doesn't carry the action": carried, the copy held a second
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

  // docs/specs/009-elements/social-pieces.md "Copies", whiteboard.md "Copies": a duplicated tab keeps them.
  it("keeps every machine's High Scores and every Whiteboard's drawing", () => {
    const arcadeScores = [{ id: 'r1', name: 'Sam', score: 40, ms: 9000, by: 'k', at: 1 }];
    const whiteboardMarks = [{ id: 'm1', by: 'k', tool: 'pen', ink: 'black', size: 2, p: [1, 1] }];
    const elements = [
      { ...square, id: 'a1', shape: 'arcade-machine', arcadeScores, action: { id: 'act1' } },
      { ...square, id: 'w1', shape: 'whiteboard', whiteboardMarks },
    ] as unknown as Element[];
    const copy = duplicate({ id: 't1', name: 'Games', elements });
    expect(copy.elements[0]).toMatchObject({ shape: 'arcade-machine', arcadeScores });
    expect(copy.elements[0]).not.toHaveProperty('action');
    expect(copy.elements[1]).toMatchObject({ shape: 'whiteboard', whiteboardMarks });
  });
});
