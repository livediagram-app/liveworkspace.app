// The editor's dialog flags (@liveworkspace/workbench/hooks/editor/useEditorDialogs), bound to this editor's
// Canvas/Theme dialog tabs, its telemetry and its noun.
import { createEditorDialogs } from '@liveworkspace/workbench/hooks/editor/useEditorDialogs';
import type { CanvasThemeTab } from '@/components/dialogs/CanvasThemeDialog';
import { track } from '@/lib/telemetry';

const useSharedDialogs = createEditorDialogs<CanvasThemeTab>({ track });

export function useEditorDialogs() {
  const { renameDocumentNonce, requestRenameDocument, ...dialogs } = useSharedDialogs();
  return {
    ...dialogs,
    renameProjectNonce: renameDocumentNonce,
    requestRenameProject: requestRenameDocument,
  };
}
