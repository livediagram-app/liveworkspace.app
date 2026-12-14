import { describe, expect, it } from 'vitest';
import type { Tab } from '@livedocuments/document';
import { remintTabElements } from './useTabImport';

// A Duplicate re-mints every element id (useTabActions duplicateTab): the writing's margin notes name their markers
// by id (article-pages.md "Comments and actions"), so the marks must follow, or the copy's comments come loose from
// the words they are about and its text names markers on the source tab.
describe('remintTabElements and margin notes', () => {
  const tab = (): Tab =>
    ({
      id: 't',
      name: 'Brief',
      pages: [{ id: 'p1', orientation: 'portrait', flow: 'f1' }],
      articles: {
        f1: {
          blocks: [{ id: 'b1', type: 'paragraph', runs: [{ text: 'Ship it', note: 'm1' }] }],
        },
      },
      elements: [
        {
          id: 'm1',
          type: 'article-note',
          x: 0,
          y: 0,
          width: 32,
          height: 32,
          articleNote: 'comment',
          commentThread: { id: 'th', comments: [] },
        },
      ],
    }) as unknown as Tab;

  it('re-points each note mark at its marker’s new id', () => {
    const out = remintTabElements(tab());
    const marker = out.elements[0]!;
    expect(marker.id).not.toBe('m1');
    expect(JSON.stringify(out.articles)).toContain(`"note":"${marker.id}"`);
    expect(JSON.stringify(out.articles)).not.toContain('"note":"m1"');
  });

  it('leaves a tab without writing as it was', () => {
    const out = remintTabElements({ id: 't', name: 'n', elements: [] });
    expect(out).not.toHaveProperty('articles');
  });
});
