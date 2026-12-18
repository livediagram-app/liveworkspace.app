'use client';

// Diagram Check's view bound to the open editor (docs/specs/008-canvas/diagram-check.md): the tab on show, its one-
// step commits, the selection and the viewport, and Write with AI where it is offered.

import { useMemo } from 'react';
import { useAiEnabled } from '@liveworkspace/settings-ui/ai-enabled';
import { useEditorAiScope } from '@liveworkspace/workbench/components/ai/ai-source-scope';
import { useEditorContext } from '@/app/document/[id]/EditorContext';
import { useIsOfflineDocument } from '@/hooks/persistence/useIsOfflineDocument';
import { writeAltText } from './alt-text-client';
import { applyFixLine } from './diagram-check-engine';
import { DiagramCheckTool, type DiagramCheckActions } from './DiagramCheckTool';

export const LOCKED_NOTICE = 'This tab is locked.';

export function DiagramCheckPanel() {
  const ctx = useEditorContext();
  const aiEnabled = useAiEnabled();
  const aiScope = useEditorAiScope();
  const isOffline = useIsOfflineDocument(ctx.documentId);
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
      reveal: ({ x, y, w, h }) => scrollIntoView(x, y, w, h, { center: true }),
      applyFix: async (tab, line) => applyFixLine(tab, line),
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
      canWrite,
      documentId,
      ownerId,
      sessionShareCode,
      aiScope.teamId,
    ],
  );
  return <DiagramCheckTool actions={actions} />;
}
