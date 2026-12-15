// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CARD_PANEL_LAYOUT_WHEN, type CardPanelLayout } from '@liveplanner/items';
import { ItemTypeLayoutPicker } from './ItemTypeLayoutPicker';

// docs/specs/026-plan/item-types.md "Editing a type": Layout. Four tiles in one radio group, the chosen one checked,
// arrow keys moving and picking, telemetry on a change only, nothing to pick for someone who may not edit the type.
const track = vi.fn<(...a: unknown[]) => void>();
vi.mock('@/lib/telemetry', () => ({ track: (...a: unknown[]) => track(...a) }));

afterEach(() => {
  cleanup();
  track.mockReset();
});

function Picker({
  start = 'command-center',
  disabled,
  onChange,
}: {
  start?: CardPanelLayout;
  disabled?: boolean;
  onChange?: (l: CardPanelLayout) => void;
}) {
  const [value, setValue] = useState<CardPanelLayout>(start);
  return (
    <ItemTypeLayoutPicker
      value={value}
      color="#2563eb"
      disabled={disabled}
      onChange={(next) => {
        setValue(next);
        onChange?.(next);
      }}
    />
  );
}

const checked = (name: string) =>
  screen.getByRole('radio', { name }).getAttribute('aria-checked') === 'true';

describe('the card layout picker', () => {
  it('shows the four layouts with when each suits, the chosen one checked', () => {
    render(<Picker start="bento-hero" />);
    expect(screen.getByRole('radiogroup', { name: 'Card layout' })).toBeTruthy();
    const radios = screen.getAllByRole('radio');
    expect(
      radios.map((r) => document.getElementById(r.getAttribute('aria-labelledby')!)?.textContent),
    ).toEqual(['Command Center', 'Bento Hero', 'Work and Conversation', 'Card Story']);
    for (const when of Object.values(CARD_PANEL_LAYOUT_WHEN))
      expect(screen.getByText(when)).toBeTruthy();
    expect(
      screen.getByRole('radio', { name: 'Bento Hero' }).getAttribute('aria-describedby'),
    ).toBeTruthy();
    expect(checked('Bento Hero')).toBe(true);
    expect(checked('Command Center')).toBe(false);
    // Only the chosen tile is in the tab order.
    expect(radios.map((r) => r.tabIndex)).toEqual([-1, 0, -1, -1]);
    expect(
      screen.getByText('Cards open in this layout on every board. Nothing on the cards changes.'),
    ).toBeTruthy();
  });

  it('picks on a click and tracks it once, never for the one already chosen', async () => {
    const onChange = vi.fn();
    render(<Picker onChange={onChange} />);
    fireEvent.click(screen.getByRole('radio', { name: 'Command Center' }));
    expect(onChange).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('radio', { name: 'Work and Conversation' }));
    expect(
      (await screen.findByRole('radio', { name: 'Work and Conversation' })).getAttribute(
        'aria-checked',
      ),
    ).toBe('true');
    expect(onChange).toHaveBeenCalledWith('work-conversation');
    expect(track).toHaveBeenCalledTimes(1);
    expect(track).toHaveBeenCalledWith('Plan', 'Changed', 'CardLayout');
  });

  it('moves and picks with the arrow keys, wrapping, and Home and End', async () => {
    render(<Picker />);
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Command Center' }), { key: 'ArrowRight' });
    const bento = await screen.findByRole('radio', { name: 'Bento Hero' });
    expect(checked('Bento Hero')).toBe(true);
    expect(document.activeElement).toBe(bento);
    fireEvent.keyDown(bento, { key: 'ArrowDown' });
    expect(checked('Work and Conversation')).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: 'End' });
    expect(checked('Card Story')).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowRight' });
    expect(checked('Command Center')).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowLeft' });
    expect(checked('Card Story')).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: 'ArrowUp' });
    expect(checked('Work and Conversation')).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: 'Home' });
    expect(checked('Command Center')).toBe(true);
    expect(track).toHaveBeenCalledTimes(7);
  });

  it('cannot be changed by someone who may not edit the type', () => {
    const onChange = vi.fn();
    render(<Picker start="card-story" disabled onChange={onChange} />);
    for (const r of screen.getAllByRole('radio'))
      expect((r as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(screen.getByRole('radio', { name: 'Bento Hero' }));
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Card Story' }), { key: 'ArrowRight' });
    expect(onChange).not.toHaveBeenCalled();
    expect(track).not.toHaveBeenCalled();
    expect(checked('Card Story')).toBe(true);
  });
});
