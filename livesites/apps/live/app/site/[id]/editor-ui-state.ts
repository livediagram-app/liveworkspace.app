import { useCallback, useState, type MutableRefObject, type SetStateAction } from 'react';
import { useToast } from '@/hooks/ui/useToast';
import { createSelectionStore } from '@liveworkspace/workbench/lib/selection-store';
import { OUT_OF_SCOPE_MESSAGE, isTabOutOfScope } from '@liveworkspace/workbench/lib/tab-scope';

// Ephemeral, in-the-moment UI: which tab is active, which element (a section's comment thread host) is selected, and
// the visitor's name prompt. A self-contained slice (no design-data or persistence
// coupling) lifted out of useEditorState so the view-model is composed
// from domain slices rather than one flat bag of useState calls: same
// pattern as usePanelLayout / useEditorDialogs / usePresenceState.
//
// `tabScopeRef` holds the tab a tab-scoped share session is confined to
// (docs/specs/013-workspace/tab-scoped-share-links.md), null for everyone else. Every tab switch goes
// through `setActiveId`, so refusing an out-of-scope tab here covers the tab
// bar, links, search, the keyboard and slides at once. A ref, not state, so
// the bootstrap can set the scope and the first active tab in one tick.
export function useEditorUiState(
  initialActiveId: string,
  tabScopeRef: MutableRefObject<string | null>,
) {
  const [activeId, setActiveIdRaw] = useState<string>(() => initialActiveId);
  const toast = useToast();
  const setActiveId = useCallback(
    (next: SetStateAction<string>) => {
      if (typeof next === 'string' && isTabOutOfScope(next, tabScopeRef.current)) {
        toast.info(OUT_OF_SCOPE_MESSAGE);
        return;
      }
      setActiveIdRaw(next);
    },
    [tabScopeRef, toast],
  );
  // The selection lives in a store (docs/specs/008-canvas/blueprints/selection-store.md). The editor
  // root holds it but never subscribes: handlers read it with readSelection() when they run, effects
  // subscribe in their effect, and only the views that show the selection render for a change.
  const [selectionStore] = useState(createSelectionStore);
  const readSelection = selectionStore.get;
  const { setSelectedId, setMultiSelectedIds } = selectionStore;
  // The visitor name prompt (IdentityPrompt, docs/specs/007-editor/new-site-route.md): a visitor joining someone
  // else's design confirms the name others will see. The editor shows no other picker over the canvas.
  const [identityPromptOpen, setIdentityPromptOpen] = useState(false);
  return {
    selectionStore,
    activeId,
    setActiveId,
    readSelection,
    setSelectedId,
    setMultiSelectedIds,
    identityPromptOpen,
    setIdentityPromptOpen,
  };
}
