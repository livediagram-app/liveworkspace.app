// @vitest-environment jsdom

// The footer's Settings button (liveworkspace/docs/specs/004-index/footer-tools-menu.md "Where it sits"; blueprint
// FM12; Work Tracker 1674): an icon alone, named by the host's label, its hover card titled "Settings" on hover and
// on focus, wearing the class the cluster hands it.

import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ChromeSettingsButton } from './ChromeSettingsButton';
import { CHROME_BTN, CHROME_BTN_LABELLED } from './chrome-button';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const LABELLED = `${CHROME_BTN} ${CHROME_BTN_LABELLED}`;

function Settings({ onOpen = () => {} }: { onOpen?: () => void }) {
  return (
    <ChromeSettingsButton
      onOpen={onOpen}
      label="Application settings"
      description="Your editor preferences."
      className={LABELLED}
    >
      <svg aria-hidden data-testid="glyph" />
    </ChromeSettingsButton>
  );
}

describe('ChromeSettingsButton', () => {
  it('is an icon alone, named by its label, with the cluster’s class', () => {
    render(<Settings />);
    const button = screen.getByRole('button', { name: 'Application settings' });
    expect(button.textContent).toBe('');
    expect(button.querySelector('[data-testid="glyph"]')).toBeTruthy();
    expect(button.className).toBe(LABELLED);
  });

  it('opens Settings on a press', () => {
    const onOpen = vi.fn();
    render(<Settings onOpen={onOpen} />);
    fireEvent.click(screen.getByRole('button', { name: 'Application settings' }));
    expect(onOpen).toHaveBeenCalledOnce();
  });

  it('names itself in a hover card on hover', async () => {
    render(<Settings />);
    fireEvent.pointerEnter(screen.getByRole('button', { name: 'Application settings' }), {
      pointerType: 'mouse',
    });
    const card = await screen.findByRole('tooltip');
    expect(card.textContent).toBe('SettingsYour editor preferences.');
  });

  it('names itself in a hover card on keyboard focus', async () => {
    // jsdom has no keyboard-modality heuristic: say this focus is a keyboard's (shows its ring).
    const matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector) {
      return selector === ':focus-visible' ? true : matches.call(this, selector);
    });
    render(<Settings />);
    fireEvent.focus(screen.getByRole('button', { name: 'Application settings' }));
    const card = await screen.findByRole('tooltip');
    expect(card.textContent).toContain('Settings');
  });

  it('is described by its hover card’s line for a screen reader', () => {
    render(<Settings />);
    const button = screen.getByRole('button', { name: 'Application settings' });
    const id = button.getAttribute('aria-describedby');
    expect(id && document.getElementById(id)?.textContent).toBe('Your editor preferences.');
  });
});
