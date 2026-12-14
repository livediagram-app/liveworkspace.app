// @vitest-environment jsdom

// The footer's Settings button (liveworkspace/docs/specs/004-index/footer-tools-menu.md "Where it sits"; blueprint
// FM12; Work Tracker 1674): an icon alone, named by the host's label, its hover card titled "Settings" on hover and
// on focus, wearing the class the cluster hands it.

import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useRef, useState } from 'react';
import { useFocusTrap } from '@liveworkspace/ui';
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

// jsdom has no keyboard-modality heuristic: say every focus is a keyboard's (shows its ring), as a browser does after
// the Escape that closes Settings.
function keyboardFocus() {
  const matches = Element.prototype.matches;
  vi.spyOn(Element.prototype, 'matches').mockImplementation(function (this: Element, selector) {
    return selector === ':focus-visible' ? true : matches.call(this, selector);
  });
}

// The button with the Settings dialog it opens, which traps focus and gives it back as it closes (Escape or Close).
function WithDialog() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <ChromeSettingsButton
        onOpen={() => setOpen(true)}
        label="Application settings"
        description="Your editor preferences."
        className={LABELLED}
      >
        <svg aria-hidden />
      </ChromeSettingsButton>
      {open ? <SettingsDialog onClose={() => setOpen(false)} /> : null}
    </>
  );
}

function SettingsDialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useFocusTrap(ref);
  return (
    <div
      ref={ref}
      role="dialog"
      tabIndex={-1}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose();
      }}
    >
      <button type="button" onClick={onClose}>
        Close
      </button>
    </div>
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

  // Work Tracker 1797: focus handed back as Settings closes is nobody's choice, so its card stays shut and never sits
  // over the zoom controls; Tab onto it still shows it.
  it.each([
    ['Escape', (dialog: HTMLElement) => fireEvent.keyDown(dialog, { key: 'Escape' })],
    ['Close', () => fireEvent.click(screen.getByRole('button', { name: 'Close' }))],
  ])('shows no hover card on the focus returned as Settings closes by %s', async (_, close) => {
    keyboardFocus();
    render(<WithDialog />);
    const button = screen.getByRole('button', { name: 'Application settings' });
    act(() => button.focus());
    expect(await screen.findByRole('tooltip')).toBeTruthy();
    // The press that opens Settings closes the card, as a mouse's does.
    fireEvent.pointerDown(button, { pointerType: 'mouse' });
    fireEvent.click(button);
    const dialog = await screen.findByRole('dialog');
    act(() => {
      close(dialog);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(document.activeElement).toBe(button);
    expect(screen.queryByRole('tooltip')).toBeNull();
    // Real keyboard focus (Tab away and back) still names it.
    act(() => button.blur());
    act(() => button.focus());
    expect(await screen.findByRole('tooltip')).toBeTruthy();
  });

  it('lets a click through its card to the control beneath', async () => {
    render(<Settings />);
    fireEvent.pointerEnter(screen.getByRole('button', { name: 'Application settings' }), {
      pointerType: 'mouse',
    });
    const card = await screen.findByRole('tooltip');
    expect(card.className).toContain('pointer-events-none');
  });
});
