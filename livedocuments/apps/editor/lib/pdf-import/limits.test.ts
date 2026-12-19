// docs/specs/020-import-export/pdf-import.md "Its words become its description" (D82).
import { describe, expect, it } from 'vitest';
import { PDF_NOTES_BUDGET, PDF_NOTES_PAGE_MAX, pdfNotesRoom } from './limits';

describe('pdfNotesRoom', () => {
  it('gives each page the page cap while the budget holds, and an equal share past it', () => {
    expect(pdfNotesRoom(1)).toBe(PDF_NOTES_PAGE_MAX);
    expect(pdfNotesRoom(32)).toBe(PDF_NOTES_PAGE_MAX);
    expect(pdfNotesRoom(40)).toBe(1600);
    expect(pdfNotesRoom(100)).toBe(640);
    expect(pdfNotesRoom(100) * 100).toBeLessThanOrEqual(PDF_NOTES_BUDGET);
    expect(pdfNotesRoom(0)).toBe(PDF_NOTES_PAGE_MAX);
  });
});
