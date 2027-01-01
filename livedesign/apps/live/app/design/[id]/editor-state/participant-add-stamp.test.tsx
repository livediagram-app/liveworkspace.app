// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Element } from '@livedesign/design';
import { createSelectionStore } from '@liveworkspace/workbench/lib/selection-store';
import { useEditorDesign } from './useEditorDesign';
import { useEditorLayers } from './useEditorLayers';

// A Participant's adds carry its key whichever path made them (docs/specs/013-workspace/share-roles.md "Undo"): a
// sticky dragged from the palette lands through commitTabs itself, past the commit guard. Unstamped, the room sent it
// back as someone else's, and Undo then kept it.
const ME = 'a'.repeat(32);
const nothing = () => {};
const note = (id: string) =>
  ({ id, type: 'sticky', x: 0, y: 0, width: 10, height: 10, label: '' }) as Element;

function open(participating: boolean) {
  const hook = renderHook(() => {
    const design = useEditorDesign();
    const activeTab = design.tabs[0]!;
    useEditorLayers({
      designSlice: design,
      selectionSlice: { activeId: activeTab.id, selectionStore: createSelectionStore() } as never,
      sessionSlice: {
        designId: 'd',
        isReadOnly: participating,
        participant: { participating, adderKey: ME },
        toast: { info: nothing },
      } as never,
      persistenceSlice: { tabsRef: { current: design.tabs } } as never,
      collaborationSlice: { activeTab } as never,
      pagesSlice: {
        canvasInertIds: new Set<string>(),
        editsBlocked: false,
        structureBlocked: participating,
        commit: nothing,
      } as never,
    });
    return design;
  });
  const tabId = hook.result.current.tabs[0]!.id;
  const add = (id: string) =>
    act(() =>
      hook.result.current.commitTabs((ts) =>
        ts.map((t) => (t.id === tabId ? { ...t, elements: [...t.elements, note(id)] } : t)),
      ),
    );
  return { hook, add, elements: () => hook.result.current.tabs[0]!.elements };
}

describe("a Participant's add", () => {
  it('is stamped as its own, so the room has nothing to send back and one undo takes it away', () => {
    const { hook, add, elements } = open(true);
    add('n');
    expect(elements()).toEqual([expect.objectContaining({ id: 'n', addedBy: ME })]);
    act(() => hook.result.current.undoHistory());
    expect(elements()).toEqual([]);
    act(() => hook.result.current.redoHistory());
    expect(elements()).toEqual([expect.objectContaining({ id: 'n', addedBy: ME })]);
  });

  it("leaves an Editor's add unstamped", () => {
    const { add, elements } = open(false);
    add('n');
    expect(elements()).toHaveLength(1);
    expect(elements()[0]).not.toHaveProperty('addedBy');
  });
});
