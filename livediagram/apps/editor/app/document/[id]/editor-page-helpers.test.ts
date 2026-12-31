import { describeEditorPageHelpers } from '@liveworkspace/editor-suites/editor-page-helpers-suite';
import type { Tab } from '@livediagram/document';
import { describe, expect, it } from 'vitest';
import {
  mayShareDocument,
  autosaveReadOnly,
  computeTabSaveDiff,
  createTab,
  deriveTabLoadState,
  patchTab,
  placeholdersFromSummaries,
  resolveDocumentSession,
} from './editor-page-helpers';

describeEditorPageHelpers({
  noun: 'document',
  mayShareItem: mayShareDocument,
  computeTabSaveDiff,
  createTab,
  deriveTabLoadState,
  patchTab,
  placeholdersFromSummaries,
  resolveItemSession: resolveDocumentSession,
});

function tab(id: string, name = id, elements: Tab['elements'] = []): Tab {
  return { id, name, elements };
}

describe('createTab', () => {
  it('mints a tab with a fresh id, the given name, and no elements', () => {
    const t = createTab('Tab 1');
    expect(t.name).toBe('Tab 1');
    expect(t.elements).toEqual([]);
    expect(typeof t.id).toBe('string');
    expect(t.id.length).toBeGreaterThan(0);
  });
});

describe('placeholdersFromSummaries', () => {
  // A fresh load (liveworkspace/docs/specs/004-index/connected-tabs.md "A tab's own name"): a renamed connected tab
  // names its file from the first paint, before its body loads.
  it("carries a renamed connected tab's file name from its summary", () => {
    const connection = { id: 'cn_abcdefghijklmnopqrstuvwx', app: 'livedesign', itemId: 'd1' };
    const [renamed, following] = placeholdersFromSummaries([
      { id: 'a', name: 'Roadmap', connection, targetName: 'Launch plan' },
      { id: 'b', name: 'Screens', connection },
    ]);
    expect(renamed).toMatchObject({ name: 'Roadmap', targetName: 'Launch plan', connection });
    expect('targetName' in following!).toBe(false);
  });
  it("carries a connected tab's connection, so it shows as one from the first paint", () => {
    const connection = { id: 'cn_abcdefghijklmnopqrstuvwx', app: 'livedesign', itemId: 'd1' };
    const [plain, connected] = placeholdersFromSummaries([
      { id: 'a', name: 'Overview' },
      { id: 'b', name: 'Screens', connection },
    ]);
    expect('connection' in plain!).toBe(false);
    expect((connected as { connection?: unknown }).connection).toEqual(connection);
  });
  it('materialises a fresh Tab 1 when the API returns zero summaries (never empty)', () => {
    // An empty tabs array makes activeTab undefined and crashes the
    // editor on first elements read, so this guard is load-bearing.
    const out = placeholdersFromSummaries([]);
    expect(out).toHaveLength(1);
    expect(out[0]!.name).toBe('Tab 1');
    expect(out[0]!.elements).toEqual([]);
  });
});

describe('computeTabSaveDiff (autosave decision kernel)', () => {
  it('still persists an unloaded tab that actually carries elements (peer-delivered content)', () => {
    // The guard keys on "do we have authoritative content?", not merely
    // "is it in the loaded set" — a tab a realtime peer handed us has real
    // elements and must still save even before our own fetch records it.
    const a = tab('a');
    const peer = tab('p', 'p', [
      {
        id: 'e',
        type: 'shape',
        shape: 'square',
        x: 0,
        y: 0,
        width: 1,
        height: 1,
      },
    ]);
    const peerEdited = { ...peer, name: 'p (edited)' };
    const diff = computeTabSaveDiff([a, peer], [a, peerEdited], 'Doc', 'Doc', new Set(['a']));
    expect(diff.changedTabs.map((t) => t.id)).toEqual(['p']);
  });
});

describe('deriveTabLoadState', () => {
  const base = {
    hydrated: true,
    hasDocument: true,
    loaded: false,
    errored: false,
    elementsLength: 0,
    templateChosen: false,
  };
  // The warm open (offline-mode.md "Warm open of a cloud document"): before hydration, a tab the copy kept no body for
  // shows the tab loader, never a blank canvas.
  it('loads a tab without a body while the warm open shows, and leaves the painted tab ready', () => {
    expect(deriveTabLoadState({ ...base, hydrated: false, warmWithoutBody: true })).toBe('loading');
    expect(deriveTabLoadState({ ...base, hydrated: false, warmWithoutBody: false })).toBe('ready');
    // Once the load has caught up, the tab's own load state rules.
    expect(deriveTabLoadState({ ...base, loaded: true, warmWithoutBody: true })).toBe('ready');
  });
});

// docs/specs/007-editor/load-recovery.md "Offline": a failed load once saved the editor's empty default
// tab into the real document when the connection came back.
describe('autosaveReadOnly', () => {
  it('writes only a document that loaded and can be edited', () => {
    expect(autosaveReadOnly({ canEdit: true, loadError: false, documentNotFound: false })).toBe(
      false,
    );
    expect(autosaveReadOnly({ canEdit: false, loadError: false, documentNotFound: false })).toBe(
      true,
    );
    expect(autosaveReadOnly({ canEdit: true, loadError: true, documentNotFound: false })).toBe(
      true,
    );
    expect(autosaveReadOnly({ canEdit: true, loadError: false, documentNotFound: true })).toBe(
      true,
    );
  });
});
