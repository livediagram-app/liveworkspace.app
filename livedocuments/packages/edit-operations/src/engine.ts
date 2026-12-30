// What this product binds into the shared edit engine (@liveworkspace/edit-operations/document): its fields and
// validators, its containers, pages and flashcards, and its templates.
import type { EditRejection, ResultLine } from '@livedocuments/api-schema';
import {
  CONTAINER_CAPABLE_KINDS,
  ELEMENT_FIELD_NAMES,
  elementValidationIssue,
  guardFlashcards,
  isContainer,
  isTextBackdrop,
  isValidTab,
  pagesOf,
  TEXT_BACKDROPS,
  textRoomOf,
  withHeldContents,
  type Tab,
} from '@livedocuments/document';
import {
  buildTemplateTab,
  closestTemplatesHint,
  resolveTemplate,
  templateOntoTab,
  validTemplateKinds,
} from '@livedocuments/templates';
import { createEditOperations } from '@liveworkspace/edit-operations/document';

// An element added or moved onto a flashcard (docs/specs/007-editor/flashcards.md "Text only").
function textOnly(): EditRejection {
  return {
    code: 'text_only',
    details: ['a flashcard holds text only: an element cannot be added or moved onto a card'],
    hint: 'write on the card with write_article, or place it off the cards',
  };
}

export const {
  applyEditOperations,
  applyReplace,
  elementFormatText,
  elementKindsText,
  formatResultFooter,
  parseEditOperations,
  validateEditOperation,
  validateEditOperations,
} = createEditOperations<Tab, EditRejection, ResultLine>({
  app: 'livedocuments',
  fieldNames: ELEMENT_FIELD_NAMES,
  // Every closed shape takes Acts As > Container (docs/specs/008-canvas/canvas-and-palette.md).
  shapeKindFields: (kind) => (CONTAINER_CAPABLE_KINDS.has(kind) ? ['container'] : []),
  // A text's Backdrop (docs/specs/011-theme/page-designs.md "Backdrop per text box"): on or off; null is Auto.
  ownFieldTakes: (key, value) =>
    key === 'backdrop' && value !== null && !isTextBackdrop(value)
      ? `backdrop takes ${TEXT_BACKDROPS.join(', ')}, or null to follow the contrast guard.`
      : null,
  // A container takes what it holds, as the editors' Delete does (docs/specs/024-agents/edit-operations.md): its
  // contents by the one membership rule, nested containers with theirs.
  heldWith: (el, elements) => {
    if (!isContainer(el)) return [];
    const taken = withHeldContents(elements, new Set([el.id]));
    return elements
      .filter((member) => member.id !== el.id && taken.has(member.id))
      .map((member) => member.id);
  },
  textRoomOf,
  // Flashcards hold text only (docs/specs/007-editor/flashcards.md "Text only").
  refusalOf: (before, next) =>
    guardFlashcards(before.elements, next.elements, pagesOf(next)).blocked ? textOnly() : null,
  elementValidationIssue,
  isValidTab,
  buildTemplateTab,
  closestTemplatesHint,
  resolveTemplate,
  templateOntoTab,
  validTemplateKinds,
});
