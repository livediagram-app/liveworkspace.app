'use client';
// Where a site's panels open (docs/specs/004-interface-design/site-editor.md "The chrome"): on a desktop the right
// panel, one at a time (Connect Content, else Design while something is selected), or Style, a popover that is never
// open with it (site-editor-store.ts); on a phone each is a bottom sheet, Pages among them. The Pages sidebar is the chrome's (CanvasChrome). Also the Compare
// bar while the look before a theme change is shown, and Start a Site on a tab with no site yet. The breakpoint the
// site was left at comes back as it opens.
import dynamic from 'next/dynamic';
import { useEffect, useRef } from 'react';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import {
  resetSiteEditor,
  setSiteEditor,
  siteEditorState,
  useSiteEditor,
} from './site-editor-store';
import { useSite } from './useSite';
import { useSiteViewSwitch } from './dashboard/useSiteViewSwitch';
import { SitePagesSheet } from './pages/SitePagesSheet';
import { SiteStyle } from './style/SiteStyle';
import { frameSiteKey, openingFrame } from './site-frame';
import { frameBreakpoint } from './devices';
import { rightPanelContent, useSiteRightPanel } from './chrome/right-panel';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { useAddressSiteId } from '@/hooks/editor/useAddressSiteId';
import { useOneSiteTab } from './chrome/useOneSiteTab';
import { RemixSheet } from './RemixSheet';
import { SiteDesignPanel } from './SiteDesignPanel';
import { CompareBar } from './CompareBar';
import { MediaDialogs } from './media/MediaDialogs';
import { ConnectContentSheet } from './connected/ConnectContentSheet';
import { useSiteKeys, useSiteViewKeys } from './useSiteKeys';
import { useSiteNameFollows } from './useSiteNameFollows';
import { useSiteScrollBounds } from './site-scroll-bounds';
import { refitKeepsScroll, siteFitRef, useSiteView, zoomIsFit } from './site-view';
import { EditorStartPanels } from '@/components/start/EditorStartPanels';
import { sectionOfThreadId } from '@livesites/design/site';
import { siteThreadRoute } from './comments/site-thread-route';
import { useSectionThreads } from './comments/useSectionThreads';
import { useSiteCommentKeys } from './comments/useSiteCommentKeys';
import { SectionThreadPopover } from './comments/SectionThreadPopover';
import { SectionMenu } from './comments/SectionMenu';
import { CommentModePill } from './comments/CommentModePill';
import { AddSectionMenu } from './AddSectionMenu';
import { useCanvasClickAway } from './useCanvasClickAway';
import { usePagesRail } from './pages/pages-rail';
import { DescribeSignInDoor } from './library/DescribeSignInGate';

// Start a Site, with every site template's words and pages, loads only for a tab with no site yet: the templates are
// most of its weight, and a tab that has a site never draws it (docs/specs/030-site/site-templates.md).
const StartSiteDialog = dynamic(() => import('./StartSiteDialog').then((m) => m.StartSiteDialog), {
  ssr: false,
});

export function SitePanels() {
  useOneSiteTab();
  const { site, tabId, canEdit } = useSite();
  const panel = useSiteEditor((s) => s.panel);
  const selection = useSiteEditor((s) => s.selection);
  const compare = useSiteEditor((s) => s.compare);
  const phone = useIsMobileViewport();
  const lane = useSiteRightPanel(canEdit);
  const { fit } = useSiteView();
  const hasSite = site !== null;
  const editorCtx = useOptionalEditorContext();
  // The site's id, from the address until the load has set it: the device the site was left at is remembered by it,
  // and the frame must open on that device at once, not switch to it as the load lands (the page jumped from Desktop
  // to a remembered Tablet a moment after it was drawn).
  const addressSiteId = useAddressSiteId();
  const siteId = editorCtx?.siteId ?? addressSiteId;
  const viewport = editorCtx?.viewport;
  // A site opens with nothing selected, on the device it was left at (a phone on a phone), framed to its first page.
  useEffect(() => {
    resetSiteEditor();
    frameSiteKey.current = siteId ?? tabId;
    const opening = openingFrame(frameSiteKey.current, phone);
    setSiteEditor({ frame: opening, breakpoint: frameBreakpoint(opening) });
    if (!hasSite) return;
    // Twice: once the rows are laid out, and again after the canvas's own first framing of a new tab has run.
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => fit()));
    const later = window.setTimeout(() => fit(), 400);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(later);
    };
  }, [tabId, siteId, hasSite, phone, fit]);
  // The next site opened (another in this tab, the editor left and come back to) is placed afresh by its own Fit.
  useEffect(() => () => setSiteEditor({ placed: false }), [siteId]);
  useEffect(() => {
    if (!hasSite) return;
    siteFitRef.current = () => fit(siteEditorState().pageId);
    return () => {
      siteFitRef.current = null;
    };
  }, [hasSite, fit]);
  // The panel opening, shutting or changing width fits the page again, gliding, unless the person has zoomed since
  // the last Fit (Thomas, 2026-12-29: "only custom zoom stops that not custom scroll"); after a scroll it centres the
  // page across again and keeps their place down it.
  const laneRoom = lane.lane && lane.content ? lane.width : 0;
  const laneWas = useRef(laneRoom);
  useEffect(() => {
    if (laneWas.current === laneRoom) return;
    laneWas.current = laneRoom;
    if (!hasSite || !viewport || !zoomIsFit(viewport.get())) return;
    const keepScroll = refitKeepsScroll(viewport.get());
    const frame = requestAnimationFrame(() => fit(siteEditorState().pageId, true, keepScroll));
    return () => cancelAnimationFrame(frame);
  }, [laneRoom, hasSite, viewport, fit]);
  // The Pages sidebar folding to its rail or opening again fits the same way (site-editor.md "Fit"), so the frame
  // takes the room it gave back or steps out from under it.
  const rail = usePagesRail();
  const railWas = useRef(rail);
  useEffect(() => {
    if (railWas.current === rail) return;
    railWas.current = rail;
    if (!hasSite || phone || !viewport || !zoomIsFit(viewport.get())) return;
    const keepScroll = refitKeepsScroll(viewport.get());
    const frame = requestAnimationFrame(() => fit(siteEditorState().pageId, true, keepScroll));
    return () => cancelAnimationFrame(frame);
  }, [rail, hasSite, phone, viewport, fit]);
  // The page behind the Dashboard hears no key and takes no press.
  const { dashboard } = useSiteViewSwitch();
  const onPage = hasSite && !dashboard;
  useSiteKeys(onPage && canEdit);
  useSiteNameFollows(hasSite && canEdit);
  useSiteScrollBounds(hasSite);
  useCanvasClickAway(onPage);
  useSiteViewKeys(onPage);
  // Comments on a section (docs/specs/030-site/section-comments.md): C for anyone who may comment, and a thread named
  // by its host's id (the Comments panel, the Inbox) opens on its section.
  const threads = useSectionThreads();
  useSiteCommentKeys(onPage && threads.canComment);
  const openThread = threads.open;
  useEffect(() => {
    if (!hasSite) return;
    siteThreadRoute.current = (elementId) => {
      const sectionId = sectionOfThreadId(elementId);
      return sectionId !== null && openThread(sectionId);
    };
    return () => {
      siteThreadRoute.current = null;
    };
  }, [hasSite, openThread]);
  if (!tabId) return null;
  // A tab with no site yet: an Editor starts one; anyone else sees the empty-canvas card the start panels keep for
  // them (first-edit.md).
  if (!site)
    return canEdit ? (
      <>
        <StartSiteDialog />
        <DescribeSignInDoor />
      </>
    ) : (
      <EditorStartPanels />
    );
  // A desktop's right panel holds one thing at a time; a phone's sheets, likewise.
  const right = rightPanelContent({ panel, selection }, canEdit);
  const siteItem = phone ? canEdit && selection && panel === 'design' : right === 'design';
  return (
    <>
      {phone && panel === 'pages' ? <SitePagesSheet /> : null}
      {panel === 'style' && canEdit ? <SiteStyle /> : null}
      {phone && panel === 'remix' && canEdit ? <RemixSheet /> : null}
      {panel === 'connect' && canEdit ? <ConnectContentSheet /> : null}
      {siteItem ? <SiteDesignPanel /> : null}
      {canEdit ? <MediaDialogs /> : null}
      {/* The right panel's lane, kept free by an Editor's Fit on a wide window, so selecting never moves the frame
          (site-editor.md "The canvas"). Nothing drawn: Fit measures it. */}
      {lane.lane ? (
        <div
          aria-hidden
          data-site-right-lane=""
          data-open={lane.content ? '' : undefined}
          className="pointer-events-none absolute inset-y-0 right-0"
          style={{ width: lane.content ? lane.width : 0 }}
        />
      ) : null}
      {compare ? <CompareBar /> : null}
      <SectionThreadPopover />
      <SectionMenu />
      <CommentModePill />
      <AddSectionMenu />
      {/* A guest's Sign In screen for describing with AI, whichever way in asked (site-ai.md "A guest"). */}
      {canEdit ? <DescribeSignInDoor /> : null}
    </>
  );
}
