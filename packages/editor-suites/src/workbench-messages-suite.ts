import { createRevealStore } from '@liveworkspace/workbench/lib/changeset-reveals';
import { createSelectionStore } from '@liveworkspace/workbench/lib/selection-store';
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type Mock } from 'vitest';
import { nounCapitalised, type Bound, type TestTab } from './bindings';

// The editor's workbench messages (docs/specs/013-workspace/blueprints/workbench-embeds.md "Workbench
// messages"): ready once, tab on each later change, the selection after it settles (only when its
// text changed), reveal, theme.

const setAppearanceOverride: Mock = vi.fn();
export const uiMock = (): object => ({ setAppearanceOverride });

type Message = { type: string; reference?: string; [field: string]: unknown };
type Session = object;

export type WorkbenchMessagesBindings = {
  noun: string;
  /** The product, as its messages are named after it (`livediagram:ready`). */
  app: string;
  useWorkbenchMessages: Bound<[options: object], void>;
  WORKBENCH_SELECTION_SETTLE_MS: number;
  /** Whether a reveal is outlined too. */
  outlines: boolean;
};

/** What a product's editor tells the workbench it is framed in, and does as the workbench asks. */
export function describeWorkbenchMessages({
  noun,
  app,
  useWorkbenchMessages,
  WORKBENCH_SELECTION_SETTLE_MS,
  outlines,
}: WorkbenchMessagesBindings): void {
  const shape = (id: string, label?: string) => ({
    id,
    type: 'shape',
    shape: 'square',
    x: 0,
    y: 0,
    width: 10,
    height: 10,
    label,
  });

  const TABS: TestTab[] = [
    {
      id: 'tab-a',
      name: 'Wireframe',
      elements: [shape('el-play', 'Play'), shape('el-grid', 'Grid')],
    },
    { id: 'tab-b', name: 'Flow', elements: [shape('el-x')] },
  ];

  function fakeSession() {
    const listeners = new Set<(m: Message) => void>();
    const sent: Message[] = [];
    const session = {
      port: {
        origin: 'https://127.0.0.1:5175',
        send: (m: Message) => sent.push(m),
        subscribe: (l: (m: Message) => void) => {
          listeners.add(l);
          return () => listeners.delete(l);
        },
        close: () => {},
      },
    };
    const deliver = (m: Message) => listeners.forEach((l) => l(m));
    return { session, sent, deliver, listeners };
  }

  type Props = {
    workbench: Session | null;
    hydrated: boolean;
    failed?: boolean;
    activeId: string;
    itemName: string;
  };

  function mount(initial: Partial<Props> & { workbench: Session | null }) {
    const selection = createSelectionStore();
    const reveals = outlines ? createRevealStore() : null;
    const revealInView = vi.fn();
    const revOf = vi.fn((tabId: string) => (tabId === 'tab-a' ? 41 : 3));
    const hook = renderHook(
      (p: Props) =>
        useWorkbenchMessages({
          workbench: p.workbench,
          hydrated: p.hydrated,
          failed: p.failed ?? false,
          [`${noun}Id`]: 'doc-1',
          [`${noun}Name`]: p.itemName,
          tabs: TABS,
          activeId: p.activeId,
          sessionRole: 'edit',
          selection,
          revOf,
          revealInView,
          ...(reveals && { reveals, selfColor: '#0ea5e9' }),
        }),
      {
        initialProps: { hydrated: true, activeId: 'tab-a', itemName: 'Home screen', ...initial },
      },
    );
    return { ...hook, selection, reveals, revealInView };
  }

  const settle = () =>
    act(() => {
      vi.advanceTimersByTime(WORKBENCH_SELECTION_SETTLE_MS);
    });
  const ofType = (sent: Message[], type: string) => sent.filter((m) => m.type === type);

  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.useFakeTimers();
    setAppearanceOverride.mockClear();
    warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  describe('useWorkbenchMessages', () => {
    it('does nothing outside a workbench', () => {
      const { selection } = mount({ workbench: null });
      act(() => selection.setSelectedId('el-play'));
      settle();
      expect(setAppearanceOverride).not.toHaveBeenCalled();
    });

    it('says nothing when the load failed, so the host shows no tab of it', () => {
      const { session, sent } = fakeSession();
      const { selection } = mount({ workbench: session, hydrated: true, failed: true });
      act(() => selection.setSelectedId('el-play'));
      settle();
      expect(sent).toEqual([]);
    });

    it('sends ready once, after hydration, with the item, tab and role', () => {
      const { session, sent } = fakeSession();
      const { rerender } = mount({ workbench: session, hydrated: false });
      expect(sent).toEqual([]);

      rerender({
        workbench: session,
        hydrated: true,
        activeId: 'tab-a',
        itemName: 'Home screen',
      });
      rerender({ workbench: session, hydrated: true, activeId: 'tab-a', itemName: 'Renamed' });

      expect(ofType(sent, `${app}:ready`)).toEqual([
        {
          type: `${app}:ready`,
          v: 1,
          [`${noun}Id`]: 'doc-1',
          [`${noun}Name`]: 'Home screen',
          tabId: 'tab-a',
          tabName: 'Wireframe',
          role: 'edit',
        },
      ]);
    });

    it('sends the whole tab once the first selection settles', () => {
      const { session, sent } = fakeSession();
      mount({ workbench: session });
      settle();

      const [selection] = ofType(sent, `${app}:selection`);
      expect(selection).toMatchObject({
        [`${noun}Id`]: 'doc-1',
        tabId: 'tab-a',
        rev: 41,
        count: 0,
      });
      expect(selection!.reference).toMatch(/\nwhole tab$/);
    });

    it('sends a selection only once it has settled, as one message per gesture', () => {
      const { session, sent } = fakeSession();
      const { selection } = mount({ workbench: session });
      settle();
      sent.length = 0;

      act(() => selection.setSelectedId('el-play'));
      act(() => {
        vi.advanceTimersByTime(WORKBENCH_SELECTION_SETTLE_MS - 1);
      });
      act(() => selection.setMultiSelectedIds(new Set(['el-play', 'el-grid'])));
      act(() => {
        vi.advanceTimersByTime(WORKBENCH_SELECTION_SETTLE_MS - 1);
      });
      expect(sent).toEqual([]);
      settle();

      expect(sent).toHaveLength(1);
      expect(sent[0]).toMatchObject({ type: `${app}:selection`, count: 2, rev: 41 });
      expect(sent[0]!.reference).toContain('"Play"');
    });

    it('never sends an unchanged selection again', () => {
      const { session, sent } = fakeSession();
      const { selection } = mount({ workbench: session });
      act(() => selection.setSelectedId('el-play'));
      settle();
      act(() => selection.setSelectedId(null));
      act(() => selection.setSelectedId('el-play'));
      settle();

      expect(ofType(sent, `${app}:selection`)).toHaveLength(1);
    });

    it('sends the tab on every later change, then its selection after the settle', () => {
      const { session, sent } = fakeSession();
      const { rerender } = mount({ workbench: session });
      settle();
      sent.length = 0;

      rerender({
        workbench: session,
        hydrated: true,
        activeId: 'tab-b',
        itemName: 'Home screen',
      });
      expect(sent).toEqual([{ type: `${app}:tab`, v: 1, tabId: 'tab-b', tabName: 'Flow' }]);
      settle();

      expect(sent[1]).toMatchObject({ type: `${app}:selection`, tabId: 'tab-b', rev: 3 });
    });

    it('starts the frame on the system scheme, then follows the workbench’s theme', () => {
      const { session, deliver } = fakeSession();
      mount({ workbench: session });
      expect(setAppearanceOverride).toHaveBeenLastCalledWith('system');

      act(() => deliver({ type: `${app}:theme`, v: 1, colourScheme: 'dark' }));

      expect(setAppearanceOverride).toHaveBeenLastCalledWith('dark');
    });

    it('reveals the refs it can find on the active tab, outlined in the person’s colour where the editor outlines', () => {
      const { session, deliver } = fakeSession();
      const { revealInView, reveals } = mount({ workbench: session });
      const added = reveals && vi.spyOn(reveals, 'add');

      act(() =>
        deliver({ type: `${app}:reveal`, v: 1, refs: ['el-play', 'el-grid', 'el-x', 'zz'] }),
      );

      expect(revealInView).toHaveBeenCalledWith('tab-a', ['el-play', 'el-grid']);
      if (added)
        expect(added).toHaveBeenCalledWith(
          expect.objectContaining({
            tabId: 'tab-a',
            ids: ['el-play', 'el-grid'],
            color: '#0ea5e9',
          }),
        );
      expect(warn).toHaveBeenCalledWith('[workbench] reveal-missed', { count: 2 });
    });

    it('reveals nothing, and says so, when no ref is on the tab', () => {
      const { session, deliver } = fakeSession();
      const { revealInView } = mount({ workbench: session });

      act(() => deliver({ type: `${app}:reveal`, v: 1, refs: ['el-x'] }));

      expect(revealInView).not.toHaveBeenCalled();
      expect(warn).toHaveBeenCalledWith('[workbench] reveal-missed', { count: 1 });
    });

    it('reveals an element named twice once, and misses nothing', () => {
      const { session, deliver } = fakeSession();
      const { revealInView } = mount({ workbench: session });

      act(() => deliver({ type: `${app}:reveal`, v: 1, refs: ['el-play', 'el-play'] }));

      expect(revealInView).toHaveBeenCalledWith('tab-a', ['el-play']);
      expect(warn).not.toHaveBeenCalled();
    });

    it('sends nothing while the active tab is not among the tabs', () => {
      const { session, sent, deliver } = fakeSession();
      const { revealInView, selection } = mount({ workbench: session, activeId: 'tab-gone' });
      act(() => selection.setSelectedId('el-play'));
      settle();
      act(() => deliver({ type: `${app}:reveal`, v: 1, refs: ['el-play'] }));

      expect(sent).toEqual([]);
      expect(revealInView).not.toHaveBeenCalled();
    });

    it('skips an ambiguous ref', () => {
      const { session, deliver } = fakeSession();
      const { revealInView } = mount({ workbench: session });

      act(() => deliver({ type: `${app}:reveal`, v: 1, refs: ['el-', 'el-play'] }));

      expect(revealInView).toHaveBeenCalledWith('tab-a', ['el-play']);
    });

    it('leaves the messages the page handles alone, and stops listening on unmount', () => {
      const { session, deliver, listeners } = fakeSession();
      const { revealInView, unmount } = mount({ workbench: session });

      act(() => deliver({ type: `${app}:ticket`, v: 1, ticket: 'A'.repeat(22) }));
      unmount();

      expect(revealInView).not.toHaveBeenCalled();
      expect(listeners.size).toBe(0);
    });
  });

  describe('useWorkbenchMessages in a workspace frame', () => {
    function framed() {
      const base = fakeSession();
      const reportPlace = vi.fn();
      const session = {
        ...base.session,
        frame: {
          back: vi.fn(),
          backTitle: 'Home',
          [`report${nounCapitalised(noun)}Place`]: reportPlace,
        },
      };
      return { ...base, session, reportPlace };
    }

    it('reports its item as the frame’s place instead of ready, on every tab change and rename', () => {
      const { session, sent, reportPlace } = framed();
      const { rerender } = mount({ workbench: session });

      expect(ofType(sent, `${app}:ready`)).toEqual([]);
      expect(reportPlace).toHaveBeenLastCalledWith({
        [`${noun}Id`]: 'doc-1',
        [`${noun}Name`]: 'Home screen',
        tabId: 'tab-a',
        tabName: 'Wireframe',
        role: 'edit',
      });

      rerender({
        workbench: session,
        hydrated: true,
        activeId: 'tab-b',
        itemName: 'Home screen',
      });
      expect(ofType(sent, `${app}:tab`)).toEqual([
        { type: `${app}:tab`, v: 1, tabId: 'tab-b', tabName: 'Flow' },
      ]);
      expect(reportPlace).toHaveBeenLastCalledWith(
        expect.objectContaining({ tabId: 'tab-b', tabName: 'Flow' }),
      );

      rerender({ workbench: session, hydrated: true, activeId: 'tab-b', itemName: 'Menu' });
      expect(reportPlace).toHaveBeenLastCalledWith(
        expect.objectContaining({ [`${noun}Name`]: 'Menu' }),
      );
    });

    it('leaves the scheme to the frame', () => {
      const { session, deliver } = framed();
      mount({ workbench: session });

      deliver({ type: `${app}:theme`, v: 1, colourScheme: 'dark' });

      expect(setAppearanceOverride).not.toHaveBeenCalled();
    });
  });
}
