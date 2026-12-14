// @vitest-environment jsdom
// A blank plan's first card names it (docs/specs/007-editor/templates-by-mode.md "The project's name"): only a card
// titled in this session, only while the plan is still "Untitled plan", only for an editor, and never from a start's
// batch of example cards.
import { renderHook } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { Item } from '@liveplanner/items';
import { firstCardName, useFirstCardProjectName } from './useFirstCardProjectName';

const person = { id: 'x', name: 'X', color: '#000' };
const card = (id: string, title: string, createdAt = 1): Item => ({
  id,
  type: 'task',
  key: 1,
  rank: 'a',
  fields: { title },
  rev: 1,
  createdAt,
  updatedAt: createdAt,
  createdBy: person,
  updatedBy: person,
});
const cards = (...list: Item[]) => new Map(list.map((i) => [i.id, i]));

type Props = Parameters<typeof useFirstCardProjectName>[0];

function setup(over: Partial<Props> = {}) {
  const nameProject = vi.fn();
  const initial: Props = {
    items: cards(),
    ready: true,
    projectName: 'Untitled plan',
    nameProject,
    canEdit: true,
    ...over,
  };
  const hook = renderHook((props: Props) => useFirstCardProjectName(props), {
    initialProps: initial,
  });
  return { nameProject, rerender: (p: Partial<Props>) => hook.rerender({ ...initial, ...p }) };
}

describe('firstCardName', () => {
  it('takes the oldest titled card, cut to the name length', () => {
    expect(firstCardName(cards().values()).name).toBeNull();
    expect(firstCardName([card('a', '  '), card('b', 'Later', 5), card('c', 'First', 2)])).toEqual({
      name: 'First',
      titled: 2,
    });
    expect(firstCardName([card('a', 'x'.repeat(400))]).name!.length).toBeLessThan(400);
  });
});

describe('useFirstCardProjectName', () => {
  it('names an untitled plan after the first card titled in the session', () => {
    const { nameProject, rerender } = setup();
    rerender({ items: cards(card('a', '')) });
    expect(nameProject).not.toHaveBeenCalled();
    rerender({ items: cards(card('a', 'Launch the site')) });
    expect(nameProject).toHaveBeenCalledWith('Launch the site');
    rerender({ items: cards(card('a', 'Launch the site'), card('b', 'Second')) });
    expect(nameProject).toHaveBeenCalledTimes(1);
  });

  it('counts a numbered Untitled plan as untitled', () => {
    const { nameProject, rerender } = setup({ projectName: 'Untitled plan 3' });
    rerender({ projectName: 'Untitled plan 3', items: cards(card('a', 'Launch')) });
    expect(nameProject).toHaveBeenCalledWith('Launch');
  });

  it('waits for the cards to load before taking its baseline', () => {
    const { nameProject, rerender } = setup({ ready: false });
    // Cards that were already there arriving with the load are not a first card.
    rerender({ ready: true, items: cards(card('a', 'Old card')) });
    rerender({ ready: true, items: cards(card('a', 'Old card'), card('b', 'New')) });
    expect(nameProject).not.toHaveBeenCalled();
  });

  it('leaves a plan that already has a name, a viewer’s, and a start’s example cards', () => {
    const named = setup({ projectName: 'Q3 roadmap' });
    named.rerender({ projectName: 'Q3 roadmap', items: cards(card('a', 'Launch')) });
    expect(named.nameProject).not.toHaveBeenCalled();

    const viewer = setup({ canEdit: false });
    viewer.rerender({ canEdit: false, items: cards(card('a', 'Launch')) });
    expect(viewer.nameProject).not.toHaveBeenCalled();

    const seeded = setup();
    seeded.rerender({ items: cards(card('a', 'Example one'), card('b', 'Example two')) });
    expect(seeded.nameProject).not.toHaveBeenCalled();
  });
});
