// The editor's dialog flags (@liveworkspace/workbench/hooks/editor/useEditorDialogs), bound to this editor's
// telemetry and its noun, without the flags of dialogs a site has no use for (Canvas and Theme, Import, a tab's name).
import { createEditorDialogs } from '@liveworkspace/workbench/hooks/editor/useEditorDialogs';
import { track } from '@/lib/telemetry';

const useSharedDialogs = createEditorDialogs<never>({ track });

export function useEditorDialogs() {
  const {
    renameItemNonce,
    requestRenameItem,
    canvasThemeTab: _canvasThemeTab,
    setCanvasThemeTab: _setCanvasThemeTab,
    exportScope: _exportScope,
    setExportScope: _setExportScope,
    importOpen: _importOpen,
    setImportOpen: _setImportOpen,
    renameTabNonce: _renameTabNonce,
    requestRenameTab: _requestRenameTab,
    ...dialogs
  } = useSharedDialogs();
  return {
    ...dialogs,
    renameSiteNonce: renameItemNonce,
    requestRenameSite: requestRenameItem,
  };
}
