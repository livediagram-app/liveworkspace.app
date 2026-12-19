// The closing note and the report lines of a PDF import (docs/specs/020-import-export/pdf-import.md "The closing
// note"): how many pages came in, and one line per reason a page's picture could not be stored.

import { IMPORT_IMAGE_FAILURES } from '@liveworkspace/workbench/lib/import-images/types';
import type { ImportImageOutcome } from '../import-images';
import { imageWhy, type ReportLine } from '../office-import/report';

const n = (v: number) => v.toLocaleString('en-GB');

/** "12 pages imported as pictures." */
export function pdfImportSummary(pages: number): string {
  return pages === 1 ? '1 page imported as a picture.' : `${n(pages)} pages imported as pictures.`;
}

/** One line per failure, in the pipeline's order. */
export function pdfImportReport(outcomes: readonly ImportImageOutcome[]): ReportLine[] {
  const failed = new Map<string, number>();
  for (const o of outcomes) if (!o.ok) failed.set(o.failure, (failed.get(o.failure) ?? 0) + 1);
  const lines: ReportLine[] = [];
  for (const failure of IMPORT_IMAGE_FAILURES) {
    const count = failed.get(failure);
    if (!count) continue;
    const one = count === 1;
    const why =
      failure === 'unsupported'
        ? `${one ? 'it' : 'they'} couldn't be drawn`
        : failure === 'too-large'
          ? `${one ? 'it is' : 'they are'} too large`
          : imageWhy(failure);
    lines.push({
      title: 'Pages',
      message: `${one ? "1 page couldn't be saved" : `${n(count)} pages couldn't be saved`}: ${why}. ${one ? "It's an empty placeholder" : "They're empty placeholders"} you can fill.`,
    });
  }
  return lines;
}
