import { describe, expect, it } from 'vitest';
import { ELEMENT_FIELD_NAMES } from '@liveknowledge/document';
import { PERSON_ID_FIELDS } from '@liveworkspace/document-views/document';
import { selectionReference } from './views';

// What this product binds into the shared views (@liveworkspace/document-views/document, whose tests hold the rest).
describe('the ids of people (docs/specs/024-agents/blueprints/document-views.md)', () => {
  it('leaves no top-level field holding an id unaccounted for', () => {
    const notPeople = new Set([
      'layerId',
      'iconId',
      'stickerId',
      'imageId',
      // A cut-out's original picture, an image id like imageId
      // (liveworkspace/docs/specs/011-workbench/remove-background.md).
      'originalImageId',
      // The tab a tab window shows (docs/specs/009-elements/tab-window.md).
      'windowTabId',
    ]);
    const roots = new Set(PERSON_ID_FIELDS.map((p) => p.split(/[.[{]/)[0]));
    const idLike = Object.values(ELEMENT_FIELD_NAMES)
      .flat()
      .filter((field) => /(Id|Ids|voters|By)$/.test(field));
    for (const field of idLike) expect(notPeople.has(field) || roots.has(field)).toBe(true);
  });
});

describe('the selection reference', () => {
  it('names this product and its command', () => {
    const { text } = selectionReference({
      documentId: 'doc-1',
      documentName: 'Plan',
      tab: { id: 'tab-1', name: 'One', elements: [] },
      tabIds: ['tab-1'],
      rev: 3,
      selectedIds: [],
    });
    expect(text.startsWith('[liveknowledge] "Plan"')).toBe(true);
  });
});
