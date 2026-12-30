// @vitest-environment jsdom
// The open section thread (docs/specs/030-site/section-comments.md): where an Editor's and a Participant's comments go,
// what a deleted section's thread is called, and a thread with nothing left to show closing itself.
import { act, cleanup, render } from '@testing-library/react';
import { useLayoutEffect } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Element } from '@livesites/design';
import {
  insertSection,
  newSectionThreadHost,
  sectionThreadId,
  type Site,
} from '@livesites/design/site';
import { blankSite, buildSection, kindLabel } from '@livesites/templates/site';
import { EditorContext } from '@/app/site/[id]/EditorContext';
import { resetSiteEditorForTests, setSiteEditor, siteEditorState } from '../site-editor-store';

type Shown = {
  elementId: string;
  anchorSelector: string;
  subject: string;
  thread?: { comments: { text: string }[] };
  canComment: boolean;
  minTop: () => number;
  onAddComment: (text: string) => void;
  onDeleteComment: (id: string) => void;
  onResolve: () => void;
  onUnresolve: () => void;
  onClose: () => void;
};
const popoverRef: { current: Shown | null } = { current: null };
const Popover = (props: Shown) => {
  useLayoutEffect(() => {
    popoverRef.current = props;
  });
  return <div data-popover="" />;
};
vi.mock('next/dynamic', () => ({ default: () => Popover }));
vi.mock('../site-view', async (orig) => ({
  ...(await orig<object>()),
  useSiteView: () => ({ section: vi.fn() }),
}));
const save = vi.fn();
const persist = { add: vi.fn(), remove: vi.fn(() => 'remove'), threadState: vi.fn(() => 'state') };
vi.mock('@/lib/comment-persistence', () => ({ commentPersisters: () => persist }));

const { SectionThreadPopover } = await import('./SectionThreadPopover');

const calls = {
  addComment: vi.fn(),
  deleteComment: vi.fn(),
  resolveThread: vi.fn(),
  unresolveThread: vi.fn(),
};
const made = () => {
  const base = blankSite('Shop');
  const pageId = base.pages[0]!.id;
  const section = buildSection('features.grid');
  return { site: insertSection(base, pageId, section), pageId, section };
};
function draw(site: Site, elements: unknown[] = []) {
  const ctx = {
    ...calls,
    activeTab: { id: 't', name: 'Site', elements: elements as Element[], site },
    can: { level: 'edit', takePart: true },
    isReadOnly: false,
    embedMode: false,
    sessionCommunity: null,
    sessionShareCode: null,
    siteId: 's',
    selfParticipant: { id: 'me', name: 'Me', color: '#000000' },
  };
  return (
    <EditorContext.Provider value={ctx as never}>
      <SectionThreadPopover />
    </EditorContext.Provider>
  );
}
const comments = [
  { id: 'c1', text: 'Hi', authorId: 'a', authorName: 'A', authorColor: '#000', createdAt: 1 },
];

beforeEach(() => {
  resetSiteEditorForTests();
  vi.clearAllMocks();
  popoverRef.current = null;
});
afterEach(cleanup);

describe('the open section thread', () => {
  it('shows nothing until one is open', () => {
    render(draw(made().site));
    expect(popoverRef.current).toBeNull();
  });

  it('makes an Editor’s first comment’s host with the comment', () => {
    const { site, pageId, section } = made();
    setSiteEditor({ thread: { sectionId: section.id, pageId, frame: 'desktop' } });
    persist.add.mockReturnValue(undefined);
    render(draw(site));
    expect(popoverRef.current!.anchorSelector).toContain('data-thread-anchor');
    act(() => popoverRef.current!.onAddComment('Shorter?'));
    const id = sectionThreadId(section.id);
    expect(calls.addComment).toHaveBeenCalledWith(
      id,
      'Shorter?',
      undefined,
      [],
      expect.objectContaining({ id, siteAnchor: { pageId, sectionId: section.id } }),
    );
  });

  it('shows a Participant’s first comment until the room brings it, and takes it back if saving fails', async () => {
    const { site, pageId, section } = made();
    setSiteEditor({ thread: { sectionId: section.id, pageId, frame: 'desktop' } });
    persist.add.mockReturnValue(save);
    save.mockRejectedValue(new Error('offline'));
    render(draw(site));
    act(() => popoverRef.current!.onAddComment('One'));
    act(() => popoverRef.current!.onAddComment('Two'));
    expect(popoverRef.current!.thread!.comments.map((c) => c.text)).toEqual(['One', 'Two']);
    const commit = calls.addComment.mock.calls[0]![2] as () => Promise<void>;
    await act(async () => {
      await expect(commit()).rejects.toThrow('offline');
    });
    expect(popoverRef.current!.thread).toBeUndefined();
  });

  it('adds, deletes, resolves and reopens on the thread it has', () => {
    const { site, pageId, section } = made();
    const host = {
      ...newSectionThreadHost(site, section.id, kindLabel, pageId)!,
      commentThread: { resolved: false, comments },
    };
    setSiteEditor({ thread: { sectionId: section.id, pageId, frame: 'desktop' } });
    persist.add.mockReturnValue(save);
    render(draw(site, [host]));
    const p = popoverRef.current!;
    p.onAddComment('More');
    expect(calls.addComment).toHaveBeenCalledWith(host.id, 'More', save, []);
    p.onDeleteComment('c1');
    expect(calls.deleteComment).toHaveBeenCalledWith(host.id, 'c1', 'remove', host.commentThread);
    p.onResolve();
    p.onUnresolve();
    expect(calls.resolveThread).toHaveBeenCalledWith(host.id, 'state');
    expect(calls.unresolveThread).toHaveBeenCalledWith(host.id, 'state');
    expect(p.minTop()).toBeGreaterThanOrEqual(0);
    act(() => p.onClose());
    expect(siteEditorState().thread).toBeNull();
  });

  it('sits a deleted section’s thread by its page’s title, and closes one with nothing left', () => {
    const { site, pageId, section } = made();
    const host = {
      ...newSectionThreadHost(site, section.id, kindLabel, pageId)!,
      commentThread: { resolved: false, comments },
    };
    const without = { ...site, sections: site.sections.filter((s) => s.id !== section.id) };
    setSiteEditor({ thread: { sectionId: section.id, pageId, frame: 'desktop' } });
    const view = render(draw(without, [host]));
    expect(popoverRef.current!.anchorSelector).toBe(`[data-site-page-label="${pageId}"]`);
    expect(popoverRef.current!.subject).toContain(host.label);
    view.rerender(draw(without));
    expect(siteEditorState().thread).toBeNull();
  });
});
