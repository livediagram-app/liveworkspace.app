import { describe, expect, it } from 'vitest';
import { migrateIncomingTab, migrateStoredTab } from './stored-tab';
import type { Tab } from './index';
import { isKnowledgebasePage } from './knowledgebase-page';
import { pagesOf } from './page';

describe('migrateStoredTab', () => {
  it('returns the same tab when there is nothing to settle', () => {
    const tab: Tab = {
      id: 't',
      name: 'T',
      elements: [{ id: 'a', type: 'sticky', x: 0, y: 0, width: 1, height: 1 }],
    };
    expect(migrateStoredTab(tab)).toBe(tab);
  });

  // docs/specs/030-knowledgebase/describe-to-set-up.md "The start screen": an api-made tab with no page kind opens as
  // an empty article page, never on a start.
  it('reads an empty tab with no page of a kind as an empty knowledgebase page', () => {
    const empty: Tab = { id: 't', name: 'From an Agent', elements: [] };
    const settled = migrateStoredTab(empty);
    expect(isKnowledgebasePage(settled)).toBe(true);
    expect(pagesOf(settled)).toHaveLength(1);
    expect(settled.name).toBe('From an Agent');
    const incoming = migrateIncomingTab({ id: 't', name: 'X', elements: [], pages: [] }) as Tab;
    expect(isKnowledgebasePage(incoming)).toBe(true);
  });
});

// The rest of the migration is the shared one (@liveworkspace/document-model/stored-tab, whose tests hold it).
// docs/specs/007-editor/suggestions.md "Writing stored with a suggestion".
describe('legacy suggestions in stored articles', () => {
  it('never reach a reader, on a stored or an arriving tab', () => {
    const sg = { id: 's1', by: 'user_secret', n: 'Sam Suggester', at: 1, k: 'ins' };
    const runs = [{ text: 'Kept.' }, { text: 'UNACCEPTED', sg }];
    const articles = { f1: { blocks: [{ id: 'b1', type: 'paragraph', runs }] } };
    const tab = { id: 't', name: 'T', elements: [], articles };
    for (const settled of [migrateStoredTab(tab), migrateIncomingTab(tab)]) {
      const json = JSON.stringify(settled);
      expect(json).toContain('Kept.');
      for (const leaked of ['"sg"', 'UNACCEPTED', 'user_secret'])
        expect(json).not.toContain(leaked);
    }
  });
});
