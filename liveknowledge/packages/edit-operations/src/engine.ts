// What this product binds into the shared edit engine (@liveworkspace/edit-operations/document): its fields and
// validators, its page model, and its templates.
import type { EditRejection, ResultLine } from '@liveknowledge/api-schema';
import {
  ELEMENT_FIELD_NAMES,
  elementValidationIssue,
  isValidTab,
  newKnowledgebasePageContent,
  type Tab,
} from '@liveknowledge/document';
import {
  buildTemplateTab,
  closestTemplatesHint,
  resolveTemplate,
  templateOntoTab,
  validTemplateKinds,
} from '@liveknowledge/templates';
import { createEditOperations } from '@liveworkspace/edit-operations/document';
import { roomBoxesOf } from '@liveworkspace/element-model/text-fit';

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
  app: 'liveknowledge',
  fieldNames: ELEMENT_FIELD_NAMES,
  textRoomOf: (_tab, elements) => roomBoxesOf(elements),
  // A new tab is a knowledgebase page (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "The continuous
  // page"): the elements sit on its one page of writing, never on a free canvas of an unchosen kind.
  newTabContent: () => ({ templateChosen: true, ...newKnowledgebasePageContent() }),
  elementValidationIssue,
  isValidTab,
  buildTemplateTab,
  closestTemplatesHint,
  resolveTemplate,
  templateOntoTab,
  validTemplateKinds,
});
