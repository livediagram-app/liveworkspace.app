// Connect Content for Diagrams, Cards, Slides and Infographics (docs/specs/050-connected-content/connected-content.md
// "Choose how it shows", "Cards"): the draft and the link it makes, what a read names and its key, the words, and the
// gallery tiles' stand-in content.
import { describe, expect, it } from 'vitest';
import type { SectionSource } from '@livesites/design/site';
import { autoSlots, type ListedSource } from '@liveworkspace/connected-content';
import { draftFrom, draftSource, linkShows } from './connect-draft';
import { sourceKey, sourceRef } from './connected-store';
import { sampleContent, sampleSource } from './connected-samples';
import { EMPTY, KIND_APP, publicSentence } from './connected-words';

const picked = (kind: SectionSource['kind'], app: string): ListedSource =>
  ({ kind, app, itemId: 'item_1', name: 'Platform', detail: '', updatedAt: 0 }) as ListedSource;

describe('a Diagrams draft', () => {
  it('needs a tab, and a one-tab Show keeps the first', () => {
    const d = {
      ...draftFrom(undefined, '/journal', 'zoom'),
      picked: picked('diagram', 'livediagram'),
    } as never;
    expect(draftSource('diagram', d)).toBeNull();
    const two = { ...(d as object), diagramTabs: ['t2', 't1'] } as never;
    expect(draftSource('diagram', two)).toMatchObject({ tabs: ['t2'], show: 'zoom' });
    const gallery = { ...(two as object), diagramShow: 'gallery' } as never;
    expect(draftSource('diagram', gallery)).toMatchObject({ tabs: ['t2', 't1'], show: 'gallery' });
  });

  it('starts from a link for Change Source, and reads its Show from the link', () => {
    const link: SectionSource = {
      kind: 'diagram',
      app: 'livediagram',
      itemId: 'd1',
      name: 'Platform',
      tabs: ['a', 'b'],
      show: 'tabs',
    };
    const d = draftFrom(link, '/journal');
    expect(d.diagramTabs).toEqual(['a', 'b']);
    expect(draftSource('diagram', d)).toEqual(link);
    expect(linkShows(link)).toEqual({ diagramShow: 'tabs' });
  });
});

describe('a Cards draft', () => {
  it('writes which cards, the sort, the count and each chosen slot', () => {
    const d = {
      ...draftFrom(undefined, '/journal', 'menu'),
      picked: picked('cards', 'liveplanner'),
      board: 'b1',
      column: 'mains',
      hideDone: true,
      sort: 'title' as const,
      cardsCount: 24,
      slots: { price: 'f-price', badge: '' },
    };
    expect(draftSource('cards', d)).toEqual({
      kind: 'cards',
      app: 'liveplanner',
      itemId: 'item_1',
      name: 'Platform',
      board: 'b1',
      column: 'mains',
      hideDone: true,
      sort: 'title',
      count: 24,
      slots: { price: 'f-price', badge: '' },
      show: 'menu',
    });
  });

  it('leaves the column out with every board, and round-trips a link', () => {
    const d = {
      ...draftFrom(undefined, '/j'),
      picked: picked('cards', 'liveplanner'),
      column: 'x',
    };
    expect(draftSource('cards', d)).not.toHaveProperty('column');
    const link = draftSource('cards', { ...d, board: 'b', slots: { title: 'f-name' } })!;
    expect(draftSource('cards', draftFrom(link, '/j'))).toEqual(link);
  });

  it("reads only which cards: the sort, count and slots don't change the read", () => {
    const base: SectionSource = {
      kind: 'cards',
      app: 'liveplanner',
      itemId: 'p1',
      name: 'Menu',
      board: 'b1',
      sort: 'board',
      count: 12,
      show: 'grid',
    };
    const other: SectionSource = {
      ...base,
      sort: 'title',
      count: 6,
      slots: { price: '' },
      show: 'menu',
    };
    expect(sourceKey(other)).toBe(sourceKey(base));
    expect(sourceRef(base)).toEqual({ kind: 'cards', itemId: 'p1', board: 'b1', name: 'Menu' });
    expect(sourceKey({ ...base, hideDone: true })).not.toBe(sourceKey(base));
  });
});

describe('Slides and Infographics', () => {
  it('reads a deck’s notes only for Featured, and Featured keeps its slide', () => {
    const deck: SectionSource = {
      kind: 'deck',
      app: 'livedocuments',
      itemId: 'deck1',
      name: 'Launch',
      show: 'grid',
    };
    expect(sourceRef(deck)).toEqual({ kind: 'deck', itemId: 'deck1', name: 'Launch' });
    const featured = { ...deck, show: 'featured' as const, slide: 's3' };
    expect(sourceRef(featured)).toMatchObject({ featured: true });
    expect(sourceKey(featured)).not.toBe(sourceKey(deck));
    expect(draftSource('deck', draftFrom(featured, '/j'))).toEqual(featured);
    // Another Show forgets the slide.
    const grid = { ...draftFrom(featured, '/j'), deckShow: 'grid' as const };
    expect(draftSource('deck', grid)).not.toHaveProperty('slide');
  });

  it('makes an infographic link with its Show', () => {
    const d = {
      ...draftFrom(undefined, '/j', 'lightbox'),
      picked: picked('infographic', 'livedocuments'),
    };
    expect(draftSource('infographic', d)).toMatchObject({ kind: 'infographic', show: 'lightbox' });
  });
});

describe('words and tiles', () => {
  it('names each kind’s app, its empty list and what publishing shows', () => {
    expect(KIND_APP.diagram).toBe('livediagram');
    expect(KIND_APP.cards).toBe('liveplanner');
    expect(EMPTY.deck.title).toBe('No Slide Decks Yet');
    expect(publicSentence({ kind: 'cards' })).toBe(
      'Publishing shows these cards to anyone who visits the site.',
    );
  });

  it('draws a menu from the sample plan with no mapping changed', () => {
    const cards = sampleContent('cards');
    if (typeof cards !== 'object' || !('kind' in cards) || cards.kind !== 'cards')
      throw new Error('no sample cards');
    expect(autoSlots(cards.fields)).toMatchObject({
      title: 'title',
      price: 'f-price',
      picture: 'f-photo',
      badge: 'labels',
      date: 'due',
      body: 'description',
      subtitle: 'f-stock',
    });
    expect(sampleSource('cards', 'menu')).toMatchObject({ show: 'menu', hideDone: true });
    expect(sampleSource('diagram', 'gallery')).toMatchObject({ tabs: ['tab-0', 'tab-1', 'tab-2'] });
    expect(sampleSource('diagram', 'framed')).toMatchObject({ tabs: ['tab-0'] });
  });
});
