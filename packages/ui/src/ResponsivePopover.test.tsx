// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { POPOVER_VIEWPORT_MARGIN as EDGE } from './popover';
import { ResponsivePopover, placeResponsivePopover, placeSidePopover } from './ResponsivePopover';

// A panel that opens from the control that asked for it: a popover under its anchor from `sm` up, a phone sheet
// below it, never in place in the page.

function matchMediaAs(wide: boolean) {
  window.matchMedia = vi.fn(
    (query: string) =>
      ({
        media: query,
        // A wide screen with a mouse, or a narrow one with a finger.
        matches: query.includes('coarse') ? !wide : wide,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList,
  );
}

function Host({
  onClose = () => {},
  start = true,
  auto = false,
}: {
  onClose?: () => void;
  start?: boolean;
  auto?: boolean;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const [open, setOpen] = useState(start);
  return (
    <>
      <button ref={setAnchor} type="button" onClick={() => setOpen(true)}>
        New Post
      </button>
      <p>Elsewhere</p>
      <ResponsivePopover
        open={open}
        onClose={() => {
          onClose();
          setOpen(false);
        }}
        anchor={anchor}
        titleId="t"
      >
        <h2 id="t">New Post</h2>
        <input aria-label="Title" autoFocus={auto} />
      </ResponsivePopover>
    </>
  );
}

const original = window.matchMedia;
afterEach(() => {
  cleanup();
  window.matchMedia = original;
});

describe('placeResponsivePopover', () => {
  const viewport = { width: 1200, height: 900 };

  it('opens under its anchor, its right edge on the anchor’s', () => {
    const place = placeResponsivePopover(
      { left: 900, right: 1000, top: 100, bottom: 140 },
      500,
      viewport,
      'end',
    );
    expect(place).toEqual({ left: 500, top: 148, maxHeight: 900 - 140 - 8 - EDGE, width: 500 });
  });

  it('lines up its left edge with `start`, and stays inside the window', () => {
    expect(
      placeResponsivePopover({ left: 100, right: 160, top: 0, bottom: 40 }, 500, viewport, 'start')
        .left,
    ).toBe(100);
    expect(
      placeResponsivePopover({ left: 0, right: 40, top: 0, bottom: 40 }, 500, viewport, 'end').left,
    ).toBe(EDGE);
    expect(
      placeResponsivePopover({ left: 0, right: 40, top: 0, bottom: 40 }, 5000, viewport, 'end')
        .width,
    ).toBe(1200 - EDGE * 2);
  });

  it('opens above when below is short and above has more room', () => {
    const place = placeResponsivePopover(
      { left: 900, right: 1000, top: 800, bottom: 840 },
      500,
      viewport,
      'end',
    );
    expect(place.top).toBeUndefined();
    expect(place.bottom).toBe(900 - 800 + 8);
  });
});

describe('placeSidePopover', () => {
  const viewport = { width: 1440, height: 900 };

  it('opens beside its anchor where there is room', () => {
    const anchor = { left: 200, right: 600, top: 300, bottom: 340 };
    expect(placeSidePopover(anchor, 440, viewport).left).toBe(608);
  });

  it('lifts until all of its content shows, and never past the window’s top', () => {
    const anchor = { left: 900, right: 1000, top: 560, bottom: 600 };
    expect(placeSidePopover(anchor, 440, viewport, null, 300).top).toBe(450);
    const tall = placeSidePopover(anchor, 440, viewport, null, 700);
    expect(tall.top).toBe(900 - EDGE - 700);
    expect(tall.maxHeight).toBe(700);
    expect(placeSidePopover(anchor, 440, viewport, null, 5000).top).toBe(EDGE);
    // An anchor already high enough keeps its own top.
    expect(placeSidePopover({ ...anchor, top: 60 }, 440, viewport, null, 700).top).toBe(60);
  });

  it('stays inside the dialog it was opened from when neither side has room', () => {
    // A full-width foot button in a dialog from 180 to 1260, 34 to 866 (Add Connection).
    const anchor = { left: 190, right: 1250, top: 820, bottom: 858 };
    const dialog = { left: 180, right: 1260, top: 34, bottom: 866 };
    const place = placeSidePopover(anchor, 440, viewport, dialog);
    expect(place.left + place.width).toBe(1260 - 8);
    expect(place.top).toBe(34 + 8);
    expect(place.top! + place.maxHeight).toBe(866 - 8);
    // With no dialog, held inside the window's right edge as before.
    expect(placeSidePopover(anchor, 440, viewport).left).toBe(1440 - 440 - EDGE);
  });
});

describe('ResponsivePopover', () => {
  it('is a labelled dialog portalled out of the page from sm up, closed by Escape', () => {
    matchMediaAs(true);
    const onClose = vi.fn();
    render(<Host onClose={onClose} />);
    const panel = screen.getByRole('dialog', { name: 'New Post' });
    expect(panel.hasAttribute('data-responsive-popover')).toBe(true);
    act(() => {
      fireEvent.keyDown(panel, { key: 'Escape' });
    });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('takes the focus in, where the browser will give it, and hands it back on Escape', () => {
    matchMediaAs(true);
    // A browser gives a hidden control no focus; jsdom would, so each call says whether it could have worked.
    const hidden: boolean[] = [];
    const focus = vi.spyOn(HTMLElement.prototype, 'focus').mockImplementation(function (
      this: HTMLElement,
    ) {
      const panel = this.closest('[data-responsive-popover]');
      if (panel) hidden.push(getComputedStyle(panel).visibility === 'hidden');
    });
    render(<Host />);
    expect(hidden.length).toBeGreaterThan(0);
    expect(hidden).not.toContain(true);
    focus.mockRestore();
    cleanup();
    render(<Host start={false} />);
    const opener = screen.getByRole('button', { name: 'New Post' });
    opener.focus();
    fireEvent.click(opener);
    const panel = screen.getByRole('dialog', { name: 'New Post' });
    expect(panel.contains(document.activeElement)).toBe(true);
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(document.activeElement).toBe(opener);
  });

  it('hands the focus back to its opener when a field in it asked for it', () => {
    matchMediaAs(true);
    render(<Host start={false} auto />);
    const opener = screen.getByRole('button', { name: 'New Post' });
    opener.focus();
    fireEvent.click(opener);
    expect(document.activeElement).toBe(screen.getByLabelText('Title'));
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(document.activeElement).toBe(opener);
  });

  it('takes the focus as it opens', () => {
    matchMediaAs(true);
    // jsdom lays nothing out, so nothing has an offsetParent: every control counts as drawn here.
    const drawn = vi
      .spyOn(HTMLElement.prototype, 'offsetParent', 'get')
      .mockReturnValue(document.body);
    render(<Host />);
    expect(document.activeElement).toBe(screen.getByLabelText('Title'));
    drawn.mockRestore();
  });

  it('closes on a press outside it, but not on its anchor', () => {
    matchMediaAs(true);
    const onClose = vi.fn();
    render(<Host onClose={onClose} />);
    fireEvent.pointerDown(screen.getByRole('button', { name: 'New Post' }));
    fireEvent.mouseDown(screen.getByRole('button', { name: 'New Post' }));
    expect(onClose).not.toHaveBeenCalled();
    fireEvent.pointerDown(screen.getByText('Elsewhere'));
    fireEvent.mouseDown(screen.getByText('Elsewhere'));
    expect(onClose).toHaveBeenCalled();
  });

  it('is a phone sheet below sm', () => {
    matchMediaAs(false);
    render(<Host />);
    const dialog = screen.getByRole('dialog', { name: 'New Post' });
    expect(dialog.hasAttribute('data-responsive-popover')).toBe(false);
    expect(screen.getByLabelText('Title')).toBeTruthy();
  });
});
