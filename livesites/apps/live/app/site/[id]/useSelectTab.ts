// Switch the editor to a tab, dropping the selection
// (@liveworkspace/workbench/hooks/editor/useSelectTab), on this editor's context.
import { createUseSelectTab } from '@liveworkspace/workbench/hooks/editor/useSelectTab';
import { useEditorContext } from './EditorContext';

// A site's text is edited in its own frame, so there is no open element edit to end.
const setEditingId = () => {};

export const useSelectTab = createUseSelectTab(() => ({ ...useEditorContext(), setEditingId }));
