// PDF import's named failures and their words (docs/specs/020-import-export/pdf-import.md "Errors").

import { PDF_MAX_PAGES } from './limits';

export type PdfImportFailure =
  'too-large' | 'not-a-pdf' | 'password' | 'too-many-pages' | 'too-large-for-tab';

/** A named failure thrown inside the import (by the PDF.js wiring) and turned into a result by importPdfFile. */
export class PdfImportError extends Error {
  readonly failure: PdfImportFailure;
  readonly count?: number;
  constructor(failure: PdfImportFailure, count?: number) {
    super(failure);
    this.name = 'PdfImportError';
    this.failure = failure;
    if (count !== undefined) this.count = count;
  }
}

const n = (v: number) => v.toLocaleString('en-GB');

/** The message the file panel shows for a failure. */
export function pdfErrorMessage(failure: PdfImportFailure, count?: number): string {
  switch (failure) {
    case 'too-large':
      return 'This file is over 50 MB, more than an import takes.';
    case 'not-a-pdf':
      return "This isn't a PDF, or it is damaged.";
    case 'password':
      return 'This PDF is password protected. Save a copy without a password, then import that.';
    case 'too-many-pages':
      return `This PDF has ${n(count ?? 0)} pages; a tab holds at most ${n(PDF_MAX_PAGES)}. Split it into smaller files.`;
    case 'too-large-for-tab':
      return 'This is more than one tab holds. Split it into smaller files and import each into its own tab.';
  }
}
