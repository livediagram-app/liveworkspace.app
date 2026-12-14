import { describe, expect, it } from 'vitest';
import {
  documentToEnvelopeText,
  MAX_KNOWLEDGEBASE_PAGES,
  type EnvelopeTab,
} from '@liveknowledge/document';
import { readDocumentFile } from './document-file';

// A `.liveknowledge` file read as a new knowledgebase (a Drive Import as a copy, a project kit's template) holds at
// most the 500 pages a knowledgebase does (docs/specs/030-knowledgebase/knowledgebases-and-pages.md "Limits"), as a
// create does: before, it landed every page it held, and the knowledgebase could then add none.

const fileOf = (pages: number, connected = 0) => {
  const tabs: EnvelopeTab[] = Array.from({ length: pages }, (_, n) => ({
    id: `t${n}`,
    name: `Page ${n}`,
    elements: [],
  }));
  for (let n = 0; n < connected; n += 1)
    tabs.push({
      id: `c${n}`,
      name: `Connected ${n}`,
      elements: [],
      connection: { id: `cn_${String(n).padStart(16, 'a')}`, app: 'liveplanner', itemId: `p${n}` },
    } as EnvelopeTab);
  return documentToEnvelopeText({ id: 'd1', name: 'Big', presentation: null }, tabs, 1);
};

describe('readDocumentFile and the page limit', () => {
  it('takes exactly 500 pages, and their connected rows beside them', () => {
    const read = readDocumentFile(fileOf(MAX_KNOWLEDGEBASE_PAGES, 2));
    expect(read.ok).toBe(true);
  });

  it('refuses a file with 501 pages whole, as too large', () => {
    expect(readDocumentFile(fileOf(MAX_KNOWLEDGEBASE_PAGES + 1))).toEqual({
      ok: false,
      failure: 'too_large',
    });
  });
});
