import { useCommitOnLeave } from '@liveworkspace/workbench/hooks/ui/useCommitOnLeave';
import { noteSaveFailing, noteTabTooLarge } from '@liveworkspace/workbench/lib/save-health';
import { renderHook } from '@testing-library/react';
import { useState } from 'react';
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { nounCapitalised, type Bound, type TestTab } from './bindings';

// docs/specs/006-document/per-tab-storage.md "Saving": the edits still inside the debounce go when the editor goes.

const flush: Mock<(save: { changedTabs: TestTab[] }) => void> = vi.fn();
const claim: Mock = vi.fn();
export const apiClientMock = (noun: string): object => ({
  [`flush${nounCapitalised(noun)}SavesBeacon`]: flush,
  claimPlacedImagesOnUnload: claim,
});
export const tombstonesMock = (noun: string): object => ({
  [`is${nounCapitalised(noun)}Deleted`]: () => false,
});

export type UnloadFlushBindings = {
  noun: string;
  useUnloadFlush: Bound<[options: object], unknown>;
  shouldWarnOnLeave: (unsaved: boolean, failing: boolean, online: boolean) => boolean;
  /** Whether the pictures a Participant's last ops place are claimed on the way out. */
  claimsPictures: boolean;
};

/** What a product's editor sends as it goes, and when it asks before going. */
export function describeUnloadFlush({
  noun,
  useUnloadFlush,
  shouldWarnOnLeave,
  claimsPictures,
}: UnloadFlushBindings): void {
  const tab = (label: string): TestTab => ({
    id: 't1',
    name: 'T',
    elements: [{ id: 'e', type: 'text', x: 0, y: 0, width: 10, height: 10, label }],
  });

  const options = (tabs: TestTab[], participant = false, send = vi.fn()) => ({
    hydrated: true,
    [`${noun}Id`]: 'd1',
    isReadOnly: false,
    participant,
    tabs,
    [`${noun}Name`]: 'Doc',
    selfId: 'me',
    sessionShareCode: null,
    lastSavedTabsRef: { current: [tab('saved')] },
    lastSavedNameRef: { current: 'Doc' },
    loadedTabIdsRef: { current: new Set(['t1']) },
    changesetSeen: new Map(),
    writesForbiddenRef: { current: false },
    roomRef: { current: { send } },
  });

  function mount(tabs: TestTab[], participant = false, send = vi.fn()) {
    return renderHook(() => useUnloadFlush(options(tabs, participant, send)));
  }

  describe('useUnloadFlush', () => {
    beforeEach(() => {
      flush.mockClear();
      claim.mockClear();
    });

    it('flushes on pagehide, once for the same content however many events follow', () => {
      mount([tab('typed')]);
      window.dispatchEvent(new Event('pagehide'));
      window.dispatchEvent(new Event('beforeunload'));
      expect(flush).toHaveBeenCalledOnce();
      expect(flush.mock.calls[0]![0]).toMatchObject({
        [`${noun}Id`]: 'd1',
        changedTabs: [tab('typed')],
      });
    });

    it('flushes when the editor unmounts for another page of the app', () => {
      const view = mount([tab('typed')]);
      view.unmount();
      expect(flush).toHaveBeenCalledOnce();
    });

    // docs/specs/013-workspace/share-roles.md: a Participant's changes go to the open room, never a beacon.
    it("relays a Participant's changes to the room instead of a beacon", () => {
      const send = vi.fn();
      mount([tab('typed')], true, send);
      window.dispatchEvent(new Event('pagehide'));
      expect(flush).not.toHaveBeenCalled();
      expect(send).toHaveBeenCalledWith(
        expect.objectContaining({
          kind: 'op',
          op: expect.objectContaining({ tabId: 't1' }) as object,
        }),
      );
    });

    // docs/specs/009-elements/images.md "Placement grants": the pictures a Participant's last ops place are claimed
    // (a keepalive request) before the ops go, even on the way out.
    if (claimsPictures)
      it("claims the pictures a Participant's last change places, then relays it", () => {
        const send = vi.fn();
        const pic = { id: 'p', type: 'image', x: 0, y: 0, width: 10, height: 10, imageId: 'img-1' };
        mount([{ ...tab('saved'), elements: [...tab('saved').elements, pic] }], true, send);
        window.dispatchEvent(new Event('pagehide'));
        expect(claim).toHaveBeenCalledWith('me', 'd1', ['img-1'], null);
        expect(claim.mock.invocationCallOrder[0]!).toBeLessThan(send.mock.invocationCallOrder[0]!);
      });

    // A label still open when the page goes commits on blur, which a reload never fires: the flush commits it first.
    it('commits a label still being typed before it reads the tabs', () => {
      const view = renderHook(() => {
        const [tabs, setTabs] = useState([tab('saved')]);
        useCommitOnLeave(true, () => setTabs([tab('typed but never blurred')]));
        useUnloadFlush(options(tabs));
      });
      window.dispatchEvent(new Event('pagehide'));
      expect(flush).toHaveBeenCalledOnce();
      expect(flush.mock.calls[0]![0].changedTabs).toEqual([tab('typed but never blurred')]);
      view.unmount();
    });

    it('commits no edit once it has closed', () => {
      const commit = vi.fn();
      const view = renderHook(({ open }) => useCommitOnLeave(open, commit), {
        initialProps: { open: true },
      });
      view.rerender({ open: false });
      mount([tab('saved')]);
      window.dispatchEvent(new Event('pagehide'));
      expect(commit).not.toHaveBeenCalled();
    });

    it('sends nothing when everything is saved', () => {
      const view = mount([tab('saved')]);
      window.dispatchEvent(new Event('pagehide'));
      view.unmount();
      expect(flush).not.toHaveBeenCalled();
    });
  });

  // docs/specs/007-editor/load-recovery.md "Leaving with unsaved changes asks first".
  describe('the leave prompt', () => {
    const setOnline = (online: boolean) =>
      Object.defineProperty(navigator, 'onLine', { value: online, configurable: true });
    const leave = () => {
      const e = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(e);
      return e.defaultPrevented;
    };
    beforeEach(() => {
      flush.mockClear();
      noteSaveFailing(false);
      setOnline(true);
    });

    it('asks with unsaved changes while saves fail or the browser is offline', () => {
      expect(shouldWarnOnLeave(true, true, true)).toBe(true);
      expect(shouldWarnOnLeave(true, false, false)).toBe(true);
      expect(shouldWarnOnLeave(true, false, true)).toBe(false);
      expect(shouldWarnOnLeave(false, true, false)).toBe(false);
    });

    it('raises the prompt while the last save failed, still flushing what it can', () => {
      const view = mount([tab('typed')]);
      noteSaveFailing(true);
      expect(leave()).toBe(true);
      expect(flush).toHaveBeenCalledOnce();
      view.unmount();
    });

    // per-tab-storage.md "A tab too big to save says so": not retried, but just as unsaved.
    it('raises the prompt while the tab is too big to save', () => {
      const view = mount([tab('typed')]);
      noteTabTooLarge(true);
      expect(leave()).toBe(true);
      noteTabTooLarge(false);
      view.unmount();
    });

    // A refused save (per-tab-storage.md "A refused save stops; a failed save doesn't") keeps its changes on screen:
    // nothing is sent, but leaving would lose them, so it asks.
    it('raises the prompt once a save is refused, sending nothing', () => {
      const view = renderHook(() =>
        useUnloadFlush({ ...options([tab('typed')]), writesForbiddenRef: { current: true } }),
      );
      expect(leave()).toBe(true);
      expect(flush).not.toHaveBeenCalled();
      view.unmount();
      const saved = renderHook(() =>
        useUnloadFlush({ ...options([tab('saved')]), writesForbiddenRef: { current: true } }),
      );
      expect(leave()).toBe(false);
      saved.unmount();
    });

    it('raises the prompt offline', () => {
      const view = mount([tab('typed')]);
      setOnline(false);
      expect(leave()).toBe(true);
      view.unmount();
    });

    it('never asks in the healthy case, or with everything saved', () => {
      const view = mount([tab('typed')]);
      expect(leave()).toBe(false);
      view.unmount();
      noteSaveFailing(true);
      const saved = mount([tab('saved')]);
      expect(leave()).toBe(false);
      saved.unmount();
    });
  });
}
