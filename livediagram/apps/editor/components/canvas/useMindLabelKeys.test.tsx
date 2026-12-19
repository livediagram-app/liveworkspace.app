// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import type { KeyboardEvent, ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { createShape } from '@livediagram/document';
import { MindGrowProvider } from '@/components/canvas/MindGrowContext';
import { markPlacedEdit, takeEscapedPlacedEdit } from '@/lib/placed-edit';
import { useMindLabelKeys } from './useMindLabelKeys';

// Escape in a mind node's label editor commits (docs/specs/009-elements/mind-node.md "Escape keeps what you typed"),
// and commits AS Escape, so Escape out of the editor a placement opened leaves the selection too (lib/placed-edit):
// a structure's starter opens its root on a placeholder (Work Tracker 1978).

const escape = () => ({ key: 'Escape', preventDefault: vi.fn() }) as unknown as KeyboardEvent;

function setup(label: string, abandon = () => false) {
  const node = { ...createShape('mind-node', 0, 0), label };
  const editor = document.createElement('div');
  editor.textContent = label;
  // What the commit saw: whether it ran as Escape leaving the editor the placement opened.
  const seen: boolean[] = [];
  const commitNow = vi.fn(() => seen.push(takeEscapedPlacedEdit(node.id)));
  const handleCancel = vi.fn();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MindGrowProvider value={{ grow: vi.fn(), abandon }}>{children}</MindGrowProvider>
  );
  const { result } = renderHook(
    () =>
      useMindLabelKeys({
        element: node,
        initialLabel: label,
        editorRef: { current: editor },
        syncFromDom: vi.fn(),
        commitNow,
        handleCancel,
      }),
    { wrapper },
  );
  return { node, keys: result.current, commitNow, handleCancel, seen };
}

describe('useMindLabelKeys Escape', () => {
  it('commits a placed root as Escape, so the placement leaves its selection', () => {
    const s = setup('Main idea');
    markPlacedEdit(s.node.id);
    expect(s.keys.onMindKeyDown(escape())).toBe(true);
    expect(s.commitNow).toHaveBeenCalledTimes(1);
    expect(s.seen).toEqual([true]);
  });

  it('still removes an empty node grown one Tab too many instead of committing it', () => {
    const s = setup('', () => true);
    s.keys.onMindKeyDown(escape());
    expect(s.handleCancel).toHaveBeenCalledTimes(1);
    expect(s.commitNow).not.toHaveBeenCalled();
  });
});
