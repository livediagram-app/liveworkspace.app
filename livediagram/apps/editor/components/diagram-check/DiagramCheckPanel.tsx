'use client';

// Diagram Check's view bound to the open editor (docs/specs/008-canvas/diagram-check.md): the tab on show, its one-
// step commits, the selection and the viewport, and Write with AI where it is offered.

import { useCallback, useEffect, useMemo } from 'react';
import { useAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import { useEditorAiScope } from '@liveworkspace/workbench/components/ai/ai-source-scope';
import { useToast } from '@liveworkspace/workbench/hooks/ui/useToast';
import { useEditorContext } from '@/app/document/[id]/EditorContext';
import { useIsOfflineDocument } from '@/hooks/persistence/useIsOfflineDocument';
import { writeAltText } from './alt-text-client';
import { CheckPeekBar, PEEK_ROOM_PX } from './CheckPeekBar';
import { applyFixLine, applyFixLines } from './diagram-check-engine';
import { setDiagramCheckPeek, useDiagramCheck, useDiagramCheckPeek } from './diagram-check-store';
import { DiagramCheckTool, type DiagramCheckActions } from './DiagramCheckTool';

export const LOCKED_NOTICE = 'This tab is locked.';

/** Where Tools sits on screen, so a row's elements are centred beside it rather than under it (desktop). */
function toolsPanelBand() {
  const panel = document.querySelector('[data-tools-popover]');
  const box = panel?.getBoundingClientRect();
  return box && box.width > 0
    ? { left: box.left, top: box.top, right: box.right, bottom: box.bottom }
    : undefined;
}

/** The foot of a phone's screen the peek bar and footer take. */
const peekBand = () => ({
  left: 0,
  right: window.innerWidth,
  top: window.innerHeight - PEEK_ROOM_PX,
  bottom: window.innerHeight,
});

export function DiagramCheckPanel({ sheet = false }: { sheet?: boolean }) {
  const ctx = useEditorContext();
  const peek = useDiagramCheckPeek();
  const checked = useDiagramCheck();
  const back = useCallback(() => setDiagramCheckPeek(null), []);
  // Closing Tools (or leaving for the list) ends a peek; so does a desktop window.
  useEffect(() => back, [back]);
  useEffect(() => {
    if (!sheet) back();
  }, [sheet, back]);
  const aiEnabled = useAiEnabled();
  const aiScope = useEditorAiScope();
  const isOffline = useIsOfflineDocument(ctx.documentId);
  const toast = useToast();
  const {
    activeTab,
    activeTabLocked,
    commitElements,
    setTabDescription,
    setSelectedId,
    setMultiSelectedIds,
    scrollIntoView,
    documentId,
    accountUserId,
    sessionShareCode,
    imageContext,
    undo,
  } = ctx;
  const ownerId = imageContext?.ownerId ?? null;
  const canWrite = aiEnabled && !!accountUserId && !isOffline && !!documentId && !!ownerId;
  const actions = useMemo<DiagramCheckActions>(
    () => ({
      tab: activeTab,
      blocked: activeTabLocked ? LOCKED_NOTICE : null,
      commitElements,
      setTabDescription,
      select: (ids) => {
        if (ids.length === 1) {
          setSelectedId(ids[0]!);
          setMultiSelectedIds(new Set());
        } else {
          setSelectedId(null);
          setMultiSelectedIds(new Set(ids));
        }
      },
      // On a phone Tools steps aside to a peek bar first, and the elements are centred above it; elsewhere beside
      // the panel.
      reveal: ({ x, y, w, h }, finding) => {
        if (sheet) setDiagramCheckPeek(finding.key);
        scrollIntoView(x, y, w, h, { center: true, avoid: sheet ? peekBand() : toolsPanelBand() });
      },
      applyFix: async (tab, line) => applyFixLine(tab, line),
      applyFixes: async (tab, lines) => applyFixLines(tab, lines),
      // The shared toast says what the fix did; its Undo is the editor's own undo of that one step.
      fixed: (message) => toast.success(message, { action: { label: 'Undo', onSelect: undo } }),
      writeWithAi:
        canWrite && documentId && ownerId
          ? (target) =>
              writeAltText(
                {
                  ownerId,
                  documentId,
                  tabId: activeTab.id,
                  shareCode: sessionShareCode ?? null,
                  teamId: aiScope.teamId,
                },
                target,
              )
          : null,
    }),
    [
      activeTab,
      activeTabLocked,
      commitElements,
      setTabDescription,
      setSelectedId,
      setMultiSelectedIds,
      scrollIntoView,
      toast,
      undo,
      sheet,
      canWrite,
      documentId,
      ownerId,
      sessionShareCode,
      aiScope.teamId,
    ],
  );
  const peeked =
    peek && checked
      ? ([...checked.check.problems, ...checked.check.suggestions].find((f) => f.key === peek) ??
        null)
      : null;
  return (
    <>
      <DiagramCheckTool actions={actions} />
      {sheet && peek ? <CheckPeekBar finding={peeked} onBack={back} /> : null}
    </>
  );
}
