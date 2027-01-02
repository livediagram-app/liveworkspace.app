// An assigned action here (@liveworkspace/document-model/element-action) can carry the day it is due.
import {
  createElementAction as createDocumentAction,
  elementActions as documentActions,
  type ElementActionWith,
} from '@liveworkspace/document-model/element-action';

export type ElementAction = ElementActionWith<{
  // When it is due, a calendar day ('2026-12-03'), with no time or zone: absent when none was set
  // (liveknowledge/docs/specs/030-knowledgebase/page-comments.md "Comments on the writing").
  due?: string;
  // Assigned where only an unsaved draft had it: the api tells the assignee at the Save that puts it on the page, and
  // emails them when `email` says to (liveknowledge/docs/specs/030-knowledgebase/editing.md "Who hears of a comment or
  // an action, and when").
  // `told`: it was, which the api alone says.
  tell?: { email: boolean; told?: true };
}>;

// The shared maker and read (the ONE way anything reads actions), as this product's action.
export const createElementAction: (
  input: Parameters<typeof createDocumentAction>[0],
) => ElementAction = createDocumentAction;
export const elementActions: (el: object) => ElementAction[] = documentActions;
