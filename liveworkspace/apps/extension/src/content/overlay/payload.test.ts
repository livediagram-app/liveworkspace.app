import { describe, expect, it } from 'vitest';
import type { Place } from '../../shared/places';
import {
  buildPayload,
  KINDS,
  kindInfo,
  placeLabel,
  rememberedPlace,
  rememberPlace,
  samePlace,
  saveLabel,
  startingPlace,
} from './payload';

const todo: Place = {
  kind: 'card',
  itemId: 'plan1',
  title: 'Q1 Launch Plan',
  part: 'col-todo',
  partName: 'To do',
};
const doing: Place = { ...todo, part: 'col-doing', partName: 'Doing' };

describe('buildPayload', () => {
  const page = { title: 'Pricing · Northwind', url: 'https://northwind.example/pricing' };

  it('always carries the title and link, and sends empty fields as null', () => {
    expect(buildPayload({ ...page, note: '  ', withSummary: true, summary: '' })).toEqual({
      ...page,
      quote: null,
      note: null,
      summary: null,
      image: null,
    });
  });

  it('sends the summary only while it is on, trimmed, with the note, quote and picture', () => {
    const image = { dataUrl: 'data:image/png;base64,AA', width: 576, height: 332 };
    const draft = {
      ...page,
      quote: ' AI asks included ',
      note: ' ours are extra ',
      summary: ' £8 a seat. ',
      image,
    };
    expect(buildPayload({ ...draft, withSummary: true })).toEqual({
      ...page,
      quote: 'AI asks included',
      note: 'ours are extra',
      summary: '£8 a seat.',
      image,
    });
    expect(buildPayload({ ...draft, withSummary: false }).summary).toBeNull();
  });

  it('names an untitled page by its link', () => {
    expect(buildPayload({ title: ' ', url: page.url, withSummary: false }).title).toBe(page.url);
  });
});

describe('places', () => {
  it('labels a place with its part', () => {
    expect(placeLabel(todo)).toBe('Q1 Launch Plan › To do');
    expect(placeLabel({ title: 'Pricing Map', partName: null })).toBe('Pricing Map');
    expect(saveLabel(todo)).toBe('Save to Q1 Launch Plan');
    expect(saveLabel(null)).toBe('Save');
  });

  it('remembers the last place per kind, and reads it back', () => {
    const last = rememberPlace({ design: { itemId: 'd1', title: 'Spring' } }, todo);
    expect(last).toEqual({
      design: { itemId: 'd1', title: 'Spring' },
      card: { itemId: 'plan1', title: 'Q1 Launch Plan', extra: 'col-todo' },
    });
    expect(rememberedPlace('card', last)).toEqual({ ...todo, partName: null });
    expect(rememberedPlace('diagram', last)).toBeNull();
    expect(rememberedPlace('design', last)).toEqual({
      kind: 'design',
      itemId: 'd1',
      title: 'Spring',
      part: null,
      partName: null,
    });
  });

  it('starts at the remembered place, named fully from the list when it is there', () => {
    const remembered = rememberedPlace('card', rememberPlace({}, doing));
    expect(startingPlace(remembered, [todo, doing])).toBe(doing);
    expect(startingPlace(remembered, [todo])).toEqual(remembered);
    expect(startingPlace(null, [todo, doing])).toBe(todo);
    expect(startingPlace(null, [])).toBeNull();
  });

  it('tells places apart by item and part', () => {
    expect(samePlace(todo, { ...todo })).toBe(true);
    expect(samePlace(todo, doing)).toBe(false);
    expect(samePlace(todo, null)).toBe(false);
  });

  it('offers every kind with its own app and words', () => {
    expect(KINDS.map((k) => k.kind)).toEqual(['card', 'knowledge', 'design', 'diagram', 'doc']);
    expect(kindInfo('knowledge')).toMatchObject({ label: 'Knowledge Page', app: 'liveknowledge' });
    expect(kindInfo('diagram').app).toBe('livediagram');
  });
});
