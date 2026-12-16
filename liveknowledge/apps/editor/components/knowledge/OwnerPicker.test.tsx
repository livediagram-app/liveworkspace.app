// @vitest-environment jsdom

// Set an Owner in Page Health (docs/specs/030-knowledgebase/verification.md "In Page Health", Work Tracker 1861): the
// picker hangs from the button itself, below it or above it when there is no room below, follows it as the rail
// scrolls, and a pick sets the owner. It used to open the Owner row's native list, far down the rail.
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OwnerPickerButton, type OwnerChoice } from './OwnerPicker';
import { ownerOptionsOf } from './owner-options';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const PEOPLE = [
  { id: 'u1', name: 'Priya Shah' },
  { id: 'u2', name: 'Tom Reed' },
];

function draw(over: Partial<OwnerChoice> = {}) {
  const onSet = vi.fn();
  // The rail: its own scroller, as the docked Page Health's.
  const rail = document.createElement('div');
  rail.style.overflowY = 'auto';
  document.body.append(rail);
  const choice: OwnerChoice = { owner: undefined, options: PEOPLE, onSet, ...over };
  render(
    <OwnerPickerButton choice={choice} className="fix">
      Set an Owner
    </OwnerPickerButton>,
    { container: rail },
  );
  const button = screen.getByRole('button', { name: 'Set an Owner' });
  return { button, rail, onSet };
}

/** The button sits at `top` in the window, its rect read by the popover on open, scroll and resize. */
function placeButton(button: HTMLElement, top: number) {
  vi.spyOn(button, 'getBoundingClientRect').mockReturnValue({
    left: 200,
    right: 300,
    top,
    bottom: top + 28,
    width: 100,
    height: 28,
    x: 200,
    y: top,
    toJSON: () => ({}),
  });
}

const panel = () => screen.findByRole('dialog', { name: 'Set an Owner' });

describe('Set an Owner', () => {
  it('opens its picker under the button, Nobody then the people, the owner ticked', async () => {
    const { button } = draw({ owner: 'u2' });
    placeButton(button, 120);
    fireEvent.click(button);
    const dialog = await panel();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    // Hung from the button: its top just under the button's bottom (148), not the Owner row's place down the rail.
    expect(dialog.style.top).toBe('154px');
    const rows = within(dialog).getAllByRole('radio');
    expect(rows.map((r) => r.textContent)).toEqual(['Nobody', 'PSPriya Shah', 'TRTom Reed']);
    expect(rows[2]!.getAttribute('aria-checked')).toBe('true');
  });

  it('opens above the button when there is no room below', async () => {
    const { button } = draw();
    vi.spyOn(HTMLElement.prototype, 'scrollHeight', 'get').mockReturnValue(160);
    placeButton(button, window.innerHeight - 40);
    fireEvent.click(button);
    const dialog = await panel();
    expect(dialog.style.top).toBe('');
    expect(dialog.style.bottom).toBe(`${40 + 6}px`);
  });

  it('stays on the button when the rail is scrolled', async () => {
    const { button, rail } = draw();
    placeButton(button, 300);
    fireEvent.click(button);
    const dialog = await panel();
    expect(dialog.style.top).toBe('334px');
    // The rail scrolls 180px: the button moves up, and the picker with it.
    placeButton(button, 120);
    act(() => {
      rail.dispatchEvent(new Event('scroll'));
    });
    expect(dialog.style.top).toBe('154px');
  });

  it('sets the picked person, or Nobody, and closes', async () => {
    const { button, onSet } = draw({ owner: 'u1' });
    fireEvent.click(button);
    fireEvent.click(within(await panel()).getByRole('radio', { name: 'Tom Reed' }));
    expect(onSet).toHaveBeenLastCalledWith('u2');
    expect(screen.queryByRole('dialog', { name: 'Set an Owner' })).toBeNull();
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    fireEvent.click(within(await panel()).getByRole('radio', { name: 'Nobody' }));
    expect(onSet).toHaveBeenLastCalledWith(null);
  });

  it('closes on a second press of the button, on Escape and on a press outside', async () => {
    const { button, onSet } = draw();
    fireEvent.click(button);
    await panel();
    fireEvent.click(button);
    expect(screen.queryByRole('dialog', { name: 'Set an Owner' })).toBeNull();
    expect(button.getAttribute('aria-expanded')).toBe('false');
    fireEvent.click(button);
    fireEvent.keyDown(await panel(), { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Set an Owner' })).toBeNull();
    fireEvent.click(button);
    await panel();
    fireEvent.mouseDown(document.body);
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('dialog', { name: 'Set an Owner' })).toBeNull();
    expect(onSet).not.toHaveBeenCalled();
  });
});

describe('ownerOptionsOf', () => {
  it('offers the people, and an owner outside them by their name, else Someone Else', () => {
    expect(ownerOptionsOf(PEOPLE, 'u1', 'Priya Shah')).toBe(PEOPLE);
    expect(ownerOptionsOf(PEOPLE, undefined, undefined)).toBe(PEOPLE);
    expect(ownerOptionsOf(PEOPLE, 'u9', 'Ana Lima').at(-1)).toEqual({ id: 'u9', name: 'Ana Lima' });
    expect(ownerOptionsOf(PEOPLE, 'u9', undefined).at(-1)).toEqual({
      id: 'u9',
      name: 'Someone Else',
    });
  });
});
