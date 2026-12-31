// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { Element, Tab } from '@liveplanner/project';
import { createSelectionStore } from '@liveworkspace/workbench/lib/selection-store';
import { useEditorEditing, type EditorEditingSlice } from './useEditorEditing';
import { useEditorProject } from './useEditorProject';

const tab: Tab = { id: 't', name: 'Plan', elements: [] };

// A Participant's adds carry its key whichever path made them (docs/specs/013-workspace/share-roles.md "Undo"): a
// sticky dragged from the palette lands through commitTabs itself, past the commit guard. Unstamped, the room sent it
// back as someone else's, and Undo then kept it.
const ME = 'a'.repeat(32);
const nothing = () => {};
const note = (id: string) =>
  ({ id, type: 'sticky', x: 0, y: 0, width: 10, height: 10, label: '' }) as Element;

function open(participating: boolean) {
  const hook = renderHook(() => {
    const selection = {
      activeId: 't',
      isOutOfScope: false,
      selectionStore: createSelectionStore(),
      setEditingId: nothing,
      setMultiSelectedIds: nothing,
      setSelectedId: nothing,
    } as never;
    // As useEditorState hands them over: read when a commit runs, by when this render's slice is there.
    const late = {
      activeLayerStampRef: () => editing.activeLayerStampRef,
      adderStampRef: () => editing.adderStampRef,
    };
    const project = useEditorProject({ initialTabs: [tab] } as never, selection, late);
    const editing: EditorEditingSlice = useEditorEditing(
      selection,
      project,
      {
        isReadOnly: participating,
        showComments: nothing,
        participant: { participating, adderKey: ME, guardCommit: nothing },
        toast: { info: nothing },
      } as never,
      { tabsRef: { current: project.tabs } } as never,
      { activeTab: project.tabs[0]!, cardThreads: {} } as never,
      {
        arrivingCardRef: { current: null },
        collabDeepLink: { current: null },
        scrollIntoView: nothing,
      } as never,
      { openActionPopover: nothing } as never,
      { plan: () => ({}) } as never,
    );
    return project;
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
