// docs/specs/020-import-export/pdf-import.md "Errors".
import { describe, expect, it } from 'vitest';
import { PdfImportError, pdfErrorMessage } from './errors';

describe('pdfErrorMessage', () => {
  it('names each failure plainly', () => {
    expect(pdfErrorMessage('too-large')).toBe(
      'This file is over 50 MB, more than an import takes.',
    );
    expect(pdfErrorMessage('not-a-pdf')).toBe("This isn't a PDF, or it is damaged.");
    expect(pdfErrorMessage('password')).toBe(
      'This PDF is password protected. Save a copy without a password, then import that.',
    );
    expect(pdfErrorMessage('too-many-pages', 1400)).toBe(
      'This PDF has 1,400 pages; a tab holds at most 100. Split it into smaller files.',
    );
    expect(pdfErrorMessage('too-many-pages')).toContain('has 0 pages');
    expect(pdfErrorMessage('too-large-for-tab')).toBe(
      'This is more than one tab holds. Split it into smaller files and import each into its own tab.',
    );
  });
});

describe('PdfImportError', () => {
  it('carries its failure and count', () => {
    const error = new PdfImportError('too-many-pages', 120);
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe('PdfImportError');
    expect([error.failure, error.count]).toEqual(['too-many-pages', 120]);
    expect(new PdfImportError('password').count).toBeUndefined();
  });
});
