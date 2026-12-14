// @vitest-environment jsdom
import { renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  layOutPages,
  liveEmbedOf,
  zoneMemberIds,
  type ArticleBlock,
  type Element,
  type Tab,
} from '@liveknowledge/document';
import {
  sentEmbedOf,
  type SentTarget,
} from '@liveworkspace/workbench/components/send-to-plan/sent-embed-entry';
import { addSentEmbed, useSentEmbed, type SentEmbedDeps } from './useSentEmbed';
import { clearReadStep, readStepUndoable } from '@/lib/page-edit/read-step';

const handle = vi.hoisted(() => ({ flow: 'a', insertZone: vi.fn() }));
const handles = vi.hoisted(() => ({ on: true }));
const narrow = vi.hoisted(() => ({ on: false }));
vi.mock('@/lib/page-surface/page-view-lens', () => ({ isPageViewLens: () => narrow.on }));
vi.mock('@/lib/article/article-editor-store', () => ({
  articleHandleOf: () => (handles.on ? handle : null),
}));

// docs/specs/030-knowledgebase/links-and-embeds.md "What a send made" (Work Tracker 1619): once a send from the writing
// succeeds, the file it went to is embedded under the words' last block, for a person who may change the page.
const blocks: ArticleBlock[] = [
  { id: 'p1', type: 'paragraph', runs: [{ text: 'Book the venue' }] },
  { id: 'p2', type: 'paragraph', runs: [{ text: 'Send the invites' }] },
] as ArticleBlock[];
const tabWith = (over: { locked?: boolean; blocks?: unknown[]; elements?: Element[] } = {}): Tab =>
  ({
    id: 't',
    name: 'Page',
    elements: over.elements ?? [],
    pages: [
      {
        id: 'a1',
        orientation: 'portrait',
        kind: 'article',
        flow: 'a',
        ...(over.locked ? { locked: true } : {}),
      },
    ],
    articles: { a: { blocks: over.blocks ?? blocks } },
  }) as unknown as Tab;
const PLAN: SentTarget = { item: { app: 'liveplanner', itemId: 'P' }, name: 'Launch' };
const DIAGRAM: SentTarget = {
  item: { app: 'livediagram', itemId: 'D' },
  name: 'Onboarding diagram',
  tab: { id: 'tab-1', name: 'Onboarding diagram' },
};

// The zone as the writing lands it: after p1, on the first page.
const LANDED = { id: 'z1', index: 0, x: 72, y: 140 };
function landAfter(after: string, grown = 0) {
  handle.insertZone.mockImplementation((spec: { width: number; height: number }) => {
    const at = blocks.findIndex((b) => b.id === after) + 1;
    const zone = { id: 'z1', type: 'zone', zone: 'object', ...spec };
    return {
      ...LANDED,
      blocks: [...blocks.slice(0, at), zone, ...blocks.slice(at)],
      zones: [{ id: 'z1', index: 0, x: LANDED.x, y: LANDED.y, height: 150 }],
      grown,
    };
  });
}

function deps(tab: Tab, canEdit = true): SentEmbedDeps & { applied: () => Tab } {
  let applied = tab;
  const commitTabs = vi.fn((map: (ts: Tab[]) => Tab[]) => {
    applied = map([tab, { id: 'other' } as Tab]).find((t) => t.id === tab.id)!;
  });
  return { activeTab: tab, canEdit, commitTabs, applied: () => applied };
}

beforeEach(() => {
  clearReadStep();
  narrow.on = false;
  handles.on = true;
  handle.insertZone.mockReset();
});

describe('addSentEmbed', () => {
  it('puts the plan in as a live embed under the block, in one commit', () => {
    landAfter('p1');
    const d = deps(tabWith());
    expect(addSentEmbed(d, 'a', 'p1', PLAN)).toBe(true);
    expect(handle.insertZone).toHaveBeenCalledWith(
      expect.objectContaining({ zone: 'object', align: 'left', roomAbove: true }),
      { after: 'p1' },
    );
    expect(d.commitTabs).toHaveBeenCalledTimes(1);
    const tab = d.applied();
    const written = (tab.articles as { a: { blocks: ArticleBlock[] } }).a.blocks;
    expect(written.map((b) => b.id)).toEqual(['p1', 'z1', 'p2']);
    const zone = written[1] as Extract<ArticleBlock, { type: 'zone' }>;
    expect(zone.at).toEqual({ page: 'a1', x: LANDED.x, y: LANDED.y });
    const [el] = tab.elements;
    expect(liveEmbedOf(el!)).toMatchObject({ app: 'liveplanner', itemId: 'P', name: 'Launch' });
    // It stands inside its zone, so the writing moves it with the zone.
    const page = layOutPages(tab.pages as never)[0]!.rect;
    const rect = {
      x: page.x + LANDED.x,
      y: page.y + LANDED.y,
      width: zone.width,
      height: zone.height,
    };
    expect(zoneMemberIds(tab.elements, rect)).toEqual(new Set([el!.id]));
  });

  it('keeps the diagram’s tab', () => {
    landAfter('p2');
    const d = deps(tabWith());
    expect(addSentEmbed(d, 'a', 'p2', DIAGRAM)).toBe(true);
    const [el] = d.applied().elements as (Element & { liveTab?: unknown })[];
    expect(el!.liveTab).toEqual({ id: 'tab-1', name: 'Onboarding diagram' });
  });

  it('adds nothing for a Viewer, on a locked page, with no writing or no such block', () => {
    landAfter('p1');
    const viewer = deps(tabWith(), false);
    expect(addSentEmbed(viewer, 'a', 'p1', PLAN)).toBe(false);
    const locked = deps(tabWith({ locked: true }));
    expect(addSentEmbed(locked, 'a', 'p1', PLAN)).toBe(false);
    const missing = deps(tabWith());
    expect(addSentEmbed(missing, 'a', 'gone', PLAN)).toBe(false);
    expect(addSentEmbed(missing, 'b', 'p1', PLAN)).toBe(false);
    handles.on = false;
    expect(addSentEmbed(missing, 'a', 'p1', PLAN)).toBe(false);
    expect(handle.insertZone).not.toHaveBeenCalled();
    for (const d of [viewer, locked, missing]) expect(d.commitTabs).not.toHaveBeenCalled();
  });

  it('adds no second embed of the same file under the same words, but one of another file', () => {
    const page = layOutPages(tabWith().pages as never)[0]!.rect;
    const already = {
      id: 'e0',
      type: 'video',
      embedProvider: 'live',
      liveItem: { app: 'liveplanner', itemId: 'P' },
      x: page.x + 72,
      y: page.y + 140,
      width: 200,
      height: 150,
    } as Element;
    const withEmbed = tabWith({
      blocks: [
        blocks[0],
        {
          id: 'z0',
          type: 'zone',
          zone: 'object',
          width: 200,
          height: 150,
          at: { page: 'a1', x: 72, y: 140 },
        },
        blocks[1],
      ],
      elements: [already],
    });
    landAfter('p1');
    const d = deps(withEmbed);
    expect(addSentEmbed(d, 'a', 'p1', PLAN)).toBe(false);
    expect(handle.insertZone).not.toHaveBeenCalled();
    expect(addSentEmbed(d, 'a', 'p1', DIAGRAM)).toBe(true);
  });

  it('moves every later zone and its elements, and the page, down by what the zone took, in the same commit', () => {
    // A continuous page with an embed already lower down, under p2.
    const continuous = (t: Tab): Tab =>
      ({
        ...t,
        pages: (t.pages as object[]).map((p) => ({
          ...p,
          size: 'fit',
          fit: { width: 1056, height: 900 },
        })),
      }) as unknown as Tab;
    const page = layOutPages(continuous(tabWith()).pages as never)[0]!.rect;
    const below = {
      id: 'e0',
      type: 'video',
      embedProvider: 'live',
      liveItem: { app: 'livediagram', itemId: 'D0' },
      x: page.x + 72,
      y: page.y + 300,
      width: 200,
      height: 150,
    } as Element;
    const z0 = {
      id: 'z0',
      type: 'zone',
      zone: 'object',
      width: 200,
      height: 150,
      at: { page: 'a1', x: 72, y: 300 },
    } as ArticleBlock;
    const tab = continuous(tabWith({ blocks: [...blocks, z0], elements: [below] }));
    // The writing put the new zone after p1 and pushed z0 down by its height and margins.
    const PUSH = 520;
    handle.insertZone.mockImplementation((spec: { width: number; height: number }) => ({
      ...LANDED,
      blocks: [blocks[0], { id: 'z1', type: 'zone', zone: 'object', ...spec }, blocks[1], z0],
      zones: [
        { id: 'z1', index: 0, x: LANDED.x, y: LANDED.y },
        { id: 'z0', index: 0, x: 72, y: 300 + PUSH },
      ],
      grown: PUSH,
    }));
    const d = deps(tab);
    expect(addSentEmbed(d, 'a', 'p1', PLAN)).toBe(true);
    expect(d.commitTabs).toHaveBeenCalledTimes(1);
    const out = d.applied();
    const written = (out.articles as { a: { blocks: ArticleBlock[] } }).a.blocks;
    expect(written.map((b) => b.id)).toEqual(['p1', 'z1', 'p2', 'z0']);
    expect((written[3] as Extract<ArticleBlock, { type: 'zone' }>).at).toEqual({
      page: 'a1',
      x: 72,
      y: 300 + PUSH,
    });
    const moved = out.elements.find((e) => e.id === 'e0') as Element & { x: number; y: number };
    expect(moved.y).toBe((below as typeof moved).y + PUSH);
    expect(moved.x).toBe((below as typeof moved).x);
    // The new embed is in its own zone, not moved with the later one.
    const added = out.elements.find((e) => e.id !== 'e0') as Element & { y: number };
    expect(added.y).toBe(page.y + LANDED.y);
    expect((out.pages as { fit?: { height: number } }[])[0]!.fit!.height).toBe(900 + PUSH);
  });

  it('marks the step as reading’s to undo when sent while reading, and not while editing', () => {
    // Paper pages: the writing's growth adds no height (the writer's layout adds pages).
    landAfter('p1', 40);
    const reading = { ...tabWith(), locked: true } as Tab;
    const d = { ...deps(reading), history: { depth: 3, branch: 5 } };
    expect(addSentEmbed(d, 'a', 'p1', PLAN)).toBe(true);
    expect(d.applied().pages).toEqual(reading.pages);
    expect(readStepUndoable('t', 4, 6)).toBe(true);
    clearReadStep();
    const editing = { ...deps(tabWith()), history: { depth: 3, branch: 5 } };
    expect(addSentEmbed(editing, 'a', 'p1', PLAN)).toBe(true);
    expect(readStepUndoable('t', 4, 6)).toBe(false);
  });

  it('writes in the stored places on a page drawn through the narrow view, past the view', () => {
    landAfter('p1');
    narrow.on = true;
    const tab = { ...tabWith(), locked: true } as Tab;
    const d = deps(tab);
    let stored: Tab | null = null;
    const commitStored = vi.fn((map: (ts: Tab[]) => Tab[]) => {
      stored = map([tab, { id: 'other' } as Tab]).find((t) => t.id === tab.id)!;
    });
    expect(
      addSentEmbed({ ...d, commitStored, history: { depth: 0, branch: 0 } }, 'a', 'p1', PLAN),
    ).toBe(true);
    expect(d.commitTabs).not.toHaveBeenCalled();
    expect(commitStored).toHaveBeenCalledTimes(1);
    const written = (stored!.articles as { a: { blocks: ArticleBlock[] } }).a.blocks;
    expect(written.map((b) => b.id)).toEqual(['p1', 'z1', 'p2']);
    expect(readStepUndoable('t', 1, 1)).toBe(true);
    // A Participant (no commit past the view) commits as usual.
    const participant = deps(tabWith());
    expect(addSentEmbed(participant, 'a', 'p1', PLAN)).toBe(true);
    expect(participant.commitTabs).toHaveBeenCalledTimes(1);
  });

  it('adds nothing when the writing cannot place the zone', () => {
    handle.insertZone.mockReturnValue(null);
    const d = deps(tabWith());
    expect(addSentEmbed(d, 'a', 'p1', PLAN)).toBe(false);
    expect(d.commitTabs).not.toHaveBeenCalled();
  });

  it('leaves the page as it is when its article went before the commit', () => {
    landAfter('p1');
    const tab = tabWith();
    const d = deps(tab);
    const commitTabs = vi.fn((map: (ts: Tab[]) => Tab[]) => {
      const gone = { ...tab, pages: [] } as unknown as Tab;
      expect(map([gone])[0]).toBe(gone);
    });
    expect(addSentEmbed({ ...d, commitTabs }, 'a', 'p1', PLAN)).toBe(true);
    expect(commitTabs).toHaveBeenCalledTimes(1);
  });
});

describe('useSentEmbed', () => {
  it('registers the embed for the editor’s life, on what it holds when the send succeeds', () => {
    landAfter('p1');
    const first = deps(tabWith(), false);
    const { rerender, unmount } = renderHook((d: SentEmbedDeps) => useSentEmbed(d), {
      initialProps: first,
    });
    const later = deps(tabWith());
    rerender(later);
    sentEmbedOf('a', 'p1')!(PLAN);
    expect(later.commitTabs).toHaveBeenCalledTimes(1);
    expect(first.commitTabs).not.toHaveBeenCalled();
    unmount();
    expect(sentEmbedOf('a', 'p1')).toBeUndefined();
  });
});
