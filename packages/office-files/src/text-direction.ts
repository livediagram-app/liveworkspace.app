// The direction a paragraph reads in, for the Word and PowerPoint writers
// (livedocuments/docs/specs/020-import-export/office-export.md "Direction"): the page takes it from the first letter
// (`dir="auto"`), a file has to say it. Pure.

import { hasRtl } from '@liveworkspace/model-core/svg-bidi';

const FIRST_LETTER = /\p{L}/u;

/** Whether text reads right to left: its first letter is a right-to-left one (Arabic, Hebrew). */
export function readsRightToLeft(text: string): boolean {
  const first = FIRST_LETTER.exec(text)?.[0];
  return first !== undefined && hasRtl(first);
}

/** Whether a run of a right-to-left paragraph is written right to left: every run but one of left-to-right words
 *  alone, so its punctuation and spaces follow the paragraph. */
export function runReadsRightToLeft(text: string): boolean {
  return hasRtl(text) || !FIRST_LETTER.test(text);
}
