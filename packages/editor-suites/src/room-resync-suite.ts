import { act, renderHook } from '@testing-library/react';
import { describe, expect, it, vi, type Mock } from 'vitest';
import { nounCapitalised, type Bound, type TestElement, type TestTab } from './bindings';

// A resync over each editor's own binding (docs/specs/012-collaboration/resync-without-reload.md). Its first part is "The
// tab list": a resync reads the tab list back as well as the held tabs' content, so a peer's tab deleted or added during
// the gap shows without a reload.

const apiLoadItem: Mock = vi.fn();
const apiLoadShared: Mock = vi.fn();
const apiLoadTabRevisioned: Mock = vi.fn();
/** The api calls a resync makes, for a product's own cases over the same mocks. */
export const api = { apiLoadItem, apiLoadShared, apiLoadTabRevisioned };
export const apiClientMock = (noun: string): object => ({
  [`apiLoad${nounCapitalised(noun)}`]: apiLoadItem,
  apiLoadShared,
  apiLoadTabRevisioned,
});

type Updater<T> = T | ((prev: T) => T);
type Journal = object;

export type RoomResyncBindings = {
  noun: string;
  useRoomResync: Bound<
    [options: object],
    (scope?: { tabIds?: string[]; joined?: boolean }) => Promise<void>
  >;
  createRemoteOpJournal: () => Journal;
  foldRemoteOpIntoBaseline: Bound<[refs: object, op: object], void>;
  /** The share link's read is told which item it is for (livedesign, livesites). */
  sharedNamesItem: boolean;
};

const t = (id: string, elements: TestElement[] = []): TestTab => ({ id, name: id, elements });

/** A product's resync over its own save baseline, its api mocked by the caller from the mocks above. */
export function describeRoomResync({
  noun,
  useRoomResync,
  createRemoteOpJournal,
  foldRemoteOpIntoBaseline,
  sharedNamesItem,
}: RoomResyncBindings): void {
  const summary = (id: string, orderIndex: number) => ({
    id,
    [`${noun}Id`]: 'd1',
    name: id.toUpperCase(),
    orderIndex,
    updatedAt: 1,
  });

  function setUp(
    shareCode: string | null,
    names = { shown: 'Doc', saved: 'Doc' },
    itemId: string | null = 'd1',
  ) {
    let errors: Set<string> = new Set(['a', 'b']);
    let screen = [t('a'), t('gone'), t('b')];
    const lastSaved = { current: screen };
    let shownName = names.shown;
    const lastSavedName = { current: names.saved };
    const { result } = renderHook(() =>
      useRoomResync({
        [`${noun}Id`]: itemId,
        selfId: 'me',
        sessionShareCode: shareCode,
        tabsRef: { current: screen },
        loadedTabIdsRef: { current: new Set(['a']) },
        applyRemoteOp: (updater: (tabs: TestTab[]) => TestTab[]) => {
          screen = updater(screen);
        },
        lastSavedTabsRef: lastSaved,
        setTabLoadErrors: (next: Updater<Set<string>>) => {
          errors = typeof next === 'function' ? next(errors) : next;
        },
        noteChangesetSeen: () => {},
        savedRevOf: () => undefined,
        [`set${nounCapitalised(noun)}Name`]: (next: Updater<string>) => {
          shownName = typeof next === 'function' ? next(shownName) : next;
        },
        lastSavedNameRef: lastSavedName,
      }),
    );
    return {
      resync: result.current,
      screen: () => screen,
      lastSaved,
      errors: () => errors,
      name: () => shownName,
      lastSavedName,
    };
  }

  describe('useRoomResync', () => {
    it("applies the stored tab list: a peer's deleted tab goes, an added one comes, both on screen and in the baseline", async () => {
      apiLoadTabRevisioned.mockResolvedValue({ tab: { ...t('a'), name: 'A' }, rev: 3 });
      apiLoadItem.mockResolvedValue({
        id: 'd1',
        name: 'Doc',
        tabs: [summary('a', 0), summary('b', 2), summary('new', 3)],
      });
      const { resync, screen, lastSaved } = setUp(null);
      await act(() => resync());
      expect(apiLoadItem).toHaveBeenCalledWith('me', 'd1');
      expect(screen().map((x) => [x.id, x.name])).toEqual([
        ['a', 'A'],
        ['b', 'B'],
        ['new', 'NEW'],
      ]);
      expect(lastSaved.current.map((x) => x.id)).toEqual(['a', 'b', 'new']);
    });

    it("takes a peer's rename of the item, keeping a rename here that is not saved yet", async () => {
      apiLoadTabRevisioned.mockResolvedValue({ tab: t('a'), rev: 3 });
      apiLoadItem.mockResolvedValue({ id: 'd1', name: 'Renamed', tabs: [summary('a', 0)] });
      const clean = setUp(null);
      await act(() => clean.resync());
      expect(clean.name()).toBe('Renamed');
      expect(clean.lastSavedName.current).toBe('Renamed');

      const typing = setUp(null, { shown: 'Mine', saved: 'Doc' });
      await act(() => typing.resync());
      expect(typing.name()).toBe('Mine');
      // The baseline moves, so the autosave still sees 'Mine' as unsaved and writes it.
      expect(typing.lastSavedName.current).toBe('Renamed');
    });

    it('reads the list through the share link for a visitor, and reads none for a narrowed refetch', async () => {
      apiLoadItem.mockClear();
      apiLoadTabRevisioned.mockResolvedValue({ tab: t('a'), rev: 3 });
      apiLoadShared.mockResolvedValue({
        [noun]: { id: 'd1', name: 'Doc', tabs: [summary('a', 0)] },
        role: 'view',
        tabId: null,
        community: null,
      });
      const visitor = setUp('CODE');
      await act(() => visitor.resync());
      expect(apiLoadShared).toHaveBeenCalledWith(
        ...(sharedNamesItem ? ['CODE', 'me', 'd1'] : ['CODE', 'me']),
      );
      expect(visitor.screen().map((x) => x.id)).toEqual(['a']);

      apiLoadShared.mockClear();
      const narrowed = setUp('CODE');
      await act(() => narrowed.resync({ tabIds: ['a'] }));
      expect(apiLoadShared).not.toHaveBeenCalled();
      expect(narrowed.screen().map((x) => x.id)).toEqual(['a', 'gone', 'b']);
    });

    it('leaves the list alone when it cannot be read, and does nothing when nothing could be read', async () => {
      apiLoadItem.mockRejectedValue(new Error('offline'));
      apiLoadTabRevisioned.mockResolvedValue({ tab: t('a'), rev: 3 });
      const listless = setUp(null);
      await act(() => listless.resync());
      expect(listless.screen().map((x) => x.id)).toEqual(['a', 'gone', 'b']);

      apiLoadTabRevisioned.mockRejectedValue(new Error('offline'));
      const nothing = setUp(null);
      const before = nothing.screen();
      await act(() => nothing.resync());
      expect(nothing.screen()).toBe(before);
    });

    it('clears the error of a tab it read, and of no other', async () => {
      apiLoadItem.mockRejectedValue(new Error('offline'));
      apiLoadTabRevisioned.mockResolvedValue({ tab: t('a'), rev: 3 });
      const { resync, errors } = setUp(null);
      await act(() => resync());
      expect([...errors()]).toEqual(['b']);
      const cleared = errors();
      await act(() => resync());
      expect(errors()).toBe(cleared);
    });

    it('reads nothing while there is no item', async () => {
      apiLoadItem.mockClear();
      apiLoadTabRevisioned.mockClear();
      const none = setUp(null, undefined, null);
      const before = none.screen();
      await act(() => none.resync());
      expect(apiLoadItem).not.toHaveBeenCalled();
      expect(apiLoadTabRevisioned).not.toHaveBeenCalled();
      expect(none.screen()).toBe(before);
    });
  });

  // "A copy older than this editor's own save is not applied": a save from here that lands between a resync's tab fetch and
  // its apply leaves the baseline holding the edit, so the fetched pre-save copy must not replace it on screen or in the
  // baseline.
  type Box = TestElement;
  const box: Box = {
    id: 'x',
    type: 'rectangle',
    x: 0,
    y: 0,
    width: 10,
    height: 10,
  };
  const tabWith = (elements: Box[] = []): TestTab => ({ id: 'a', name: 'a', elements });

  function setUpSaving() {
    const savedRevs = new Map<string, number>();
    // An edit on screen, its save on the wire: the baseline does not hold it yet.
    let screen = [tabWith([box])];
    const lastSaved = { current: [tabWith()] };
    const journal = { current: createRemoteOpJournal() };
    const { result } = renderHook(() =>
      useRoomResync({
        [`${noun}Id`]: 'd1',
        selfId: 'me',
        sessionShareCode: null,
        tabsRef: { current: screen },
        loadedTabIdsRef: { current: new Set(['a']) },
        applyRemoteOp: (updater: (tabs: TestTab[]) => TestTab[]) => {
          screen = updater(screen);
        },
        lastSavedTabsRef: lastSaved,
        setTabLoadErrors: () => {},
        noteChangesetSeen: () => {},
        [`set${nounCapitalised(noun)}Name`]: () => {},
        lastSavedNameRef: { current: 'Doc' },
        savedRevOf: (tabId: string) => savedRevs.get(tabId),
        remoteOpJournalRef: journal,
      }),
    );
    // The save lands: the baseline moves to hold the edit, and its revision is noted.
    const saveLands = (saved = box) => {
      lastSaved.current = [tabWith([saved])];
      savedRevs.set('a', 5);
    };
    // A peer's change of the box arrives: into the baseline, and onto the screen.
    const peerChanges = (element: Box) => {
      const op = { kind: 'el', tabId: 'a', op: { kind: 'update', element } } as const;
      foldRemoteOpIntoBaseline({ tabs: lastSaved, name: { current: 'Doc' }, journal }, op);
      screen = [tabWith([element])];
    };
    const edit = (element: Box) => (screen = [tabWith([element])]);
    return {
      resync: result.current,
      screen: () => screen,
      lastSaved,
      saveLands,
      peerChanges,
      edit,
    };
  }

  const ids = (tabs: TestTab[]) => tabs.map((tab) => tab.elements.map((el) => el.id));

  describe('useRoomResync and a save from here landing mid-resync', () => {
    it('fetches the tab again and applies the copy that holds the save', async () => {
      apiLoadItem.mockResolvedValue(null);
      apiLoadTabRevisioned.mockReset();
      let answer: (loaded: { tab: TestTab; rev: number }) => void = () => {};
      apiLoadTabRevisioned
        .mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
        .mockResolvedValueOnce({ tab: tabWith([box]), rev: 5 });
      const { resync, screen, lastSaved, saveLands } = setUpSaving();
      let run!: Promise<void>;
      act(() => {
        run = resync();
      });
      saveLands();
      answer({ tab: tabWith(), rev: 4 });
      await act(() => run);
      expect(apiLoadTabRevisioned).toHaveBeenCalledTimes(2);
      expect(ids(screen())).toEqual([['x']]);
      expect(ids(lastSaved.current)).toEqual([['x']]);
    });

    it('leaves the tab as it is when the copy is still older than the save', async () => {
      apiLoadItem.mockResolvedValue(null);
      apiLoadTabRevisioned.mockReset();
      let answer: (loaded: { tab: TestTab; rev: number }) => void = () => {};
      apiLoadTabRevisioned
        .mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
        .mockResolvedValueOnce({ tab: tabWith(), rev: 4 });
      const { resync, screen, lastSaved, saveLands } = setUpSaving();
      let run!: Promise<void>;
      act(() => {
        run = resync();
      });
      saveLands();
      answer({ tab: tabWith(), rev: 4 });
      await act(() => run);
      expect(ids(screen())).toEqual([['x']]);
      expect(ids(lastSaved.current)).toEqual([['x']]);
    });

    it("keeps a change made here over a peer's that came during the first read", async () => {
      apiLoadItem.mockResolvedValue(null);
      apiLoadTabRevisioned.mockReset();
      const at = (x: number) => ({ ...box, x });
      let answer: (loaded: { tab: TestTab; rev: number }) => void = () => {};
      apiLoadTabRevisioned
        .mockImplementationOnce(() => new Promise((resolve) => (answer = resolve)))
        .mockResolvedValueOnce({ tab: tabWith([at(2)]), rev: 5 });
      const { resync, screen, lastSaved, saveLands, peerChanges, edit } = setUpSaving();
      saveLands();
      let run!: Promise<void>;
      act(() => {
        run = resync();
      });
      peerChanges(at(1));
      // Moved again here, and saved: the second read holds it, and the peer's older move is not put back over it.
      edit(at(2));
      saveLands(at(2));
      answer({ tab: tabWith([box]), rev: 4 });
      await act(() => run);
      expect(screen()[0]!.elements[0]).toMatchObject({ x: 2 });
      expect(lastSaved.current[0]!.elements[0]).toMatchObject({ x: 2 });
    });
  });
}
