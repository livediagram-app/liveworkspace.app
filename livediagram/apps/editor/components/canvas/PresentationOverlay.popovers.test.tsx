// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Slide, Tab } from '@livediagram/document';
import { DEFAULT_PRESENTATION_CONFIG } from '@/lib/presentation-config';
import { PresentationOverlay, type PresentationStep } from './PresentationOverlay';

vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@liveworkspace/workbench/lib/announcer', () => ({ announce: vi.fn() }));

// docs/specs/012-collaboration/presentation-mode.md "One HUD popover at a time" (Work Tracker 1810): the jump list,
// Settings and the notes share the HUD's corner, so only one shows and each shows whole.

const tab = { id: 't1', name: 'Tab', elements: [] } as unknown as Tab;
const slide = (id: string, notes?: string): Slide =>
  ({ id, elementIds: [], ...(notes ? { notes } : {}) }) as unknown as Slide;
const STEPS: PresentationStep[] = [
  { slide: slide('a', 'What to say first'), tab, index: 0 },
  { slide: slide('b'), tab, index: 1 },
  { slide: slide('c', 'The closing line'), tab, index: 2 },
];

function Deck({ onExit = vi.fn() }: { onExit?: () => void }) {
  const [at, setAt] = useState(0);
  return (
    <PresentationOverlay
      steps={STEPS}
      canvasTool="select"
      onSetCanvasTool={vi.fn()}
      at={at}
      onGo={setAt}
      onExit={onExit}
      direction="forward"
      config={DEFAULT_PRESENTATION_CONFIG}
      onChangeConfig={vi.fn()}
    />
  );
}

const press = (key: string) =>
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  });
const jump = () => screen.queryByRole('dialog', { name: 'Jump to a slide' });
const settings = () => screen.queryByRole('dialog', { name: 'Presentation settings' });
const notes = () => screen.queryByRole('dialog', { name: 'Presenter notes' });
const cog = () => screen.getByRole('button', { name: 'Presentation settings' });

afterEach(cleanup);

describe('one HUD popover at a time', () => {
  it('closes Settings as the jump list opens, and the jump list as Settings opens', () => {
    render(<Deck />);
    fireEvent.click(cog());
    expect(settings()).not.toBeNull();
    press('g');
    expect(jump()).not.toBeNull();
    expect(settings()).toBeNull();
    expect(jump()!.querySelectorAll('button')).toHaveLength(STEPS.length);
    fireEvent.click(cog());
    expect(settings()).not.toBeNull();
    expect(jump()).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Jump to a slide' }));
    expect(jump()).not.toBeNull();
    expect(settings()).toBeNull();
  });

  it('sets the notes aside while the jump list shows, and Esc closes one at a time before the deck', () => {
    const onExit = vi.fn();
    render(<Deck onExit={onExit} />);
    press('n');
    expect(notes()).not.toBeNull();
    press('g');
    expect(notes()).toBeNull();
    press('Escape');
    expect(jump()).toBeNull();
    expect(notes()).not.toBeNull();
    press('Escape');
    expect(notes()).toBeNull();
    expect(onExit).not.toHaveBeenCalled();
    press('Escape');
    expect(onExit).toHaveBeenCalled();
  });

  it('shows the notes over the jump list on N or their button, and Settings puts them away', () => {
    render(<Deck />);
    press('g');
    press('n');
    expect(jump()).toBeNull();
    expect(notes()).not.toBeNull();
    press('g');
    fireEvent.click(screen.getByRole('button', { name: 'Presenter notes' }));
    expect(jump()).toBeNull();
    expect(notes()).not.toBeNull();
    press('g');
    fireEvent.click(jump()!.querySelectorAll('button')[2]!);
    expect(jump()).toBeNull();
    // A move closes the notes here, as any move does (presentation-mode.md "Notes open in a popover").
    expect(notes()).toBeNull();
    press('n');
    expect(notes()!.textContent).toContain('The closing line');
    fireEvent.click(cog());
    expect(notes()).toBeNull();
  });

  it('closes the jump list on a step or a click outside it, which never advances, and leaves a chord alone', () => {
    const { container } = render(<Deck />);
    press('g');
    press('ArrowRight');
    expect(jump()).toBeNull();
    expect(screen.getByText('2 / 3', { exact: false })).toBeTruthy();
    press('g');
    fireEvent.click(container.querySelector('[data-presentation-surface] > div')!);
    expect(jump()).toBeNull();
    expect(screen.getByText('2 / 3', { exact: false })).toBeTruthy();
    act(() => {
      window.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'g', ctrlKey: true, bubbles: true }),
      );
    });
    expect(jump()).toBeNull();
  });
});
