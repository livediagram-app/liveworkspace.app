'use client';

import { useStartingTool } from '@/hooks/editor/useStartingTool';
import { useAddCustomColour } from '@liveworkspace/workbench/hooks/editor/useAddCustomColour';
import { tabOpensAsOf } from '@livehuddle/document';
import { leftWalking, useOpenWalking } from '../useOpenWalking';
import { useWalkIntoMeeting } from '@/lib/meeting/useWalkIntoMeeting';
import { useOpenTabMeeting } from '@/lib/meeting/useOpenTabMeeting';
import type { EditorDocumentSlice } from './useEditorDocument';
import type { EditorHistorySlice } from './useEditorUndoState';
import type { EditorSelectionSlice } from './useEditorSelection';
import type { EditorToolsSlice } from './useEditorTools';
import type { EditorCollaborationSlice } from './useEditorCollaboration';
import type { EditorActiveTabSlice } from './useEditorActiveTab';

// Edit and Walk: the tool a tab starts with, a tab that opens walking, and the tab's custom colours. A slice of
// useEditorState (../useEditorState.ts): it takes the slices composed before it and returns its own, with
// `view`, its part of the editor's view-model.
export function useEditorModes({
  fromDocument,
  fromHistory,
  fromSelection,
  fromTools,
  fromCollaboration,
  fromActiveTab,
}: {
  fromDocument: EditorDocumentSlice;
  fromHistory: EditorHistorySlice;
  fromSelection: EditorSelectionSlice;
  fromTools: EditorToolsSlice;
  fromCollaboration: EditorCollaborationSlice;
  fromActiveTab: EditorActiveTabSlice;
}) {
  const { embedMode, loadedTabIds } = fromDocument;
  const { tickTabs } = fromHistory;
  const { setMultiSelectedIds, setSelectedId } = fromSelection;
  const { canvasTool, enterWalking, setCanvasTool } = fromTools;
  const { canEdit, participant } = fromCollaboration;
  const { activeTab } = fromActiveTab;
  // A colour picked with + joins the tab's custom colours, which every picker offers.
  const addCustomColour = useAddCustomColour({ activeId: activeTab.id, canEdit, tickTabs });
  // The tool the editor starts with: Select, or Hand on a phone (docs/specs/007-editor/editor-modes.md).
  useStartingTool(canvasTool, setCanvasTool, embedMode);
  // A tab that offers the walk opens walking (docs/specs/008-canvas/avatar-mode.md "Opening walking"). After the
  // mode's default tool, so the walk is what a Spaces board settles on.
  const openWalking = useOpenWalking({
    enabled: !embedMode,
    tabId: activeTab.id,
    elements: activeTab.elements,
    loaded: loadedTabIds.has(activeTab.id),
    // Held walking (a Participant) still judges a tab, so a Walk In button starts its character below it.
    walking: canvasTool === 'avatar' && !participant.can.alwaysWalks,
    openWalking: () => {
      setSelectedId(null);
      setMultiSelectedIds(new Set());
      enterWalking();
    },
  });
  // A tab that opens as a Meeting opens its Meeting once its content is here, in any mode (meetings.md "Opens As"), so
  // a call's Space opened through its link lands in the grid at once; the walk below follows it.
  useOpenTabMeeting({
    enabled: !embedMode,
    loaded: loadedTabIds.has(activeTab.id) && activeTab.elements.length > 0,
    tabId: activeTab.id,
    opensAs: tabOpensAsOf(activeTab),
    keptEditing: leftWalking,
  });
  // A Meeting is a view of the call, which only walking has (docs/specs/012-collaboration/meetings.md "Starting a
  // Meeting"): entering one from Edit (Start a Meeting, /new?as=meeting) puts you on the walk, on the Avatar Pad.
  useWalkIntoMeeting({
    enabled: !embedMode,
    loaded: loadedTabIds.has(activeTab.id),
    walking: canvasTool === 'avatar',
    enterWalking: () => {
      setSelectedId(null);
      setMultiSelectedIds(new Set());
      enterWalking();
    },
  });
  return {
    openWalking,
    view: {
      addCustomColour,
      walkIn: openWalking.walkIn,
    },
  };
}

export type EditorModesSlice = ReturnType<typeof useEditorModes>;
