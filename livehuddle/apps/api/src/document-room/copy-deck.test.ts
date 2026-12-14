import { describe, expect, it } from 'vitest';
import type { Tab } from '@livehuddle/document';
import { seedTabs } from '../db/tabs';
import { exportDocumentCopy } from './document-content';
import { sqliteD1, testCopyDocument } from '../test-sqlite-d1';

// A copy keeps the slide deck (livediagram/docs/specs/012-collaboration/presentation-mode.md "Persistence"): its slides follow
// the copy's fresh tab ids, speaker notes and all. A copy that left it behind opened with nothing to present.
type Deck = { decks: [{ slides: unknown[] }] };

describe('a copy and the slide deck', () => {
  const tab = (id: string): Tab => ({ id, name: id, elements: [] });
  const deck = JSON.stringify({
    decks: [
      {
        slides: [
          { id: 's1', tabId: 'a', elementIds: [], notes: 'Open with the numbers' },
          { id: 's2', tabId: 'b', elementIds: [], hidden: true },
        ],
      },
    ],
  });

  function source() {
    const db = sqliteD1();
    db.sql.exec(`INSERT INTO test_documents (id, owner_id, name, saved_at, created_at)
                 VALUES ('D', 'o', 'Doc', 1, 1)`);
    return db;
  }

  it('carries the deck, each slide on its tab in the copy', async () => {
    const db = source();
    await seedTabs(db.env, 'D', [tab('a'), tab('b')]);
    db.sql.prepare("UPDATE document SET presentation = ? WHERE id = 'D'").run(deck);
    const copy = (await testCopyDocument(db.env, 'D', 'D2', 'o', 'Copy'))!;
    const [a, b] = copy.tabs.map((t) => t.id);
    expect(a).not.toBe('a');
    const slides = (JSON.parse(copy.presentation!) as Deck).decks[0].slides;
    expect(slides).toEqual([
      { id: 's1', tabId: a, elementIds: [], notes: 'Open with the numbers' },
      { id: 's2', tabId: b, elementIds: [], hidden: true },
    ]);
  });

  it('carries none in a copy of one tab, or from an item without one', async () => {
    const db = source();
    await seedTabs(db.env, 'D', [tab('a'), tab('b')]);
    expect((await testCopyDocument(db.env, 'D', 'D2', 'o', 'Copy'))!.presentation).toBeNull();
    db.sql.prepare("UPDATE document SET presentation = ? WHERE id = 'D'").run(deck);
    expect((await testCopyDocument(db.env, 'D', 'D3', 'o', 'Copy', 'a'))!.presentation).toBeNull();
  });
  // A copy through a Community post's link carries what its viewer shows (docs/specs/025-community/community.md
  // "Viewing a post's document"): the slides without their presenter notes or the note cards that mirror them.
  it('carries no presenter notes through a Community link', async () => {
    const db = source();
    await seedTabs(db.env, 'D', [tab('a'), tab('b')]);
    const withCards = JSON.stringify({
      decks: [
        {
          slides: [
            {
              id: 's1',
              tabId: 'a',
              elementIds: [],
              notes: 'Open with the numbers',
              noteCards: [{ id: 'c1', text: 'Open with the numbers' }],
            },
          ],
        },
      ],
    });
    db.sql.prepare("UPDATE document SET presentation = ? WHERE id = 'D'").run(withCards);
    const copy = (await exportDocumentCopy(db.env, 'D', null, null, true))!;
    expect(copy.presentation).not.toContain('Open with the numbers');
    const slides = (JSON.parse(copy.presentation!) as Deck).decks[0].slides;
    expect(slides).toEqual([{ id: 's1', tabId: copy.tabs[0]!.id, elementIds: [] }]);
  });
});
