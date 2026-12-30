// An assigned action here (@liveworkspace/document-model/element-action) can carry the day it is due.
import {
  createElementAction as createDocumentAction,
  elementActions as documentActions,
  type ElementAction as DocumentAction,
} from '@liveworkspace/document-model/element-action';

export type ElementAction = DocumentAction<{
  // When it is due, a calendar day ('2026-12-03'), with no time or zone: absent when none was set
  // (liveknowledge/docs/specs/030-knowledgebase/page-comments.md "Comments on the writing").
  due?: string;
}>;

// The shared maker and read (the ONE way anything reads actions), as this product's action.
export const createElementAction: (
  input: Parameters<typeof createDocumentAction>[0],
) => ElementAction = createDocumentAction;
export const elementActions: (el: object) => ElementAction[] = documentActions;
