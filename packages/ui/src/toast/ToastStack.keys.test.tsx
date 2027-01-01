// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useEffect, useRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { usePopoverLayer } from '../popover-stack';
import { useFocusTrap } from '../useFocusTrap';
import { ToastProvider, useToast, type ToastApi } from './ToastProvider';
import { ToastCard } from './ToastCard';
import { ToastNotice } from './ToastNotice';
import { TOAST_REACH_KEY } from './ToastStack';

// liveworkspace/docs/specs/016-notifications/toasts.md "Keyboard and screen readers" and
// liveworkspace/docs/specs/022-interface-design/undo-not-confirm.md: F6 reaches the newest toast's action from inside a
// focus-trapping popover, focus goes back once it is answered, and an Escape that closes a panel never closes a toast.

let api: ToastApi;
function Grab() {
  const toast = useToast();
  useEffect(() => {
    api = toast;
  }, [toast]);
  return null;
}

// A popover that keeps Tab inside itself and closes on Escape, as Tools and the Layers drawer do.
function Trapped({ onClose }: { onClose: () => void }) {
  const panel = useRef<HTMLDivElement>(null);
  useFocusTrap(panel);
  usePopoverLayer(panel, (e) => {
    if (e.key === 'Escape') onClose();
  });
  return (
    <div ref={panel} role="dialog" aria-label="Tools" tabIndex={-1}>
      <button type="button">Delete Slide</button>
      <button type="button">Present</button>
    </div>
  );
}

function Page() {
  const [open, setOpen] = useState(true);
  return open ? <Trapped onClose={() => setOpen(false)} /> : <p>Closed</p>;
}

afterEach(cleanup);

function setup() {
  render(
    <ToastProvider>
      <Grab />
      <Page />
    </ToastProvider>,
  );
  const undo = vi.fn();
  act(() =>
    api.action({
      key: 'undo:1',
      message: 'Deleted “Roadmap”.',
      important: true,
      actions: [{ label: 'Undo', ariaLabel: 'Undo deleting Roadmap', onSelect: undo }],
    }),
  );
  const from = screen.getByRole('button', { name: 'Delete Slide' });
  from.focus();
  return { undo, from };
}
const press = (key: string, shiftKey = false) =>
  fireEvent.keyDown(document.activeElement ?? document.body, { key, shiftKey });

describe('reaching a toast from the keyboard', () => {
  it('says how to reach its action', () => {
    setup();
    expect(screen.getByRole('status').textContent).toContain(
      `Press ${TOAST_REACH_KEY} to reach Undo.`,
    );
  });

  it('moves focus from inside a trapped popover to Undo, and back once Undo is pressed', () => {
    const { undo, from } = setup();
    press(TOAST_REACH_KEY);
    const button = screen.getByRole('button', { name: 'Undo deleting Roadmap' });
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    expect(undo).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(from);
  });

  it('closes the toast on Escape from inside it, leaving the popover open, and hands focus back', () => {
    const { undo, from } = setup();
    press(TOAST_REACH_KEY);
    press('Escape');
    expect(undo).not.toHaveBeenCalled();
    expect(screen.getByRole('dialog', { name: 'Tools' })).toBeTruthy();
    expect(document.activeElement).toBe(from);
    // Leaving: hidden from the accessibility tree.
    expect(screen.queryByRole('button', { name: 'Undo deleting Roadmap' })).toBeNull();
  });

  it('keeps the toast when Escape closes the popover', () => {
    setup();
    press('Escape');
    expect(screen.getByText('Closed')).toBeTruthy();
    const button = screen.getByRole('button', { name: 'Undo deleting Roadmap' });
    expect(button.closest('[aria-hidden]')).toBeNull();
    // Still reachable once the popover has gone.
    press(TOAST_REACH_KEY);
    expect(document.activeElement).toBe(button);
  });

  it('leaves F6 alone while no toast has an action, and once focus is in the toast', () => {
    render(
      <ToastProvider>
        <Grab />
        <button type="button">Elsewhere</button>
      </ToastProvider>,
    );
    act(() => api.info('Saved.'));
    const here = screen.getByRole('button', { name: 'Elsewhere' });
    here.focus();
    expect(press(TOAST_REACH_KEY)).toBe(true);
    expect(document.activeElement).toBe(here);
  });
});

// toasts.md "Keyboard and screen readers": an Inbox notice stands in the stack's notice row, with its own buttons and Escape.
describe('reaching a notice from the keyboard', () => {
  function Notice() {
    const [open, setOpen] = useState(true);
    if (!open) return null;
    return (
      <ToastNotice>
        <ToastCard
          tone="info"
          title="You have 1 unread Inbox item"
          actions={[{ label: 'Open Inbox', onSelect: () => setOpen(false), primary: true }]}
          onClose={() => setOpen(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setOpen(false);
          }}
        />
      </ToastNotice>
    );
  }
  function start() {
    render(
      <ToastProvider>
        <Grab />
        <button type="button">Elsewhere</button>
        <Notice />
      </ToastProvider>,
    );
    const from = screen.getByRole('button', { name: 'Elsewhere' });
    from.focus();
    press(TOAST_REACH_KEY);
    return from;
  }
  const openInbox = () => screen.queryByRole('button', { name: 'Open Inbox' });

  it.each([
    ['Escape', () => press('Escape')],
    ['its button', () => fireEvent.click(openInbox()!)],
    ['Dismiss', () => fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }))],
  ])('moves focus to its action, and back after %s', (_, answer) => {
    const from = start();
    expect(document.activeElement).toBe(openInbox());
    answer();
    expect(openInbox()).toBeNull();
    expect(document.activeElement).toBe(from);
  });

  it('goes to a toast with an action first', () => {
    const from = start();
    from.focus();
    act(() =>
      api.action({
        key: 'undo:1',
        message: 'Deleted.',
        actions: [{ label: 'Undo', onSelect: vi.fn() }],
      }),
    );
    press(TOAST_REACH_KEY);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Undo' }));
  });
});

// toasts.md "Stacking order": a standing info toast waits while a dialog is open (a floor had lifted it over the
// dialog's fields); a failure still shows over it.
describe('a dialog over the page', () => {
  it('holds back a standing info toast until it closes, never a failure', async () => {
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    dialog.setAttribute('aria-modal', 'true');
    render(
      <ToastProvider>
        <Grab />
      </ToastProvider>,
    );
    act(() => {
      api.action({
        key: 'examples',
        message: 'Example cards show how this board runs.',
        sticky: true,
        actions: [],
      });
      api.error('Could not save');
    });
    expect(screen.queryByText('Example cards show how this board runs.')).not.toBeNull();
    await act(async () => {
      document.body.appendChild(dialog);
      await new Promise((r) => setTimeout(r, 250));
    });
    expect(screen.queryByText('Example cards show how this board runs.')).toBeNull();
    expect(screen.queryByText('Could not save')).not.toBeNull();
    await act(async () => {
      dialog.remove();
      await new Promise((r) => setTimeout(r, 250));
    });
    expect(screen.queryByText('Example cards show how this board runs.')).not.toBeNull();
  });
});
