// @vitest-environment jsdom
// The shared gallery picker's tile states and its dialog: what Add Widget draws on it (one-explorer.md "Widgets you
// add") beside the editors' pickers.

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import type { DialogProps } from '../dialog/Dialog';
import { Dialog } from '../dialog/Dialog';
import { TilePicker, type PickerSection } from './TilePicker';

afterEach(cleanup);
beforeAll(() => {
  Element.prototype.scrollTo ??= () => {};
});

const ART = { name: 'test', glyph: null, pieces: null };

const SECTIONS: PickerSection<string>[] = [
  {
    id: 'a',
    name: 'Group A',
    tiles: [
      {
        key: 'one',
        name: 'One',
        line: 'The first',
        icon: null,
        scene: null,
        disabled: true,
        states: [{ tone: 'added', label: 'Added' }],
      },
      {
        key: 'two',
        name: 'Two',
        line: 'The second',
        icon: null,
        scene: <span data-scene="two" />,
        states: [
          { tone: 'count', label: '1 of 4 here' },
          { tone: 'next', label: 'Choose a folder' },
        ],
      },
      {
        key: 'three',
        name: 'Three',
        line: 'The third',
        icon: null,
        scene: null,
        states: [{ tone: 'limit', label: '4 of 4 added' }],
      },
    ],
  },
];

function open(dialog?: (p: DialogProps) => ReactNode) {
  const onPick = vi.fn();
  render(
    <TilePicker
      title="Pick"
      line="Pick one"
      art={ART}
      noun="widget"
      emptyHint="Try another"
      sections={SECTIONS}
      onPick={onPick}
      onClose={() => {}}
      {...(dialog ? { dialog } : {})}
    />,
  );
  return onPick;
}

describe('TilePicker tile states', () => {
  it('shows each state on its tile, and a disabled tile keeps its words and takes no pick', async () => {
    const onPick = open();
    await screen.findByRole('dialog', { name: 'Pick' });
    const one = document.querySelector<HTMLButtonElement>('[data-picker-tile="one"]')!;
    expect(one.disabled).toBe(true);
    expect(one.querySelector('[data-picker-state="added"]')?.textContent).toBe('Added');
    fireEvent.click(one);
    expect(onPick).not.toHaveBeenCalled();
    const two = document.querySelector<HTMLButtonElement>('[data-picker-tile="two"]')!;
    expect(
      [...two.querySelectorAll('[data-picker-state]')].map((s) =>
        s.getAttribute('data-picker-state'),
      ),
    ).toEqual(['count', 'next']);
    expect(two.textContent).toContain('Choose a folder');
    const three = document.querySelector('[data-picker-tile="three"] [data-picker-state="limit"]');
    expect(three?.textContent).toBe('4 of 4 added');
  });

  it('picks the first tile that can be picked on Enter in the search', async () => {
    const onPick = open();
    fireEvent.keyDown(await screen.findByRole('textbox', { name: 'Find a widget' }), {
      key: 'Enter',
    });
    expect(onPick).toHaveBeenCalledWith('two');
  });

  it('opens in the dialog it is given (an editor’s modal-guarded one)', async () => {
    const seen = vi.fn();
    open((p) => {
      seen(p.open);
      return <Dialog {...p} />;
    });
    await screen.findByRole('dialog', { name: 'Pick' });
    expect(seen).toHaveBeenCalledWith(true);
  });
});
