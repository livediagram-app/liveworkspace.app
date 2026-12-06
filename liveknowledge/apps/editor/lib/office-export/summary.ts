// The Word panel's words (docs/specs/020-import-export/office-export.md "Where it is offered" and "The panel"): which
// card a tab offers, what its file holds and what stays editable. Pure, so the dialog's chunk carries it without the
// writers.

import { tabPageKind, type LaidOutPage } from '@liveknowledge/document';

export type OfficeFormat = 'docx';

/** The office format a Pages tab offers: Word for an article, none otherwise. */
export function officeFormatFor(pages: readonly LaidOutPage[] | undefined): OfficeFormat | null {
  if (!pages || pages.length === 0) return null;
  return tabPageKind(pages) === 'article' ? 'docx' : null;
}

export const OFFICE_CARDS: Readonly<Record<OfficeFormat, { title: string; description: string }>> =
  {
    docx: {
      title: 'Word',
      description:
        'The page as an editable Word document, its headings as Word styles. Opens in Google Docs.',
    },
  };

export const OFFICE_SUBTITLE: Readonly<Record<OfficeFormat, string>> = {
  docx: 'Download the article as a Word document.',
};

export const OFFICE_EDITABLE: Readonly<Record<OfficeFormat, readonly string[]>> = {
  docx: [
    'Headings, quotes and code as Word styles',
    'Bulleted, numbered and to-do lists',
    'Links, bold, italic and the rest of the text formatting',
    'Pictures, charts and drawings as images',
  ],
};

/** What the file holds, one line. */
export function officeSummary(pages: readonly LaidOutPage[]): string {
  const n = pages.length;
  return n === 1
    ? "The article's writing, its pictures and drawings as images."
    : `The article's ${n} pages of writing, its pictures and drawings as images.`;
}
