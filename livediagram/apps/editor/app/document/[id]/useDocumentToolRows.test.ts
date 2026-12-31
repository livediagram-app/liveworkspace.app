// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// The canvas tools' rows and each one's share-role gate (useDocumentToolRows.ts): Trace for all in the app's chrome,
// Draw with AI an Editor's or one not signed in, Find & Replace for all (Replace an Editor's), Diagram Check an Editor
// of the whole canvas in Diagram mode.

const calls = vi.hoisted(() => ({
  trace: [] as unknown[],
  aiDraw: [] as unknown[],
  find: [] as unknown[],
  check: [] as unknown[],
  github: [] as { offered: boolean; ownerId: string; documentId: string | null }[],
  ctx: {} as Record<string, unknown>,
}));
vi.mock('@/components/trace/useTraceTool', () => ({
  useTraceTool: (p: unknown) => calls.trace.push(p),
}));
vi.mock('@/components/ai-draw/useAiDrawTool', () => ({
  useAiDrawTool: (p: unknown) => calls.aiDraw.push(p),
}));
vi.mock('@/components/find-replace/useFindReplaceTool', () => ({
  useFindReplaceTool: (p: unknown) => calls.find.push(p),
}));
vi.mock('@/components/diagram-check/useDiagramCheckTool', () => ({
  useDiagramCheckTool: (p: unknown) => calls.check.push(p),
}));
vi.mock('@/components/github/useGithubTool', () => ({
  useGithubTool: (p: (typeof calls.github)[number]) => calls.github.push(p),
}));
vi.mock('./EditorContext', () => ({ useEditorContext: () => calls.ctx }));

import { useDocumentToolRows } from './useDocumentToolRows';

const syncToCloud = vi.fn();
const TAB = { id: 't1' };
function ctx(over: Record<string, unknown> = {}) {
  return {
    appChrome: true,
    documentId: 'd1',
    accountUserId: 'user_1',
    selfParticipant: { id: 'user_1' },
    workbench: null,
    sessionCommunity: null,
    isReadOnly: false,
    activeTab: TAB,
    can: { level: 'edit' },
    sessionTabScope: null,
    syncToCloud,
    shortcutsEnabled: true,
    slideDeck: { presentingAt: null },
    editorMode: { mode: 'diagram' },
    ...over,
  };
}
const run = (over: Record<string, unknown> = {}, offline = false) => {
  calls.ctx = ctx(over);
  renderHook(() => useDocumentToolRows(offline));
};

beforeEach(() => {
  calls.trace.length = 0;
  calls.aiDraw.length = 0;
  calls.find.length = 0;
  calls.check.length = 0;
  calls.github.length = 0;
});

describe('useDocumentToolRows', () => {
  it('offers GitHub to a signed-in person, whatever their role, and no guest, embed, workbench or Community visit', () => {
    const offered = (over: Record<string, unknown> = {}) => {
      run(over);
      return calls.github.at(-1)!.offered;
    };
    expect(offered()).toBe(true);
    expect(offered({ isReadOnly: true, can: { level: 'view' } })).toBe(true);
    expect(offered({ accountUserId: null })).toBe(false);
    expect(offered({ appChrome: false })).toBe(false);
    expect(offered({ workbench: {} })).toBe(false);
    expect(offered({ sessionCommunity: { slug: 'x' } })).toBe(false);
  });
  it('comes back from GitHub to a diagram on the server only', () => {
    run();
    expect(calls.github.at(-1)).toMatchObject({ ownerId: 'user_1', documentId: 'd1' });
    run({}, true);
    expect(calls.github.at(-1)!.documentId).toBeNull();
  });
  it('offers an Editor every tool, Replace included', () => {
    run();
    expect(calls.trace.at(-1)).toEqual({ offered: true });
    expect(calls.aiDraw.at(-1)).toEqual({ offered: true, signedIn: true, sync: null });
    expect(calls.find.at(-1)).toEqual({
      offered: true,
      canReplace: true,
      shortcuts: true,
      presenting: false,
    });
    expect(calls.check.at(-1)).toEqual({ offered: true, tab: TAB });
  });

  it('gives a Viewer or Participant Trace and Find & Replace find-only', () => {
    for (const level of ['view', 'participate']) {
      run({ can: { level } });
      expect(calls.trace.at(-1)).toEqual({ offered: true });
      expect(calls.aiDraw.at(-1)).toMatchObject({ offered: false });
      expect(calls.find.at(-1)).toMatchObject({ offered: true, canReplace: false });
      expect(calls.check.at(-1)).toMatchObject({ offered: false });
    }
  });

  it('gives a read-only Editor and the Community find-only', () => {
    run({ isReadOnly: true });
    expect(calls.find.at(-1)).toMatchObject({ canReplace: false });
    run({ sessionCommunity: { ownDocumentId: null } });
    expect(calls.find.at(-1)).toMatchObject({ offered: true, canReplace: false });
    expect(calls.aiDraw.at(-1)).toMatchObject({ offered: false });
  });

  it('offers nothing in an embed', () => {
    run({ appChrome: false });
    expect(calls.trace.at(-1)).toEqual({ offered: false });
    expect(calls.aiDraw.at(-1)).toMatchObject({ offered: false });
    expect(calls.find.at(-1)).toMatchObject({ offered: false });
    expect(calls.check.at(-1)).toMatchObject({ offered: false });
  });

  it('passes the keyboard switch and a presenting deck to Find & Replace', () => {
    run({ shortcutsEnabled: false, slideDeck: { presentingAt: 0 } });
    expect(calls.find.at(-1)).toMatchObject({ shortcuts: false, presenting: true });
  });

  it('offers Draw with AI to someone not signed in, syncing an offline document', () => {
    run({ accountUserId: null, can: { level: 'view' } }, true);
    expect(calls.aiDraw.at(-1)).toEqual({ offered: true, signedIn: false, sync: syncToCloud });
  });

  it('keeps Diagram Check and Draw with AI off a one-tab link, and Diagram Check to Diagram mode', () => {
    run({ sessionTabScope: 't1' });
    expect(calls.aiDraw.at(-1)).toMatchObject({ offered: false });
    expect(calls.check.at(-1)).toMatchObject({ offered: false });
    run({ editorMode: { mode: 'draw' } });
    expect(calls.check.at(-1)).toMatchObject({ offered: false });
    run({ documentId: null });
    expect(calls.check.at(-1)).toMatchObject({ offered: false });
    expect(calls.aiDraw.at(-1)).toMatchObject({ offered: false });
  });
});
