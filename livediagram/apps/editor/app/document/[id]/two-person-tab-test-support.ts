import { act, renderHook } from '@testing-library/react';
import { useLayoutEffect, useRef } from 'react';
import { vi } from 'vitest';
import {
  applyParticipantOp,
  diffToElementOps,
  type Element,
  type ElementOp,
  type RoomElementOp,
  type Tab,
} from '@livediagram/document';
import type { AccessLevel, RoomOp } from '@livediagram/api-schema';
import { createSelectionStore } from '@liveworkspace/workbench/lib/selection-store';
import { useNoteActions } from '@/hooks/canvas/useNoteActions';
import { useEditorEditing } from './editor-state/useEditorEditing';
import { useEditorLayers } from './editor-state/useEditorLayers';
import { useEditorUndoState } from './editor-state/useEditorUndoState';
import { applyRoomOpToTabs, remoteRoomOp } from './room-op-apply';
import { participantElementOps } from './tab-save-flow';
import { useElementCreation } from './useElementCreation';
import { useFlowchartGrowth } from './useFlowchartGrowth';
import { useMindGrowth } from './useMindGrowth';
import { useParticipantSession } from './useParticipantSession';

// One person's editor on a shared tab, and the room between them and someone else, for the undo tests
// (docs/specs/013-workspace/share-roles.md "Undo"). The editor half is the real slices: the history and its commit
// choke point, the commit guard, the layers slice's undo and placement helpers, and the growth hooks. The room half
// applies the real participant content rule to a stored tab and answers as apps/api/src/room-participant.ts does:
// an add the rule had to stamp comes back to its sender too, a refused op is answered with its correction.

export const MY_KEY = 'a'.repeat(32);
const TAB_ID = 't';

export const tabOf = (elements: Element[], rest: Partial<Tab> = {}): Tab => ({
  id: TAB_ID,
  name: 'Shared',
  elements,
  ...rest,
});

const nothing = () => {};

export function openSharedTab(level: AccessLevel, start: Tab) {
  const notify = vi.fn<(message: string) => void>();
  const selectionStore = createSelectionStore();
  const hook = renderHook(() => {
    const participant = useParticipantSession(level, notify);
    const isReadOnly = level !== 'edit';
    const history = useEditorUndoState({
      fromDocument: { initialTabs: [start] } as never,
    });
    const activeTab = history.tabs.find((t) => t.id === TAB_ID)!;
    const tabsRef = useRef(history.tabs);
    useLayoutEffect(() => {
      tabsRef.current = history.tabs;
    }, [history.tabs]);
    const selection = {
      activeId: TAB_ID,
      formatSourceId: null,
      readSelection: () => selectionStore.get(),
      selectionStore,
      setEditingId: nothing,
      setFormatSourceId: nothing,
      setMultiSelectedIds: nothing,
      setSelectedId: nothing,
    };
    const document = {
      documentId: 'doc',
      hydrated: true,
      loadedTabIds: new Set([TAB_ID]),
      tabLoadErrors: new Set<string>(),
      warmTabId: null,
      toast: { info: notify },
    };
    const collaboration = { isReadOnly, participant };
    const viewport = {
      scrollIntoView: nothing,
      getViewportCenter: () => ({ x: 0, y: 0 }),
      importUndoView: { beforeStep: nothing },
    };
    const comments = { activeTab, openActionPopover: nothing, openComments: nothing };
    const editing = useEditorEditing({
      fromDocument: document as never,
      fromHistory: history,
      fromSelection: selection as never,
      fromCollaboration: collaboration as never,
      fromPersistence: { tabsRef } as never,
      fromRoom: { facilitator: { sessionToolsBlocked: false } } as never,
      fromComments: comments as never,
      fromModes: { drawMode: false } as never,
      fromViewport: viewport as never,
      fromFollowing: { collabDeepLink: { current: null } } as never,
    });
    const layers = useEditorLayers({
      fromDocument: document as never,
      fromHistory: history,
      fromSelection: selection as never,
      fromTools: { formatSettings: { config: {} } } as never,
      fromCollaboration: collaboration as never,
      fromComments: comments as never,
      fromViewport: viewport as never,
      fromEditing: editing,
    });
    const growth = {
      editsBlocked: layers.createBlocked,
      participating: participant.participating,
      activeId: TAB_ID,
      activeTab,
      commitTabs: history.commitTabs,
      setSelectedId: nothing,
      setEditingId: nothing,
      scrollIntoView: nothing,
    };
    const creation = useElementCreation({
      editsBlocked: layers.createBlocked,
      imagesBlocked: false,
      activeId: TAB_ID,
      activeTab,
      readSelection: () => selectionStore.get(),
      commitTabs: history.commitTabs,
      setSelectedId: nothing,
      setEditingId: nothing,
      addBoxed: layers.addBoxed,
      addBoxedAt: layers.addBoxedAt,
      beginDraw: nothing,
      pendingDraw: null,
      cancelDraw: nothing,
      styleNewElement: (el) => el,
    });
    return {
      participant,
      history,
      editing,
      layers,
      creation,
      flowchart: useFlowchartGrowth(growth),
      mind: useMindGrowth(growth),
      notes: useNoteActions({
        activeTab,
        createBlocked: layers.createBlocked,
        layerInertIds: layers.layerInertIds,
        commit: editing.commit,
        addBoxedAt: layers.addBoxedAt,
      }),
      tab: activeTab,
    };
  });
  const editor = () => hook.result.current;
  if (level === 'participate') act(() => editor().participant.setAdderKey(MY_KEY));

  // What the room holds, and what the person's last save left as sent (the autosave's baseline).
  let stored = start;
  let sent = start;
  const refused: string[] = [];

  // An op from the room: on screen, for the undo snapshots, and in the save baseline, as receiveRoomOp takes it.
  const receive = (op: RoomElementOp) => {
    const wire = JSON.parse(JSON.stringify({ kind: 'el', tabId: TAB_ID, op })) as RoomOp;
    act(() => editor().history.applyRemoteOp(remoteRoomOp(wire, [sent])));
    sent = applyRoomOpToTabs([sent], wire)[0]!;
  };

  const sendAsParticipant = (op: ElementOp) => {
    const wire = JSON.parse(JSON.stringify(op)) as ElementOp;
    const outcome = applyParticipantOp(stored, wire, MY_KEY);
    if (outcome.result === 'refused') {
      refused.push(`${op.kind}: ${outcome.reason}`);
      if (outcome.correction) receive(outcome.correction);
      return;
    }
    stored = outcome.tab;
    const stamped =
      outcome.op.kind === 'add' &&
      wire.kind === 'add' &&
      JSON.stringify(outcome.op.element) !== JSON.stringify(wire.element);
    if (stamped) receive(outcome.op);
  };

  return {
    editor,
    notify,
    // Every op of this person's the room refused.
    refused,
    elements: () => editor().tab.elements,
    stored: () => stored.elements,
    // The person's save: what changed since the last one, sent to the room.
    save: () => {
      const tab = editor().tab;
      const before = sent;
      sent = tab;
      if (level === 'participate') participantElementOps(before, tab).forEach(sendAsParticipant);
      else stored = tab;
    },
    // Someone else (an Editor) changes the stored tab, and it reaches this person.
    peer: (change: (elements: Element[]) => Element[]) => {
      const before = stored.elements;
      const after = change(before);
      stored = { ...stored, elements: after };
      diffToElementOps(before, after).forEach(receive);
    },
    undo: () => act(() => editor().layers.undo()),
    redo: () => act(() => editor().layers.redo()),
    run: (gesture: () => void) => act(gesture),
  };
}
