// A chrome.* stand-in for the tests: storage in memory, listeners collected, calls recorded.
import { configure } from '@testing-library/dom';
import { vi } from 'vitest';
import { forgetCached } from '../shared/cached';

// A find waits one second. Under coverage the first draw of a page can take longer than that on a busy CI runner (the
// new tab's did, on main), so there it waits ten, inside the 30 the shared config gives the test (docs/ci.md "Speed
// budgets"). It still ends the moment the text is there.
if (process.env.LIVEWORKSPACE_COVERAGE) configure({ asyncUtilTimeout: 10_000 });

type Listener = (...args: unknown[]) => unknown;

export function event() {
  const listeners = new Set<Listener>();
  return {
    addListener: (l: Listener) => listeners.add(l),
    removeListener: (l: Listener) => listeners.delete(l),
    hasListener: (l: Listener) => listeners.has(l),
    fire: (...args: unknown[]) => [...listeners].map((l) => l(...args)),
    listeners,
  };
}

function area(name: string, changed: ReturnType<typeof event>) {
  let data: Record<string, unknown> = {};
  return {
    get: vi.fn(async (keys?: string | string[] | null) => {
      if (keys == null) return { ...data };
      const list = Array.isArray(keys) ? keys : [keys];
      return Object.fromEntries(
        list.filter((k) => k in data).map((k) => [k, structuredClone(data[k])]),
      );
    }),
    set: vi.fn(async (items: Record<string, unknown>) => {
      const changes: Record<string, { oldValue?: unknown; newValue?: unknown }> = {};
      for (const [k, v] of Object.entries(items)) {
        changes[k] = { oldValue: data[k], newValue: structuredClone(v) };
        data[k] = structuredClone(v);
      }
      changed.fire(changes, name);
    }),
    remove: vi.fn(async (keys: string | string[]) => {
      for (const k of Array.isArray(keys) ? keys : [keys]) delete data[k];
    }),
    clear: vi.fn(async () => {
      data = {};
    }),
  };
}

export function resetChrome() {
  // Kept answers (ui/hooks useLoad cache) never cross tests.
  globalThis.localStorage?.clear();
  const changed = event();
  const chromeStub = {
    runtime: {
      id: 'test-extension',
      sendMessage: vi.fn(),
      onMessage: event(),
      onMessageExternal: event(),
      getManifest: () => ({ version: '1.2.3' }),
      onConnect: event(),
      onInstalled: event(),
      onStartup: event(),
      connect: vi.fn(),
      openOptionsPage: vi.fn(),
      reload: vi.fn(),
      getURL: (p: string) => `chrome-extension://test-extension/${p}`,
      lastError: undefined,
    },
    storage: {
      session: area('session', changed),
      sync: area('sync', changed),
      local: area('local', changed),
      onChanged: changed,
    },
    tabs: {
      create: vi.fn(async (o: object) => ({ id: 9, ...o })),
      query: vi.fn(async () => []),
      sendMessage: vi.fn(),
      captureVisibleTab: vi.fn(),
      getCurrent: vi.fn(async () => ({ id: 31 })),
      remove: vi.fn(async () => undefined),
      onUpdated: event(),
      onActivated: event(),
    },
    windows: {
      create: vi.fn(async (o: object) => ({ id: 77, ...o })),
      getLastFocused: vi.fn(async () => ({ left: 0, top: 0, width: 1400 })),
      getCurrent: vi.fn(async () => ({ id: 5 })),
      onRemoved: event(),
      onFocusChanged: event(),
    },
    sidePanel: {
      open: vi.fn(async () => undefined),
      setPanelBehavior: vi.fn(async () => undefined),
    },
    scripting: {
      executeScript: vi.fn(async () => [{ result: false }]),
      registerContentScripts: vi.fn(),
      unregisterContentScripts: vi.fn(),
      getRegisteredContentScripts: vi.fn(async () => []),
    },
    permissions: {
      contains: vi.fn(async () => false),
      request: vi.fn(async () => true),
      remove: vi.fn(async () => true),
      onAdded: event(),
      onRemoved: event(),
    },
    action: {
      setBadgeText: vi.fn(),
      setBadgeBackgroundColor: vi.fn(),
      setBadgeTextColor: vi.fn(),
      setTitle: vi.fn(),
      openPopup: vi.fn(),
    },
    alarms: { create: vi.fn(), onAlarm: event() },
    notifications: {
      create: vi.fn(),
      clear: vi.fn(async () => true),
      getAll: vi.fn(async (): Promise<Record<string, true>> => ({})),
      onClicked: event(),
      onButtonClicked: event(),
    },
    contextMenus: {
      create: vi.fn(),
      removeAll: vi.fn((cb?: () => void) => cb?.()),
      onClicked: event(),
    },
    // The page that clears the kept lists, which share this test's localStorage.
    offscreen: {
      createDocument: vi.fn(async (_page: { url: string; reasons: string[] }) => forgetCached()),
      closeDocument: vi.fn(async () => undefined),
    },
    commands: { onCommand: event() },
    search: { query: vi.fn() },
  };
  (globalThis as unknown as { chrome: typeof chromeStub }).chrome = chromeStub;
  return chromeStub;
}

resetChrome();
