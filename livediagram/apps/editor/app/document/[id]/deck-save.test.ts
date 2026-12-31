// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { storePresentation } from '@livediagram/document';
import { ApiError, SessionTokenUnavailableError } from '@/lib/api/core';
import { DocumentTrashedError } from '@/lib/document-trashed';
import { DECK_SAVE_FAILED_MESSAGE, deckSaveFailureMessage, deckSaveQueue } from './deck-save';
import { useSlideDeck } from './useSlideDeck';

// docs/specs/012-collaboration/presentation-mode.md "Persistence": a deck save is kept until it lands.
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@/hooks/ui/useSlideThumbnails', () => ({ useSlideThumbnails: () => new Map() }));
vi.mock('@/lib/editor-deferred-code', () => ({ loadPresentationOverlay: () => Promise.resolve() }));

afterEach(() => vi.useRealTimers());

describe('deckSaveFailureMessage', () => {
  it('names the sign-in, the refusal or the connection, and leaves the Trash to the autosave', () => {
    expect(deckSaveFailureMessage(new SessionTokenUnavailableError())).toMatch(
      /sign-in has lapsed/,
    );
    expect(deckSaveFailureMessage(new ApiError('save', 403, 'forbidden'))).toMatch(
      /no longer edit/,
    );
    expect(deckSaveFailureMessage(new TypeError('Failed to fetch'))).toBe(DECK_SAVE_FAILED_MESSAGE);
    expect(deckSaveFailureMessage(new DocumentTrashedError('d1'))).toBeNull();
    // Locked in GitHub: said with the rest of what was not saved.
    expect(deckSaveFailureMessage(new ApiError('save', 423, 'kept_in_github'))).toBeNull();
  });
});

describe('the deck save', () => {
  it('says a failed save, and sends it again with nothing changed since', async () => {
    vi.useFakeTimers();
    const showError = vi.fn();
    const send = vi.fn(async () => {});
    send.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    deckSaveQueue(showError).save('D1', send);
    await vi.advanceTimersByTimeAsync(5_000);
    expect(showError).toHaveBeenCalledExactlyOnceWith(DECK_SAVE_FAILED_MESSAGE);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('goes at once as the page goes, with the change still inside the pause', () => {
    vi.useFakeTimers();
    const saveDeck = vi.fn();
    const { result } = renderHook(() =>
      useSlideDeck({
        prefs: {},
        commitPrefs: () => {},
        tabs: [{ id: 'a', name: 'a', elements: [] }],
        activeTabId: 'a',
        setActiveId: vi.fn(),
        readSelection: () => ({ ids: new Set() }) as never,
        setSelectedId: vi.fn(),
        setMultiSelectedIds: vi.fn(),
        isReadOnly: false,
        saveDeck,
      }),
    );
    act(() =>
      result.current.hydrateDeck(
        JSON.stringify(storePresentation({ slides: [{ id: 's', tabId: 'a', elementIds: ['x'] }] })),
      ),
    );
    act(() => result.current.renameSlide('s', 'Intro'));
    act(() => void window.dispatchEvent(new Event('pagehide')));
    expect(saveDeck).toHaveBeenCalledExactlyOnceWith(expect.stringContaining('Intro'), {
      unload: true,
    });
  });
});
