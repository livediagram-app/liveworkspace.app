// Connect Content for Diagrams, Cards, Slides and Infographics (docs/specs/050-connected-content/connected-content.md
// "Choose how it shows", "Cards"): the draft and the link it makes, what a read names and its key, the words, and the
// gallery tiles' stand-in content.
import { describe, expect, it } from 'vitest';
import type { SectionSource } from '@livesites/design/site';
import { autoSlots, type ListedSource } from '@liveworkspace/connected-content';
import { cardsPatch, cardsShows, draftFrom, draftSource, linkShows } from './connect-draft';
import { sourceKey, sourceRef } from './connected-store';
import { sampleContent, sampleSource } from './connected-samples';
import { cutWords, disconnectToast, EMPTY, KIND_APP, publicSentence } from './connected-words';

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

  it('reads again for every choice, as the read holds only what is drawn', () => {
    const base = link();
    expect(sourceRef(base)).toEqual({
      kind: 'cards',
      itemId: 'p1',
      board: 'b1',
      name: 'Menu',
      sort: 'board',
      count: 12,
      show: 'grid',
    });
    for (const over of [
      { sort: 'title' as const },
      { count: 6 },
      { slots: { price: '' } },
      { show: 'menu' as const },
      { hideDone: true as const },
      { sheet: 's1' },
    ])
      expect(sourceKey(link(over))).not.toBe(sourceKey(base));
    // Its name is no part of it.
    expect(sourceKey(link({ name: 'Other' }))).toBe(sourceKey(base));
  });

  it('writes a sheet with its own settings, and none of a board', () => {
    const sheet = link({
      board: undefined,
      sheet: 's1',
      groupBy: 'c1',
      where: 'c2',
      is: 'Yes',
      sortBy: 'c3',
      reverse: true,
      show: 'menu',
      slots: { title: 'c1' },
    });
    const d = draftFrom(sheet, '/j');
    expect(draftSource('cards', d)).toEqual({ ...sheet, board: undefined });
    expect(draftSource('cards', { ...d, is: ' ' })).not.toHaveProperty('where');
    expect(draftSource('cards', { ...d, sortBy: '' })).not.toHaveProperty('reverse');
    // The panel's choices are the link's, whatever the draft held (an undo).
    expect(linkShows(link())).toMatchObject({ sheet: '', where: '', slots: {}, board: 'b1' });
  });
});

const link = (over: object = {}) =>
  ({
    kind: 'cards',
    app: 'liveplanner',
    itemId: 'p1',
    name: 'Menu',
    board: 'b1',
    sort: 'board',
    count: 12,
    show: 'grid',
    ...over,
  }) as Extract<SectionSource, { kind: 'cards' }>;

describe('the mapping of a Cards draft', () => {
  const outline = {
    boards: [{ id: 'b1', name: 'Board', columns: [], types: null }],
    types: [],
    fields: [
      { id: 'title', label: 'Title', kind: 'text' as const },
      { id: 'f-price', label: 'Price', kind: 'currency' as const },
    ],
    sheets: [
      {
        id: 's1',
        name: 'Team',
        columns: [
          { id: 'c1', label: 'Name', kind: 'text' as const },
          { id: 'c2', label: 'Role', kind: 'text' as const },
          { id: 'c3', label: 'Photo', kind: 'image' as const },
        ],
      },
    ],
  };
  const draft = (over: object = {}) => ({
    ...draftFrom(link(over), '/j'),
    cardsOutline: outline,
  });

  it('writes every slot of the Show by its field id, None included', () => {
    expect(cardsPatch(draft({ show: 'menu' }), {}).slots).toEqual({
      title: 'title',
      price: 'f-price',
      badge: '',
      body: '',
      link: '',
    });
    // Another Show keeps what is shown, chosen or suggested, and starts the parts it adds as None.
    const menu = draft({ show: 'menu', sheet: 's1' });
    expect(cardsPatch(menu, { cardsShow: 'grid' }).slots).toMatchObject({
      title: 'c1',
      subtitle: '',
      picture: '',
    });
    const none = draft({ show: 'menu', slots: { title: 'title', price: '' } });
    expect(cardsPatch(none, { cardsShow: 'grid' }).slots).toMatchObject({ price: '', picture: '' });
  });

  it('maps again from another source, and keeps a chosen field that has gone', () => {
    const next = cardsPatch(draft({ show: 'checklist' }), { sheet: 's1' });
    expect(next).toMatchObject({ sheet: 's1', board: '', cardsShow: 'list' });
    expect(next.slots).toMatchObject({ title: 'c1', subtitle: 'c2', picture: 'c3', price: '' });
    const back = cardsPatch({ ...draft(), ...next }, { board: 'b1', column: '' });
    expect(back).toMatchObject({ sheet: '', board: 'b1' });
    expect(back.slots).toMatchObject({ title: 'title', price: 'f-price' });
    const gone = draft({ show: 'menu', slots: { price: 'f-old' } });
    expect(cardsPatch(gone, { cardsCount: 6 }).slots).toMatchObject({ price: 'f-old' });
  });

  it('offers a sheet no Reminders', () => {
    expect(cardsShows({ sheet: 's1' }).map((c) => c.id)).not.toContain('checklist');
    expect(cardsShows({ sheet: '' }).map((c) => c.id)).toContain('checklist');
  });

  it('says when the count or the limit cuts it, and nothing when it is all there', () => {
    expect(cutWords(12, 12, 12)).toBeNull();
    expect(cutWords(12, 140, 12)).toBe('Showing 12 of 140.');
    expect(cutWords(100, 1400, 0)).toBe(
      'Showing the first 100 of 1,400. A section shows up to 100.',
    );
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
    expect(publicSentence({ kind: 'cards', sheet: 's1' })).toContain('these rows');
    expect(disconnectToast({ kind: 'cards', name: 'Team', sheet: 's1' })).toContain('Its rows are');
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
      subtitle: '',
    });
    const menu = sampleSource('cards', 'menu');
    expect(menu).toMatchObject({ show: 'menu', hideDone: true });
    const drawn = sampleContent('cards', menu) as typeof cards;
    expect(drawn.cards.length).toBeGreaterThan(0);
    expect(drawn.cards.some((c) => c.done)).toBe(false);
    expect(sampleSource('diagram', 'gallery')).toMatchObject({ tabs: ['tab-0', 'tab-1', 'tab-2'] });
    expect(sampleSource('diagram', 'framed')).toMatchObject({ tabs: ['tab-0'] });
  });
});
