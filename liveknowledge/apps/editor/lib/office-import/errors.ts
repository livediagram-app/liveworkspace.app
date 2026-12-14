// The copy of a Word import's named failures (@liveworkspace/office-files/errors)
// (docs/specs/020-import-export/office-import.md "Errors").

import { MAX_ARTICLE_BLOCKS } from '@liveknowledge/document';

import type { OfficeImportFailure } from '@liveworkspace/office-files/errors';

const n = (v: number) => v.toLocaleString('en-GB');

/** The message the file panel shows for a failure. */
export function officeErrorMessage(
  failure: OfficeImportFailure,
  _format: 'word',
  count?: number,
): string {
  switch (failure) {
    case 'too-large':
      return 'This file is over 50 MB, more than an import takes.';
    case 'legacy':
      return 'This file is password protected or in the older .doc format. Save it as a .docx without a password first.';
    case 'not-a-package':
      return "This isn't a Word document (.docx), or it is damaged.";
    case 'wrong-format':
      // A PowerPoint deck: liveknowledge imports no slides (docs/specs/002-project-scope/not-in-liveknowledge.md).
      return 'This is a PowerPoint file. Import takes Word documents (.docx).';
    case 'unpacks-too-large':
      return 'This file unpacks to more than an import takes.';
    case 'too-many-slides':
      return 'This is a PowerPoint file. Import takes Word documents (.docx).';
    case 'too-many-blocks':
      return `This document makes ${n(count ?? 0)} blocks; an article holds at most ${n(MAX_ARTICLE_BLOCKS)}.`;
    case 'too-large-for-tab':
      return 'This is more than one page holds. Split it into smaller files and import each into its own page.';
  }
}
