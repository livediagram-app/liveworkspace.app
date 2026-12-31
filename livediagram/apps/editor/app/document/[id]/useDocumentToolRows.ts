// The canvas tools' rows in the footer's Tools (liveworkspace/docs/specs/004-index/footer-tools-menu.md), each gated
// by its spec's share roles: Trace, Draw with AI, Find & Replace and Diagram Check. Moved out of EditorView so the
// view stays a layout and each tool's gate reads in one place.
import { useAiDrawTool } from '@/components/ai-draw/useAiDrawTool';
import { useDiagramCheckTool } from '@/components/diagram-check/useDiagramCheckTool';
import { useFindReplaceTool } from '@/components/find-replace/useFindReplaceTool';
import { useGithubTool } from '@/components/github/useGithubTool';
import { useTraceTool } from '@/components/trace/useTraceTool';
import { useEditorContext } from './EditorContext';

export function useDocumentToolRows(isOffline: boolean): void {
  const ctx = useEditorContext();
  const { appChrome, documentId, accountUserId, sessionCommunity, isReadOnly, activeTab } = ctx;
  // An Editor of the diagram, not read-only, outside the Community.
  const editor = sessionCommunity === null && ctx.can.level === 'edit' && !isReadOnly;
  // GitHub (docs/specs/027-repositories/github-diagrams.md "Connecting"): a signed-in person's own connections, on any of
  // the editor's pages but an embed, a workbench frame or a Community visit.
  useGithubTool({
    offered: appChrome && !ctx.workbench && sessionCommunity === null && !!accountUserId,
    ownerId: ctx.selfParticipant.id,
    documentId: documentId !== null && !isOffline ? documentId : null,
  });
  // Trace (docs/specs/008-canvas/trace.md "Share roles"): its Tools row for all who see the tab; never in an embed.
  useTraceTool({ offered: appChrome });
  // Draw with AI (docs/specs/024-agents/ai-drawing.md "Share roles"): an Editor's, or one not signed in; never in an embed.
  useAiDrawTool({
    offered:
      !!documentId &&
      appChrome &&
      sessionCommunity === null &&
      !ctx.sessionTabScope &&
      (!accountUserId || (ctx.can.level === 'edit' && !isReadOnly)),
    signedIn: !!accountUserId,
    sync: isOffline ? ctx.syncToCloud : null,
  });
  // Find & Replace (docs/specs/007-editor/find-and-replace.md "Share roles"): Tools row, Cmd/Ctrl+F and Alt+Shift+F for
  // all in the app's chrome; Replace an Editor's, find-only for the rest.
  useFindReplaceTool({
    offered: appChrome,
    canReplace: editor,
    shortcuts: ctx.shortcutsEnabled,
    presenting: ctx.slideDeck.presentingAt !== null,
  });
  // Diagram Check (docs/specs/008-canvas/diagram-check.md "Share roles"): an Editor of the whole canvas, Diagram mode.
  useDiagramCheckTool({
    offered:
      !!documentId &&
      appChrome &&
      !ctx.sessionTabScope &&
      editor &&
      ctx.editorMode.mode === 'diagram',
    tab: activeTab,
  });
}
