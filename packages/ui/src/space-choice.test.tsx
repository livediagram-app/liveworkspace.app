// @vitest-environment jsdom
// A person's spaces to choose between (liveworkspace/docs/specs/003-accounts/ending-a-space.md "The default space").
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  defaultChoice,
  isPrivateChoice,
  safestChoice,
  spaceChoices,
  whoSees,
  type ListedSpaces,
} from './space-choice';
import { SpaceChoices } from './space-choices';

afterEach(cleanup);
const own = { id: 'my_ada', name: 'Ada’s Space', memberCount: 1 };
const list: ListedSpaces = {
  teams: [
    { id: 'works', name: 'Works', memberCount: 3 },
    { id: 'lone', name: 'Lone', memberCount: 1, organisationId: 'org' },
    { id: 'spare', name: 'Spare', memberCount: 1 },
  ],
  own,
};

describe('the choices', () => {
  it('are every space they are in, their own first, but the one going', () => {
    expect(spaceChoices(list).map((c) => c.id)).toEqual(['my_ada', 'works', 'lone', 'spare']);
    expect(spaceChoices(list, 'my_ada').map((c) => c.id)).toEqual(['works', 'lone', 'spare']);
    // Not converted yet it is My Work, which is always there; someone with none has none to offer.
    expect(spaceChoices({ teams: [], own: null })).toMatchObject([
      { id: 'personal', name: 'My Work', members: 1 },
    ]);
    expect(spaceChoices({ teams: [], own: null, myWork: { members: 2 } })[0]!.members).toBe(2);
    expect(spaceChoices({ teams: [], noOwn: true })).toEqual([]);
  });

  it('offer first one nobody else sees into, and say who does', () => {
    const others = spaceChoices(list, 'my_ada');
    expect(safestChoice(others)).toBe('spare');
    expect(safestChoice(others.slice(0, 1))).toBe('works');
    expect(safestChoice([])).toBeNull();
    expect(others.map(isPrivateChoice)).toEqual([false, false, true]);
    expect(others.map(whoSees)).toEqual([
      'You and 2 other people see everything in it',
      'Only you are in it, and its organisation’s admins can look in',
      'Only you see what’s in it',
    ]);
    expect(whoSees({ ...others[0]!, members: 2 })).toContain('1 other person');
  });

  it('know the default among them', () => {
    expect(defaultChoice(list)).toBe('my_ada');
    expect(defaultChoice({ ...list, defaultSpace: { id: 'works', ask: false } })).toBe('works');
    expect(defaultChoice({ teams: [] })).toBe('personal');
    expect(defaultChoice({ teams: [], noOwn: true })).toBeNull();
  });

  it('are one radio group, each described by who sees into it', () => {
    const onChange = vi.fn();
    const choices = spaceChoices(list);
    const { rerender } = render(
      <SpaceChoices label="Default Space" choices={choices} value="my_ada" onChange={onChange} />,
    );
    expect(screen.getByRole('radiogroup', { name: 'Default Space' })).toBeTruthy();
    const works = screen.getByRole<HTMLInputElement>('radio', { name: /Works/ });
    expect(document.getElementById(works.getAttribute('aria-describedby')!)!.textContent).toBe(
      'You and 2 other people see everything in it',
    );
    fireEvent.click(works);
    expect(onChange).toHaveBeenCalledWith('works');
    rerender(
      <SpaceChoices
        label="Default Space"
        choices={choices}
        value={null}
        onChange={onChange}
        disabled
      />,
    );
    for (const radio of screen.getAllByRole<HTMLInputElement>('radio')) {
      expect(radio.disabled).toBe(true);
      expect(radio.checked).toBe(false);
    }
  });
});
