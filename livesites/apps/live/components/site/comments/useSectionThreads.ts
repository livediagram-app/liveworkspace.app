'use client';
// A site's section threads as the canvas reads them (docs/specs/030-site/section-comments.md): the tab's thread hosts
// by section, who may read and who may comment, and how a thread opens: its section selected, its page's row
// brought into view with the section near the top, and the popover beside the section's pin.
import { useCallback, useMemo } from 'react';
import {
  isChromeSection,
  sectionAnchorOf,
  sectionThreadHosts,
  type Breakpoint,
  type Site,
  type SectionThreadHost,
} from '@livesites/design/site';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { useOptionalEditorContext } from '@/app/design/[id]/EditorContext';
import { track } from '@/lib/telemetry';
import { setSiteEditor, siteEditorState } from '../site-editor-store';
import { useSiteView } from '../site-view';

const EMPTY: ReadonlyMap<string, SectionThreadHost> = new Map();

/** The comments shown on a host's pin: an open thread's count, 0 for a resolved or empty one. */
export function openCount(host: SectionThreadHost | undefined): number {
  const thread = host?.commentThread;
  if (!thread || thread.resolved) return 0;
  return thread.comments.length;
}

/** Where a thread opens: the page it is on (a header's or footer's: the page asked, else the current one), and the
 *  frame (the one asked, else on a phone the one drawn, else Desktop, the first). */
export function threadPlace(
  site: Site,
  sectionId: string,
  host: SectionThreadHost | undefined,
  ask: { pageId?: string; frame?: Breakpoint },
  now: { pageId: string | null; breakpoint: Breakpoint; phone: boolean },
): { pageId: string; frame: Breakpoint } | null {
  const section = site.sections.find((s) => s.id === sectionId);
  const first = site.pages[0]?.id ?? null;
  let pageId: string | null;
  if (section && !isChromeSection(section)) pageId = section.pageId;
  else if (section) pageId = ask.pageId ?? now.pageId ?? first;
  else if (host) {
    // Detached: its page, while the site still has it.
    const anchored = sectionAnchorOf(host).pageId;
    pageId = site.pages.some((p) => p.id === anchored) ? anchored : first;
  } else return null;
  if (!pageId) return null;
  const frame = ask.frame ?? (now.phone ? now.breakpoint : 'desktop');
  return { pageId, frame };
}

/** Who reads and who writes a site's threads (section-comments.md "Share roles"): everyone the site is shared with
 *  reads; an Editor and a Participant (`takePart`) comment; an embed's reader and a Community visitor have none. */
export function commentRoles(session: { embed: boolean; community: boolean; takePart: boolean }): {
  canRead: boolean;
  canComment: boolean;
} {
  const canRead = !session.embed && !session.community;
  return { canRead, canComment: canRead && session.takePart };
}

export function useSectionThreads() {
  const ctx = useOptionalEditorContext();
  const elements = ctx?.activeTab.elements;
  const site = ctx?.activeTab.site ?? null;
  const phone = useIsMobileViewport();
  const view = useSiteView();
  const hosts = useMemo(() => (elements ? sectionThreadHosts(elements) : EMPTY), [elements]);
  // Who reads and who writes (share-roles table in section-comments.md): a Viewer reads; an Editor and a Participant
  // comment. An embed's reader and a Community visitor have no comments at all.
  const { canRead, canComment } = ctx
    ? commentRoles({
        embed: ctx.embedMode,
        community: ctx.sessionCommunity !== null,
        takePart: ctx.can.takePart,
      })
    : { canRead: false, canComment: false };

  const open = useCallback(
    (sectionId: string, ask: { pageId?: string; frame?: Breakpoint } = {}) => {
      if (!site || !canRead) return false;
      const s = siteEditorState();
      const place = threadPlace(site, sectionId, hosts.get(sectionId), ask, {
        pageId: s.pageId,
        breakpoint: s.breakpoint,
        phone,
      });
      if (!place) return false;
      const exists = site.sections.some((x) => x.id === sectionId);
      setSiteEditor({
        thread: { sectionId, ...place },
        commenting: false,
        menu: null,
        pageId: place.pageId,
        ...(exists ? { selection: { sectionId } } : {}),
      });
      view.section(place.pageId, exists ? sectionId : null, place.frame);
      track('Comment', 'Opened');
      return true;
    },
    [site, canRead, hosts, phone, view],
  );

  const close = useCallback(() => setSiteEditor({ thread: null }), []);

  /** Open, or close when it is the one open in that frame and page already (a pin's second press). */
  const toggle = useCallback(
    (sectionId: string, ask: { pageId: string; frame: Breakpoint }) => {
      const now = siteEditorState().thread;
      if (
        now &&
        now.sectionId === sectionId &&
        now.pageId === ask.pageId &&
        now.frame === ask.frame
      ) {
        close();
        return;
      }
      open(sectionId, ask);
    },
    [open, close],
  );

  return { site, hosts, canRead, canComment, open, close, toggle };
}
