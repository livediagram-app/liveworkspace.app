// docs/specs/020-import-export/pdf-import.md "The closing note".
import { describe, expect, it } from 'vitest';
import type { ImportImageOutcome } from '../import-images';
import { pdfImportReport, pdfImportSummary } from './report';

const stored: ImportImageOutcome = {
  ok: true,
  imageId: 'i',
  width: 1,
  height: 1,
  kind: 'uploaded',
};
const failed = (failure: 'gallery-full' | 'unsupported' | 'too-large'): ImportImageOutcome => ({
  ok: false,
  failure,
});

describe('pdfImportSummary', () => {
  it('counts the pages', () => {
    expect(pdfImportSummary(12)).toBe('12 pages imported as pictures.');
    expect(pdfImportSummary(1)).toBe('1 page imported as a picture.');
    expect(pdfImportSummary(1000)).toBe('1,000 pages imported as pictures.');
  });
});

describe('pdfImportReport', () => {
  it('says nothing when every page was stored', () => {
    expect(pdfImportReport([stored, stored])).toEqual([]);
  });

  it('words a size refusal for one page or many', () => {
    expect(pdfImportReport([failed('too-large')])[0]!.message).toContain('it is too large');
    expect(pdfImportReport([failed('too-large'), failed('too-large')])[0]!.message).toContain(
      'they are too large',
    );
    expect(pdfImportReport([failed('unsupported'), failed('unsupported')])[0]!.message).toContain(
      'they couldn',
    );
  });

  it('gives one line per reason, in the pipeline’s order', () => {
    expect(
      pdfImportReport([
        failed('gallery-full'),
        stored,
        failed('unsupported'),
        failed('gallery-full'),
      ]),
    ).toEqual([
      {
        title: 'Pages',
        message:
          "1 page couldn't be saved: it couldn't be drawn. It's an empty placeholder you can fill.",
      },
      {
        title: 'Pages',
        message:
          "2 pages couldn't be saved: your image gallery is full. They're empty placeholders you can fill.",
      },
    ]);
  });
});
