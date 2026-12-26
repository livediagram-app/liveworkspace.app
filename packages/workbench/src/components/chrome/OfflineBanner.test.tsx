// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import {
  noteTokenAnswer,
  noteTokenMissing,
  resetTokenAnswerForTests,
} from '@liveworkspace/workbench/lib/api/token-answer-note';
import {
  noteSaveFailing,
  noteSignInLapsed,
  noteDeckSave,
  noteSaveForbidden,
  noteTabTooLarge,
} from '@liveworkspace/workbench/lib/save-health';
import { OfflineBanner } from './OfflineBanner';

// docs/specs/007-editor/load-recovery.md "Offline".

function setOnline(online: boolean) {
  Object.defineProperty(navigator, 'onLine', { value: online, configurable: true });
  window.dispatchEvent(new Event(online ? 'online' : 'offline'));
}

afterEach(() => {
  setOnline(true);
  noteSaveFailing(false);
  noteSignInLapsed(false);
  resetTokenAnswerForTests();
});

describe('OfflineBanner', () => {
  it('shows nothing online', () => {
    const { container } = render(<OfflineBanner readOnly={false} />);
    expect(container.textContent).toBe('');
  });

  it('tells an editor their changes stay in this tab, and goes when back online', () => {
    act(() => setOnline(false));
    render(<OfflineBanner readOnly={false} />);
    expect(screen.getByRole('status').textContent).toBe(
      'You’re offline. Changes stay in this tab and save when you reconnect.',
    );
    act(() => setOnline(true));
    expect(screen.queryByRole('status')).toBeNull();
  });

  // Card 1219: at ~450 px the one-line banner kept 24 px on the left and 12 px on the right.
  it('spans the stack on a phone, so it sits centred between equal insets', () => {
    act(() => setOnline(false));
    const { container } = render(<OfflineBanner readOnly={false} />);
    const row = (container.firstElementChild as HTMLElement).className.split(' ');
    expect(row).toEqual(expect.arrayContaining(['self-stretch', 'justify-center', 'sm:self-auto']));
  });

  it('tells a viewer they will see changes on reconnect', () => {
    act(() => setOnline(false));
    render(<OfflineBanner readOnly />);
    expect(screen.getByRole('status').textContent).toBe(
      'You’re offline. You’ll see changes when you reconnect.',
    );
  });

  // "A failing save stays on screen".
  it('says a failing save is retrying while online, and goes when a save lands', () => {
    render(<OfflineBanner readOnly={false} />);
    act(() => noteSaveFailing(true));
    expect(screen.getByRole('status').textContent).toBe(
      'Couldn’t save your changes. Retrying, so keep this tab open.',
    );
    act(() => noteSaveFailing(false));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('never tells a viewer about a failing save, and says offline over it', () => {
    act(() => noteSaveFailing(true));
    const { container, unmount } = render(<OfflineBanner readOnly />);
    expect(container.textContent).toBe('');
    unmount();
    act(() => setOnline(false));
    render(<OfflineBanner readOnly={false} />);
    expect(screen.getByRole('status').textContent).toContain('You’re offline.');
  });

  // A card, not a round-ended pill: on a phone the line wraps and must stay inside the corners (Work Tracker 1014).
  it('is a card, so a wrapped line stays inside its corners', () => {
    act(() => setOnline(false));
    render(<OfflineBanner readOnly={false} />);
    const banner = screen.getByRole('status').closest('[data-floating-panel]');
    expect(banner?.className).toContain('rounded-2xl');
    expect(banner?.className).not.toContain('rounded-full');
  });
});

// load-recovery.md "Signed out under an open page".
describe('OfflineBanner with no session to save with', () => {
  it('stays up for a session that ended, with a way back that keeps this tab, and goes once it is back', () => {
    render(<OfflineBanner readOnly={false} />);
    act(() => {
      noteTokenAnswer('signed-out');
      noteTokenMissing(true);
    });
    expect(screen.getByRole('status').textContent).toBe(
      'You’re signed out, so nothing is saving. Sign in again and keep this tab open.',
    );
    expect(screen.getByRole('link', { name: 'Sign In Again' }).getAttribute('target')).toBe(
      '_blank',
    );
    act(() => noteTokenAnswer('signed-in'));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('says so for a save the server refused as signed out', () => {
    render(<OfflineBanner readOnly={false} />);
    act(() => noteSignInLapsed(true));
    expect(screen.getByRole('status').textContent).toContain('You’re signed out');
    act(() => noteSignInLapsed(false));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('says an account it can’t reach only while a save waits on it, and never to a viewer', () => {
    const { rerender } = render(<OfflineBanner readOnly={false} />);
    act(() => {
      noteTokenAnswer('unknown');
      noteTokenMissing(true);
    });
    expect(screen.queryByRole('status')).toBeNull();
    act(() => noteSignInLapsed(true));
    expect(screen.getByRole('status').textContent).toBe(
      'Can’t reach your account, so nothing is saving yet. Retrying, so keep this tab open.',
    );
    expect(screen.queryByRole('link')).toBeNull();
    rerender(<OfflineBanner readOnly />);
    expect(screen.queryByRole('status')).toBeNull();
  });
});

// load-recovery.md "A refused save stays on screen".
describe('OfflineBanner with a refused save', () => {
  afterEach(() => {
    act(() => {
      noteTabTooLarge(false);
      noteSaveForbidden(false);
      noteDeckSave(null);
    });
  });

  it('stays up for a tab too big to save until a save lands', () => {
    render(<OfflineBanner readOnly={false} />);
    act(() => noteTabTooLarge(true));
    expect(screen.getByRole('status').textContent).toBe(
      'This tab is too big to save, so your latest changes aren’t saved. Move some of it to another tab.',
    );
    act(() => noteTabTooLarge(false));
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('says so to someone who may no longer edit, and for a deck the server refused', () => {
    render(<OfflineBanner readOnly />);
    act(() => noteSaveForbidden(true));
    expect(screen.getByRole('status').textContent).toContain('You can no longer edit this');
    act(() => {
      noteSaveForbidden(false);
      noteDeckSave('tooLarge');
    });
    expect(screen.getByRole('status').textContent).toContain('Your slides are too big to save');
    act(() => noteDeckSave('refused'));
    expect(screen.getByRole('status').textContent).toContain('Couldn’t save your slides');
  });
});
