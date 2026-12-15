// @vitest-environment jsdom

// The tab bar's Connect a File (liveworkspace/docs/specs/004-index/connected-tabs.md "From the tab bar"): offered only
// where connecting can work, an Editor's session that may change the tabs (never a Participant's or a Viewer's, a
// tab-scoped link's, an embed's, a workbench's, a guest's or an Offline canvas's). A press counts and opens the dialog;
// a file connected there is added at the end of the bar, giving no empty tab way, and the start screen's own entry
// opens the same wizard and still gives way to it.
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
} from '@testing-library/react';
import { isValidElement, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const { state } = vi.hoisted(() => ({
  state: { ctx: null as Record<string, unknown> | null, offline: false },
}));
vi.mock('@/app/document/[id]/EditorContext', () => ({
  useOptionalEditorContext: () => state.ctx,
}));
vi.mock('@/hooks/persistence/useIsOfflineDocument', () => ({
  useIsOfflineDocument: () => state.offline,
}));
vi.mock('@/lib/telemetry', () => ({ track: vi.fn() }));
vi.mock('@liveworkspace/workbench/lib/clamp-to-viewport', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@liveworkspace/workbench/lib/clamp-to-viewport')>()),
  clampToViewport: () => ({ x: 0, y: 0 }),
}));

import { track } from '@/lib/telemetry';
import { tabBarProps } from '@/components/chrome/TabBar.test-props';
import { TabBarWithConnect, useTabBarConnect } from './TabBar';
import { useConnectStart } from '@/components/connect/useConnectStart';
import {
  ConnectFileDialog,
  type ConnectFileDialogProps,
} from '@liveworkspace/workbench/components/connect/ConnectFileDialog';

const connectedTabs = {
  connected: new Map(),
  grant: vi.fn(),
  addConnectedTab: vi.fn().mockResolvedValue(undefined),
  showConnected: vi.fn(),
  goTo: vi.fn(),
};

// An Editor on their own canvas, on the server, unless a test says otherwise.
const editor = (over: Record<string, unknown> = {}) => ({
  accountUserId: 'user-1',
  documentId: 'doc-1',
  isStructureReadOnly: false,
  embedMode: false,
  workbench: null,
  sessionShareCode: null,
  connectedTabs,
  activeTab: { id: 't2' },
  tabs: [{ id: 't1' }, { id: 't2' }],
  ...over,
});

beforeEach(() => {
  state.ctx = editor();
  state.offline = false;
  vi.mocked(track).mockClear();
  connectedTabs.addConnectedTab.mockClear();
});
afterEach(cleanup);

const hook = () => renderHook(() => useTabBarConnect());

describe('Connect a File on the tab bar', () => {
  it('is offered to an Editor, and a press counts and opens the dialog', () => {
    const { result } = hook();
    expect(result.current.dialog).toBeNull();
    act(() => result.current.open!());
    expect(track).toHaveBeenCalledWith('Tab', 'Opened', 'ConnectButton');
    const dialog = result.current.dialog as ReactElement<{
      addTab: (made: unknown, tabId: string) => Promise<void>;
      onClose: () => void;
      hostKind: string;
      hostManaged: boolean;
    }>;
    expect(isValidElement(dialog)).toBe(true);
    expect(dialog.props).toMatchObject({ hostKind: 'canvas', hostManaged: true });
    const { newTabId, onOpenExplorer } = dialog.props as unknown as {
      newTabId: () => string;
      onOpenExplorer: () => void;
    };
    expect(newTabId()).toMatch(/^[0-9a-f-]{36}$/);
    const assign = vi.fn();
    vi.stubGlobal('location', { origin: 'https://example.test', assign });
    onOpenExplorer();
    expect(assign).toHaveBeenCalledWith('https://example.test/explorer');
    vi.unstubAllGlobals();
    // Added at the end of the bar: no empty start tab gives way.
    void dialog.props.addTab({ name: 'Launch plan' }, 'new-tab');
    expect(connectedTabs.addConnectedTab).toHaveBeenCalledWith({ name: 'Launch plan' }, 'new-tab');
    act(() => dialog.props.onClose());
    expect(result.current.dialog).toBeNull();
  });

  it.each([
    ['a Participant or a Viewer (the tabs read-only)', { isStructureReadOnly: true }],
    ['a guest', { accountUserId: null }],
    ['a canvas not yet saved', { documentId: null }],
    ['an embed', { embedMode: true }],
    ['a workbench frame', { workbench: { shareCode: null } }],
  ])('is not offered to %s', (_who, over) => {
    state.ctx = editor(over);
    const { result } = hook();
    expect(result.current.open).toBeUndefined();
    expect(result.current.dialog).toBeNull();
  });

  it('is not offered on an Offline canvas, or outside the editor', () => {
    state.offline = true;
    expect(hook().result.current.open).toBeUndefined();
    state.offline = false;
    state.ctx = null;
    expect(hook().result.current.open).toBeUndefined();
  });

  it("asks the both-ways question only of who manages the canvas's links", () => {
    state.ctx = editor({ sessionShareCode: 'abc' });
    const { result } = hook();
    act(() => result.current.open!());
    expect(
      (result.current.dialog as ReactElement<{ hostManaged: boolean }>).props.hostManaged,
    ).toBe(false);
  });

  it('draws the button in the tab bar for an Editor, and none for a Viewer', () => {
    render(<TabBarWithConnect {...tabBarProps({})} />);
    expect(screen.getByRole('button', { name: 'Connect a File' })).toBeTruthy();
    cleanup();
    state.ctx = editor({ isStructureReadOnly: true });
    render(<TabBarWithConnect {...tabBarProps({ readOnly: true })} />);
    expect(screen.queryByRole('button', { name: 'Connect a File' })).toBeNull();
  });
});

describe('Connect File on the start screen (Work Tracker 1842)', () => {
  // The start's entry opens the same wizard as the tab bar's, so a phone (whose bar is tight) reaches it from an empty
  // tab too; the empty start tab gives way to the connected tab, unless it is the only one.
  const startDialog = () => {
    const { result } = renderHook(() => useConnectStart());
    act(() => result.current!.open());
    return result.current!.dialog as ReactElement<ConnectFileDialogProps>;
  };

  it('opens the wizard, uncounted, and gives way to the empty start tab it was opened on', () => {
    const dialog = startDialog();
    expect(isValidElement(dialog)).toBe(true);
    expect(track).not.toHaveBeenCalled();
    void dialog.props.addTab({ name: 'x' } as never, 'n');
    expect(connectedTabs.addConnectedTab).toHaveBeenCalledWith({ name: 'x' }, 'n', 't2');
  });

  it('adds beside the only tab, giving none way', () => {
    state.ctx = editor({ tabs: [{ id: 't2' }] });
    void startDialog().props.addTab({ name: 'x' } as never, 'n');
    expect(connectedTabs.addConnectedTab).toHaveBeenLastCalledWith({ name: 'x' }, 'n');
  });

  it('is not offered where connecting cannot work', () => {
    state.ctx = editor({ isStructureReadOnly: true });
    expect(renderHook(() => useConnectStart()).result.current).toBeUndefined();
  });

  it('draws the wizard from the start, made there, opened at once', async () => {
    const dialog = startDialog();
    render(
      <ConnectFileDialog
        {...dialog.props}
        client={{
          listItems: vi.fn().mockResolvedValue({ items: [], nextCursor: null }),
          makeConnection: vi.fn(),
          makeBeside: vi.fn(),
          takeBackConnection: vi.fn(),
          deleteItem: vi.fn(),
        }}
      />,
    );
    expect(await screen.findByRole('button', { name: 'Create Something New' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Connect an Existing File' })).toBeTruthy();
  });
});

describe("Connect File's wizard from the tab bar (Work Tracker 1814)", () => {
  it('creates a new Slide Deck beside it, named after it, and connects it as a tab here', async () => {
    state.ctx = editor({ documentName: 'Checkout Flow' });
    const { result } = hook();
    act(() => result.current.open!());
    const dialog = result.current.dialog as ReactElement<ConnectFileDialogProps>;
    const made = {
      connection: { id: 'cn_abcdefghijklmnopqrstuvwx', app: 'livedocuments', itemId: 'new-1' },
      name: 'Checkout Flow Deck',
      level: 'edit',
      reverse: { state: 'made', tabId: 'back-1' },
    } as const;
    const client = {
      listItems: vi.fn().mockResolvedValue({ items: [], nextCursor: null }),
      makeConnection: vi.fn(),
      makeBeside: vi.fn().mockResolvedValue(made),
      takeBackConnection: vi.fn(),
      deleteItem: vi.fn(),
    };
    render(
      <ConnectFileDialog
        {...dialog.props}
        grant={() => Promise.resolve('grant')}
        client={client}
      />,
    );
    const create = screen.getByRole('button', { name: 'Create Something New' });
    expect(create.textContent).toContain('Suggested: Plan');
    fireEvent.click(create);
    fireEvent.click(await screen.findByRole('button', { name: /^Slide Deck, / }));
    const name = await screen.findByRole<HTMLInputElement>('textbox', { name: 'Name' });
    expect(name.value).toBe('Checkout Flow Deck');
    fireEvent.click(screen.getByRole('button', { name: 'Create Slide Deck' }));
    await waitFor(() => expect(connectedTabs.showConnected).toHaveBeenCalled());
    expect(client.makeBeside).toHaveBeenCalledWith(
      'doc-1',
      expect.objectContaining({ kind: 'slide-deck', name: 'Checkout Flow Deck', both: true }),
      'grant',
    );
    const tabId = vi.mocked(connectedTabs.addConnectedTab).mock.calls.at(-1)![1];
    expect(connectedTabs.addConnectedTab).toHaveBeenLastCalledWith(made, tabId);
    expect(connectedTabs.showConnected).toHaveBeenCalledWith(tabId, made);
  });
});
