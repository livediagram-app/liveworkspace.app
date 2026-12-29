'use client';
// The open section thread (docs/specs/030-site/section-comments.md): the platform's comment popover, beside the
// section's pin in the frame it opened in, or beside its page's title when the section was deleted. Every change runs
// through the editor's comment machinery on the thread's host: an Editor's rides the room and the autosave, a
// Participant's the comment endpoints. A thread's first comment makes its host: on an Editor's screen, as a live
// change; for a Participant, on the server, the room bringing it back, its comment shown meanwhile.
import dynamic from 'next/dynamic';
import { useEffect, useState } from 'react';
import { createComment, type Comment, type CommentThread } from '@livesites/design';
import { newSectionThreadHost, sectionThreadId, sectionThreadLabel } from '@livesites/design/site';
import { kindLabel } from '@livesites/templates/site';
import { commentPersisters } from '@/lib/comment-persistence';
import { useEditorContext } from '@/app/design/[id]/EditorContext';
import { useSiteEditor } from '../site-editor-store';
import { DETACHED_SUFFIX } from './section-thread-rows';
import { useSectionThreads } from './useSectionThreads';
import { topClearance } from '../site-view';

// The popover's least top: under the site's floating top chrome (the toolbar, the corner cards, a name tray).
const siteChromeTop = () => {
  const canvas = document.querySelector<HTMLElement>('[data-canvas-a11y-root]');
  const box = canvas?.getBoundingClientRect() ?? { top: 0, height: window.innerHeight };
  return box.top + topClearance(box);
};

const CommentThreadPopover = dynamic(
  () => import('@/components/panels/CommentThreadPopover').then((m) => m.CommentThreadPopover),
  { ssr: false },
);

/** What the popover sits beside: the lifted pin, or for a detached thread its page's title. */
export function threadAnchor(sectionId: string, pageId: string, detached: boolean): string {
  return detached
    ? `[data-site-page-label="${CSS.escape(pageId)}"]`
    : `[data-thread-anchor="${CSS.escape(sectionId)}"]`;
}

export function SectionThreadPopover() {
  const open = useSiteEditor((s) => s.thread);
  const { site, hosts, canRead, canComment, close } = useSectionThreads();
  const {
    addComment,
    deleteComment,
    resolveThread,
    unresolveThread,
    isReadOnly,
    designId,
    activeTab,
    selfParticipant,
    sessionShareCode,
  } = useEditorContext();
  // A Participant's first comment, shown until the room brings the host the server made.
  const [pending, setPending] = useState<{ sectionId: string; comments: Comment[] } | null>(null);
  const host = open ? hosts.get(open.sectionId) : undefined;
  const section = open && site ? site.sections.find((s) => s.id === open.sectionId) : undefined;
  const gone = !!open && !!site && !host && !section;

  // A section deleted before its thread had a comment leaves nothing to show.
  useEffect(() => {
    if (gone) close();
  }, [gone, close]);

  if (!open || !site || !canRead || gone) return null;
  const hostId = sectionThreadId(open.sectionId);
  const persist = commentPersisters({
    readOnly: isReadOnly,
    designId,
    tabId: activeTab.id,
    selfId: selfParticipant.id,
    shareCode: sessionShareCode,
  });
  // Shown only until the room brings the host the server made.
  const ownPending = pending?.sectionId === open.sectionId && !host ? pending.comments : null;
  const thread: CommentThread | undefined =
    host?.commentThread ?? (ownPending ? { comments: ownPending, resolved: false } : undefined);
  const subject = section
    ? sectionThreadLabel(site, section, kindLabel(section.kind))
    : `${host?.label || 'Section'}${DETACHED_SUFFIX}`;

  const onAdd = (text: string, mentions: Parameters<typeof addComment>[3] = []) => {
    const save = persist.add(hostId, text, mentions);
    if (host || !section) {
      addComment(hostId, text, save, mentions);
      return;
    }
    if (!save) {
      // An Editor's screen makes the host with the comment in it.
      const made = newSectionThreadHost(site, open.sectionId, kindLabel, open.pageId);
      if (made) addComment(hostId, text, undefined, mentions, made);
      return;
    }
    // A Participant's: the server makes the host. Shown here until the room brings it.
    const shown = createComment(text, selfParticipant, mentions);
    setPending((p) => ({
      sectionId: open.sectionId,
      comments: [...(p?.sectionId === open.sectionId ? p.comments : []), shown],
    }));
    addComment(
      hostId,
      text,
      () =>
        save().catch((err: unknown) => {
          setPending(null);
          throw err;
        }),
      mentions,
    );
  };

  return (
    <CommentThreadPopover
      key={`${open.sectionId}:${open.pageId}:${open.frame}`}
      elementId={hostId}
      anchorSelector={threadAnchor(open.sectionId, open.pageId, !section)}
      subject={subject}
      minTop={siteChromeTop}
      thread={thread}
      onAddComment={onAdd}
      onDeleteComment={(cid) => deleteComment(hostId, cid, persist.remove(cid), thread)}
      onResolve={() => resolveThread(hostId, persist.threadState(thread, true))}
      onUnresolve={() => unresolveThread(hostId, persist.threadState(thread, false))}
      onClose={close}
      readOnly={isReadOnly}
      canComment={canComment}
      selfId={selfParticipant.id}
    />
  );
}
