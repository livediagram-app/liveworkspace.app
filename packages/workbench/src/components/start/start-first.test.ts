// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import {
  START_CHOICE_TTL_MS,
  handStartChoice,
  startFirstCard,
  startFirstCategory,
  takeStartChoice,
} from './start-first';

// liveworkspace/docs/specs/004-index/one-explorer.md "What you can make, on Home's hero"
describe('start first', () => {
  it('reads the category a /new link asks to start on, and nothing else', () => {
    expect(startFirstCategory('?category=boards')).toBe('boards');
    expect(startFirstCategory('?category=blank-pages&q=x')).toBe('blank-pages');
    expect(startFirstCategory('?start=blank')).toBeNull();
    expect(startFirstCategory('')).toBeNull();
    expect(startFirstCategory('?category=')).toBeNull();
    expect(startFirstCategory('?category=Boards')).toBeNull();
    expect(startFirstCategory('?category=%3Cb%3E')).toBeNull();
    expect(startFirstCategory(`?category=${'a'.repeat(41)}`)).toBeNull();
  });

  it('reads the card a /new link asks the start to point out, and nothing else', () => {
    expect(startFirstCard('?category=blank-pages&card=blank-wireframe-browser')).toBe(
      'blank-wireframe-browser',
    );
    expect(startFirstCard('?category=blank-pages')).toBeNull();
    expect(startFirstCard('?card=')).toBeNull();
    expect(startFirstCard('?card=Blank')).toBeNull();
    expect(startFirstCard('?card=%3Cb%3E')).toBeNull();
    expect(startFirstCard(`?card=${'a'.repeat(61)}`)).toBeNull();
  });

  it('hands a pick to the next start, once', () => {
    handStartChoice({ category: 'boards', card: 'kanban' });
    expect(takeStartChoice()).toEqual({ category: 'boards', card: 'kanban' });
    expect(takeStartChoice()).toBeNull();
  });

  it('clears a stale one when none is handed', () => {
    handStartChoice({ category: 'boards', card: 'kanban' });
    handStartChoice(null);
    expect(takeStartChoice()).toBeNull();
  });

  it('never makes a pick left over from a create that did not open', () => {
    handStartChoice({ category: 'boards', card: 'kanban' }, 1_000);
    expect(takeStartChoice(1_000 + START_CHOICE_TTL_MS)).toBeNull();
    handStartChoice({ category: 'boards', card: 'kanban' }, 1_000);
    expect(takeStartChoice(999)).toBeNull();
  });

  it('ignores what it cannot read', () => {
    sessionStorage.setItem('workbench:v2:start-query:choice', '{bad');
    expect(takeStartChoice()).toBeNull();
    sessionStorage.setItem('workbench:v2:start-query:choice', JSON.stringify({ category: 1 }));
    expect(takeStartChoice()).toBeNull();
  });
});
