import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { api, bootstrapOptions, settersOf, type BootstrapBindings } from './identity-bootstrap-kit';
import { nounCapitalised } from './bindings';

// docs/specs/007-editor/load-recovery.md "The load always ends": the load ends on the load-error
// screen when it hangs or throws, and a load that lands after the watchdog replaces that screen.

const identity = {
  ensureCollabKey: vi.fn(() => 'collab'),
  hasConfirmedName: vi.fn(() => true),
  getGuestSelfId: vi.fn(() => null),
};
const seed = vi.fn(async () => {});
const timing = { end: vi.fn(), cancel: vi.fn(), endAfterPaint: vi.fn() };
const startEditorTiming = vi.fn(() => timing);
const loadOrigin = vi.fn(() => 0);
const noteLoadEnded = vi.fn();

export const localIdentityMock = (): object => identity;
export const seedFetchedMock = (noun: string) => ({
  [`makeSeedFetched${nounCapitalised(noun)}`]: () => seed,
});
export const timingMock = (noun: string): object => ({
  startEditorTiming,
  [`${noun}LoadOrigin`]: loadOrigin,
  [`note${nounCapitalised(noun)}LoadEnded`]: noteLoadEnded,
});

export type LoadRecoveryBindings = BootstrapBindings & {
  AUTO_RELOAD_KEY: string;
  LOAD_TIMEOUT_MS: number;
  track: Mock;
  /** The label a load that hangs is counted under. */
  timedOutLabel: string;
};

/** How a product's open ends when its load hangs, throws, lands late or is superseded. */
export function describeLoadRecovery({
  noun,
  useIdentityBootstrap,
  resetLoadProgressForTests,
  AUTO_RELOAD_KEY,
  LOAD_TIMEOUT_MS,
  track,
  timedOutLabel,
}: LoadRecoveryBindings): void {
  const Noun = nounCapitalised(noun);

  function render(passwordRetry = 0) {
    const { fns, set } = settersOf(noun);
    renderHook(() => useIdentityBootstrap(bootstrapOptions({ passwordRetry, set })));
    return fns;
  }

  const DOC = { id: 'doc-1', ownerId: 'guest-1', name: 'D', tabs: [] };

  beforeEach(() => {
    vi.useFakeTimers();
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
    resetLoadProgressForTests();
    window.history.replaceState(null, '', `/${noun}/doc-1`);
    // A self-healing reload already ran in this tab, so a timeout shows the error screen.
    window.sessionStorage.setItem(
      AUTO_RELOAD_KEY,
      JSON.stringify({ [window.location.href]: Date.now() }),
    );
    api.apiLoadSelf.mockResolvedValue({
      id: 'guest-1',
      name: 'G',
      color: '#111',
      status: 'online',
    });
    api.apiSaveSelf.mockResolvedValue(undefined);
    identity.ensureCollabKey.mockReturnValue('collab');
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    window.sessionStorage.clear();
  });

  describe('useIdentityBootstrap recovery', () => {
    it('shows the load-error screen when the load never answers', async () => {
      api.apiLoadItem.mockReturnValue(new Promise(() => {}));
      const s = render();
      await vi.advanceTimersByTimeAsync(LOAD_TIMEOUT_MS);
      expect(s.setLoadError).toHaveBeenCalledWith(true);
      expect(s.setLoadingItem).toHaveBeenCalledWith(false);
      expect(track).toHaveBeenCalledWith('Error', 'Warning', timedOutLabel);
    });

    it('shows the load-error screen when the load throws', async () => {
      identity.ensureCollabKey.mockImplementation(() => {
        throw new TypeError('crypto.randomUUID is not a function');
      });
      const s = render();
      await vi.advanceTimersByTimeAsync(0);
      expect(s.setLoadError).toHaveBeenCalledWith(true);
      expect(s.setLoadingItem).toHaveBeenCalledWith(false);
      expect(track).toHaveBeenCalledWith('Error', 'Client', `${Noun}Load.TypeError`);
    });

    it('replaces the load-error screen with the editor when the load lands late', async () => {
      let resolve!: (d: unknown) => void;
      api.apiLoadItem.mockReturnValue(new Promise((r) => (resolve = r)));
      const s = render();
      await vi.advanceTimersByTimeAsync(LOAD_TIMEOUT_MS);
      expect(s.setLoadError).toHaveBeenLastCalledWith(true);
      resolve(DOC);
      await vi.advanceTimersByTimeAsync(0);
      expect(s.setLoadError).toHaveBeenLastCalledWith(false);
      expect(s.setHydrated).toHaveBeenCalledWith(true);
    });

    it('leaves a load that finishes in time alone', async () => {
      api.apiLoadItem.mockResolvedValue(DOC);
      const s = render();
      await vi.advanceTimersByTimeAsync(LOAD_TIMEOUT_MS * 2);
      expect(s.setLoadError).not.toHaveBeenCalled();
      expect(s.setLoadingItem).toHaveBeenCalledWith(false);
    });

    // sign-in answering after the guest timeout settles auth twice: the second run wins, the first's late answer is
    // dropped rather than overwriting it.
    it('drops the writes of a load superseded by a later run', async () => {
      seed.mockClear();
      let resolveFirst!: (d: unknown) => void;
      api.apiLoadItem
        .mockReturnValueOnce(new Promise((r) => (resolveFirst = r)))
        .mockResolvedValueOnce(DOC);
      const { fns, set } = settersOf(noun);
      const hook = renderHook(
        ({ authLoaded }: { authLoaded: boolean }) =>
          useIdentityBootstrap(bootstrapOptions({ authLoaded, set })),
        { initialProps: { authLoaded: true } },
      );
      await vi.advanceTimersByTimeAsync(0);
      hook.rerender({ authLoaded: false });
      hook.rerender({ authLoaded: true });
      await vi.advanceTimersByTimeAsync(0);
      expect(seed).toHaveBeenCalledTimes(1);
      resolveFirst({ ...DOC, name: 'stale' });
      await vi.advanceTimersByTimeAsync(0);
      expect(seed).toHaveBeenCalledTimes(1);
      expect(fns.setHydrated).toHaveBeenCalledTimes(1);
    });
  });

  // The item load's timing (docs/specs/017-telemetry/timing-telemetry.md): ends on screen for a load
  // that reached `done`, from the navigation for the page's first load; never for a failure.
  describe('useIdentityBootstrap item load timing', () => {
    beforeEach(() => {
      Object.values(timing).forEach((fn) => fn.mockClear());
      startEditorTiming.mockClear();
      loadOrigin.mockClear();
      noteLoadEnded.mockClear();
    });

    it('ends after paint for a load that opened the item', async () => {
      api.apiLoadItem.mockResolvedValue(DOC);
      render();
      await vi.advanceTimersByTimeAsync(0);
      expect(startEditorTiming).toHaveBeenCalledWith(`${Noun}Load`, { from: 0 });
      expect(timing.endAfterPaint).toHaveBeenCalledTimes(1);
      expect(noteLoadEnded).toHaveBeenCalled();
    });

    it('is dropped for an item that is not there', async () => {
      api.apiLoadItem.mockResolvedValue(null);
      render();
      await vi.advanceTimersByTimeAsync(0);
      expect(timing.endAfterPaint).not.toHaveBeenCalled();
      expect(timing.cancel).toHaveBeenCalled();
      expect(noteLoadEnded).toHaveBeenCalled();
    });

    it('is dropped for a load that throws', async () => {
      identity.ensureCollabKey.mockImplementation(() => {
        throw new TypeError('boom');
      });
      render();
      await vi.advanceTimersByTimeAsync(0);
      expect(timing.cancel).toHaveBeenCalled();
      expect(timing.endAfterPaint).not.toHaveBeenCalled();
    });

    it('is not timed on a password retry', async () => {
      api.apiLoadItem.mockResolvedValue(DOC);
      render(1);
      await vi.advanceTimersByTimeAsync(0);
      expect(startEditorTiming).not.toHaveBeenCalled();
    });
  });
}
