// A selection as a Library item to save (liveworkspace/docs/specs/006-media/libraries.md): the workbench's
// libraryDraft bound to livediagram's elements, so the copy, its bounds and its suggested name are this editor's own.
import {
  contentBounds,
  duplicateElements,
  elementKindLabel,
  withoutDataLinks,
  type Element,
} from '@livediagram/document';
import { libraryDraft } from '@liveworkspace/workbench/lib/library/library-draft';
import type { LibrarySaveDraft } from '@liveworkspace/workbench/components/library/LibraryProvider';

export function libraryDraftOf(selection: readonly Element[]): LibrarySaveDraft | null {
  return libraryDraft<Element>(selection, {
    // A shape's data link stays behind (docs/specs/009-elements/data-links.md "Copies, exports and templates"): the
    // Library keeps its colours.
    duplicate: (elements, ids, dx, dy) =>
      withoutDataLinks(duplicateElements(elements, ids, dx, dy).newElements),
    bounds: (elements) => contentBounds(elements),
    kindLabel: elementKindLabel,
  });
}
