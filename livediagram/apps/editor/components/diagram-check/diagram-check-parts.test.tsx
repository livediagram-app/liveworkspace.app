// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Element, Tab } from '@livediagram/document';

// Diagram Check's other parts (docs/specs/008-canvas/diagram-check.md "Where it sits", "The count", "Alt text",
// "Share roles"): the Tools row and its count of problems only, the panel's actions on the open editor, and Write
// with AI's request with the picture scaled as a JPEG.

const api = vi.hoisted(() => ({ fetch: vi.fn(), blob: vi.fn() }));
vi.mock('@/lib/api/core', async (load) => ({
  ...(await load<Record<string, unknown>>()),
  API_BASE: '/api',
  apiFetch: api.fetch,
  apiHeaders: async (_owner: string, opts: unknown) => ({ opts: JSON.stringify(opts) }),
  expectOk: async (res: Response): Promise<unknown> => {
    if (!res.ok) throw new Error(`status ${res.status}`);
    return res.json();
  },
}));
vi.mock('@/lib/api/images', async (load) => ({
  ...(await load<Record<string, unknown>>()),
  apiFetchImageBlob: api.blob,
}));
const door = vi.hoisted(() => ({
  published: [] as {
    key: string;
    items: readonly {
      id: string;
      group: string;
      count?: { value: number; one: string; tone?: string };
      view: (ctx: unknown) => ReactElement;
    }[];
  }[],
}));
vi.mock('@liveworkspace/workbench/components/chrome/tools-door', () => ({
  usePublishToolsItems: (key: string, items: (typeof door.published)[number]['items']) =>
    door.published.push({ key, items }),
  requestToolsView: vi.fn(),
}));
const store = vi.hoisted(() => ({ value: null as unknown, ran: [] as unknown[] }));
vi.mock('./diagram-check-store', async (load) => ({
  ...(await load<Record<string, unknown>>()),
  useDiagramCheck: () => store.value,
  useDiagramCheckRunner: (tab: unknown) => store.ran.push(tab),
  recheckNow: vi.fn(),
}));
const ctx = vi.hoisted(() => ({ value: {} as Record<string, unknown> }));
vi.mock('@/app/document/[id]/EditorContext', () => ({ useEditorContext: () => ctx.value }));
const settings = vi.hoisted(() => ({ ai: true }));
vi.mock('@liveworkspace/settings-ui/ai-enabled', () => ({ useAiEnabled: () => settings.ai }));
vi.mock('@liveworkspace/workbench/components/ai/ai-source-scope', () => ({
  useEditorAiScope: () => ({ teamId: 'team_1' }),
}));
const offline = vi.hoisted(() => ({ value: false }));
vi.mock('@/hooks/persistence/useIsOfflineDocument', () => ({
  useIsOfflineDocument: () => offline.value,
}));
const toasts = vi.hoisted(() => ({ success: vi.fn() }));
vi.mock('@liveworkspace/workbench/hooks/ui/useToast', () => ({ useToast: () => toasts }));
const view = vi.hoisted(() => ({ actions: null as unknown }));
vi.mock('./DiagramCheckTool', () => ({
  DiagramCheckTool: ({ actions }: { actions: unknown }) => {
    view.actions = actions;
    return <p>Diagram Check view</p>;
  },
}));

import { pictureForAi, writeAltText } from './alt-text-client';
import { DiagramCheckPanel, LOCKED_NOTICE } from './DiagramCheckPanel';
import type { CheckFinding } from '@livediagram/diagram-lint';
import { PEEK_GONE } from './CheckPeekBar';
import { setDiagramCheckPeek } from './diagram-check-store';
import type { DiagramCheckActions } from './DiagramCheckTool';
import { useDiagramCheckTool } from './useDiagramCheckTool';

const tab = { id: 't1', name: 'T', elements: [] } as unknown as Tab;
const check = (problems: number, suggestions: number) => ({
  tabId: 't1',
  check: {
    empty: false,
    problems: Array.from({ length: problems }, (_, i) => ({ key: `p${i}` })),
    suggestions: Array.from({ length: suggestions }, (_, i) => ({ key: `s${i}` })),
  },
});

afterEach(() => {
  cleanup();
  door.published.length = 0;
  store.value = null;
  store.ran.length = 0;
  api.fetch.mockReset();
  api.blob.mockReset();
  settings.ai = true;
  offline.value = false;
});

const last = () => door.published[door.published.length - 1]!;

describe('useDiagramCheckTool', () => {
  it('hugs its body on a phone, and steps Tools aside while a phone peeks', () => {
    renderHook(() => useDiagramCheckTool({ offered: true, tab }));
    expect(last().items[0]).toMatchObject({ hug: true, stepAside: false });
    act(() => setDiagramCheckPeek('p0'));
    expect(last().items[0]).toMatchObject({ stepAside: true });
    act(() => setDiagramCheckPeek(null));
    expect(last().items[0]).toMatchObject({ stepAside: false });
  });

  it('offers the row in Organise, counting problems and never suggestions', () => {
    store.value = check(3, 5);
    renderHook(() => useDiagramCheckTool({ offered: true, tab }));
    const [item] = last().items;
    expect(item).toMatchObject({ id: 'diagram-check', group: 'canvas', label: 'Diagram Check' });
    expect(item!.count).toMatchObject({ value: 3, one: 'drawing problem', tone: 'amber' });
    expect(store.ran).toContain(tab);
  });

  it('counts nothing for a check of another tab', () => {
    store.value = { ...check(2, 0), tabId: 'other' };
    renderHook(() => useDiagramCheckTool({ offered: true, tab }));
    expect(last().items[0]!.count!.value).toBe(0);
  });

  it('offers nothing, and checks nothing, where it is not offered', () => {
    renderHook(() => useDiagramCheckTool({ offered: false, tab }));
    expect(last().items).toEqual([]);
    expect(store.ran).toEqual([null]);
  });

  it('loads its view when opened', async () => {
    ctx.value = editor();
    renderHook(() => useDiagramCheckTool({ offered: true, tab }));
    render(last().items[0]!.view({}));
    expect(await screen.findByText('Diagram Check view')).toBeTruthy();
  });
});

function editor(over: Record<string, unknown> = {}) {
  return {
    activeTab: tab,
    activeTabLocked: false,
    commitElements: vi.fn(),
    setTabDescription: vi.fn(),
    setSelectedId: vi.fn(),
    setMultiSelectedIds: vi.fn(),
    scrollIntoView: vi.fn(),
    documentId: 'doc',
    accountUserId: 'user_1',
    sessionShareCode: null,
    imageContext: { ownerId: 'owner_1' },
    undo: vi.fn(),
    ...over,
  };
}

describe('DiagramCheckPanel', () => {
  const actions = () => view.actions as DiagramCheckActions;

  it('selects one element alone, or several together, and reveals bounds centred', () => {
    const e = editor();
    ctx.value = e;
    render(<DiagramCheckPanel />);
    actions().select(['a']);
    expect(e.setSelectedId).toHaveBeenLastCalledWith('a');
    expect(e.setMultiSelectedIds).toHaveBeenLastCalledWith(new Set());
    actions().select(['a', 'b']);
    expect(e.setSelectedId).toHaveBeenLastCalledWith(null);
    expect(e.setMultiSelectedIds).toHaveBeenLastCalledWith(new Set(['a', 'b']));
    actions().reveal({ x: 1, y: 2, w: 3, h: 4 }, { key: 'k' } as CheckFinding);
    // No Tools panel on screen here: nothing to keep clear of.
    expect(e.scrollIntoView).toHaveBeenCalledWith(1, 2, 3, 4, { center: true, avoid: undefined });
    expect(actions().blocked).toBeNull();
  });

  it('centres beside the Tools panel on a wide screen', () => {
    const e = editor();
    ctx.value = e;
    const panel = document.createElement('div');
    panel.setAttribute('data-tools-popover', '');
    panel.getBoundingClientRect = () =>
      ({ left: 600, top: 300, right: 1000, bottom: 800, width: 400, height: 500 }) as DOMRect;
    document.body.append(panel);
    try {
      render(<DiagramCheckPanel />);
      actions().reveal({ x: 1, y: 2, w: 3, h: 4 }, { key: 'k' } as CheckFinding);
      expect(e.scrollIntoView).toHaveBeenCalledWith(1, 2, 3, 4, {
        center: true,
        avoid: { left: 600, top: 300, right: 1000, bottom: 800 },
      });
    } finally {
      panel.remove();
    }
  });

  it('on a phone, peeks: Tools steps aside, a bar holds the finding, Show List and Escape bring the list back', () => {
    const e = editor();
    ctx.value = e;
    const finding = {
      key: 'p0',
      severity: 'error',
      text: '"Cart" overlaps "Checkout".',
    } as CheckFinding;
    store.value = { tabId: 't1', check: { empty: false, problems: [finding], suggestions: [] } };
    render(<DiagramCheckPanel sheet />);
    act(() => actions().reveal({ x: 1, y: 2, w: 3, h: 4 }, finding));
    const [, , , , opts] = e.scrollIntoView.mock.calls[0]! as [
      number,
      number,
      number,
      number,
      { avoid: { top: number } },
    ];
    expect(opts.avoid.top).toBe(window.innerHeight - 168);
    expect(screen.getByRole('region', { name: 'Diagram Check' }).textContent).toContain(
      finding.text,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Show List' }));
    expect(screen.queryByRole('region', { name: 'Diagram Check' })).toBeNull();
    act(() => actions().reveal({ x: 1, y: 2, w: 3, h: 4 }, { key: 'gone' } as CheckFinding));
    expect(screen.getByRole('region', { name: 'Diagram Check' }).textContent).toContain(PEEK_GONE);
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('region', { name: 'Diagram Check' })).toBeNull();
  });

  it('says a locked tab is locked', () => {
    ctx.value = editor({ activeTabLocked: true });
    render(<DiagramCheckPanel />);
    expect(actions().blocked).toBe(LOCKED_NOTICE);
  });

  it('runs a fix through the edit engine', async () => {
    ctx.value = editor();
    render(<DiagramCheckPanel />);
    const sq = { id: 'a', type: 'shape', shape: 'square', x: 0, y: 0, width: 10, height: 10 };
    const out = await actions().applyFix({ ...tab, elements: [sq as Element] }, 'move a by=5,0');
    expect(out?.[0]).toMatchObject({ x: 5 });
  });

  it('runs Fix All through the edit engine, skipping a line that no longer applies', async () => {
    ctx.value = editor();
    render(<DiagramCheckPanel />);
    const sq = { id: 'a', type: 'shape', shape: 'square', x: 0, y: 0, width: 10, height: 10 };
    const out = await actions().applyFixes({ ...tab, elements: [sq as Element] }, [
      'move a by=5,0',
      'move zz by=1,0',
      'move a by=5,0',
    ]);
    expect(out?.applied).toBe(2);
    expect(out?.elements[0]).toMatchObject({ x: 10 });
    expect(await actions().applyFixes(tab, ['move zz by=1,0'])).toBeNull();
  });

  it("says what a fix did on the shared toast, its Undo the editor's own", () => {
    const e = editor();
    ctx.value = e;
    render(<DiagramCheckPanel />);
    actions().fixed('Used the theme on 19 elements.');
    const [message, options] = toasts.success.mock.calls.at(-1)! as [
      string,
      { action: { label: string; onSelect: () => void } },
    ];
    expect(message).toBe('Used the theme on 19 elements.');
    expect(options.action.label).toBe('Undo');
    options.action.onSelect();
    expect(e.undo).toHaveBeenCalled();
  });

  it('offers Write with AI only with AI on, signed in, online', () => {
    for (const [over, ai, off] of [
      [{}, false, false],
      [{ accountUserId: null }, true, false],
      [{}, true, true],
      [{ imageContext: undefined }, true, false],
    ] as const) {
      settings.ai = ai;
      offline.value = off;
      ctx.value = editor(over);
      render(<DiagramCheckPanel />);
      expect(actions().writeWithAi).toBeNull();
      cleanup();
    }
  });

  it("asks the api for the tab's words with the editor's scope", async () => {
    ctx.value = editor({ sessionShareCode: 'EDITCODE' });
    render(<DiagramCheckPanel />);
    api.fetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ text: 'An order flow.', provider: 'built-in' })),
    );
    await expect(actions().writeWithAi!({ kind: 'tab' })).resolves.toBe('An order flow.');
    const [url, init] = api.fetch.mock.calls[0]! as [string, RequestInit];
    expect(url).toBe('/api/documents/doc/tabs/t1/ai-alt-text');
    expect(JSON.parse(init.body as string)).toEqual({ target: 'tab', teamId: 'team_1' });
    expect(JSON.stringify(init.headers)).toContain('EDITCODE');
  });
});

describe('alt-text-client', () => {
  const who = { ownerId: 'o', documentId: 'doc', tabId: 't', shareCode: null, teamId: null };

  it('throws a named refusal with its words, and a plain failure otherwise', async () => {
    api.fetch.mockResolvedValueOnce(
      new Response(JSON.stringify({ error: 'ai_off', message: 'AI is off.' }), { status: 403 }),
    );
    await expect(writeAltText(who, { kind: 'tab' })).rejects.toMatchObject({
      name: 'AiRefusal',
      code: 'ai_off',
      message: 'AI is off.',
    });
    api.fetch.mockResolvedValueOnce(new Response('{"error":"other"}', { status: 500 }));
    await expect(writeAltText(who, { kind: 'tab' })).rejects.toBeTruthy();
  });

  it('sends a picture scaled to a JPEG, and fails when it cannot be read', async () => {
    const close = vi.fn();
    const drawn: number[][] = [];
    vi.stubGlobal(
      'createImageBitmap',
      vi.fn(async () => ({ width: 1536, height: 768, close })),
    );
    const getContext = vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue({
      fillRect: () => {},
      drawImage: (_b: unknown, x: number, y: number, w: number, h: number) =>
        drawn.push([x, y, w, h]),
      set fillStyle(_v: string) {},
    } as never);
    const toUrl = vi
      .spyOn(HTMLCanvasElement.prototype, 'toDataURL')
      .mockReturnValue('data:image/jpeg;base64,AAAA');
    try {
      api.blob.mockResolvedValueOnce(new Blob(['x']));
      api.fetch.mockResolvedValueOnce(
        new Response(JSON.stringify({ text: 'A bicycle.', provider: 'built-in' })),
      );
      await expect(writeAltText(who, { kind: 'image', imageId: 'img' })).resolves.toBe(
        'A bicycle.',
      );
      expect(drawn).toEqual([[0, 0, 768, 384]]);
      expect(close).toHaveBeenCalled();
      const init = api.fetch.mock.calls[0]![1] as RequestInit;
      expect(JSON.parse(init.body as string)).toEqual({
        target: 'image',
        picture: 'data:image/jpeg;base64,AAAA',
        teamId: null,
      });
      api.blob.mockResolvedValueOnce(null);
      await expect(writeAltText(who, { kind: 'image', imageId: 'img' })).rejects.toThrow(
        'picture unreadable',
      );
      // A browser that cannot encode JPEG gives back PNG: not sent.
      toUrl.mockReturnValueOnce('data:image/png;base64,AAAA');
      expect(await pictureForAi(new Blob(['x']))).toBeNull();
      getContext.mockReturnValueOnce(null);
      expect(await pictureForAi(new Blob(['x']))).toBeNull();
    } finally {
      getContext.mockRestore();
      toUrl.mockRestore();
      vi.unstubAllGlobals();
    }
  });
});
