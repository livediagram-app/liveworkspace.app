// AI on selected text's fixed refusals for a selection (docs/specs/007-editor/ai-text-actions.md "When it cannot"):
// apart from article-ai-text.ts so the label and note card controls, on the document's first load, never pull in
// ProseMirror (app/document/[id]/document-lazy-load.test.ts).
import { TEXT_ACTION_MAX_CHARS } from '@livedocuments/api-schema';

export const ARTICLE_AI_WORDS = {
  nothing: 'Select some words first',
  notText: 'Select words in paragraphs, headings or lists',
  tooLong: `Select up to ${TEXT_ACTION_MAX_CHARS.toLocaleString('en')} characters`,
} as const;
