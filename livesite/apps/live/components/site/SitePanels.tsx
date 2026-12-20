'use client';
// Where a site tab's panels open (docs/specs/004-interface-design/site-editor.md "Chrome"): Pages, Theme Studio and the
// Section Library on the canvas's left, the Design panel on its right while something is selected (on a phone each is
// a bottom sheet, one at a time), the Compare bar while the look before a theme change is shown, and Start a Site on a
// tab with no site yet. Nothing on any other tab.
import { useEffect } from 'react';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import {
  resetSiteEditor,
  setSiteEditor,
  siteEditorState,
  useSiteEditor,
} from './site-editor-store';
import { useSite } from './useSite';
import { SitePagesPanel } from './SitePagesPanel';
import { ThemeStudioPanel } from './ThemeStudioPanel';
import { RemixSheet } from './RemixSheet';
import { SectionLibraryPanel } from './SectionLibraryPanel';
import { SiteDesignPanel } from './SiteDesignPanel';
import { CompareBar } from './CompareBar';
import { ConnectContentSheet } from './connected/ConnectContentSheet';
import { StartSiteDialog } from './StartSiteDialog';
import { useSiteKeys } from './useSiteKeys';
import { siteFitRef, useSiteView } from './site-view';
import { EditorStartPanels } from '@/components/start/EditorStartPanels';
import { sectionOfThreadId } from '@livesite/design/site';
import { siteThreadRoute } from './comments/site-thread-route';
import { useSectionThreads } from './comments/useSectionThreads';
import { useSiteCommentKeys } from './comments/useSiteCommentKeys';
import { SectionThreadPopover } from './comments/SectionThreadPopover';
import { SectionMenu } from './comments/SectionMenu';
import { CommentModePill } from './comments/CommentModePill';

export function SitePanels() {
  const { site, tabId, canEdit } = useSite();
  const panel = useSiteEditor((s) => s.panel);
  const selection = useSiteEditor((s) => s.selection);
  const compare = useSiteEditor((s) => s.compare);
  const phone = useIsMobileViewport();
  const { fit } = useSiteView();
  const hasSite = site !== null;
  // A tab switch starts with nothing selected, framed to the first page.
  useEffect(() => {
    resetSiteEditor();
    if (phone) setSiteEditor({ breakpoint: 'phone' });
    if (!hasSite) return;
    // Twice: once the rows are laid out, and again after the canvas's own first framing of a new tab has run.
    const frame = requestAnimationFrame(() => requestAnimationFrame(() => fit()));
    const later = window.setTimeout(() => fit(), 400);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(later);
    };
  }, [tabId, hasSite, phone, fit]);
  useEffect(() => {
    if (!hasSite) return;
    siteFitRef.current = () => fit(siteEditorState().pageId);
    return () => {
      siteFitRef.current = null;
    };
  }, [hasSite, fit]);
  useSiteKeys(hasSite && canEdit);
  // Comments on a section (docs/specs/030-site/section-comments.md): C for anyone who may comment, and a thread named
  // by its host's id (the Comments panel, the Inbox) opens on its section.
  const threads = useSectionThreads();
  useSiteCommentKeys(hasSite && threads.canComment);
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
  if (!site) return canEdit ? <StartSiteDialog /> : <EditorStartPanels />;
  const design = canEdit && selection && (phone ? panel === 'design' : true);
  return (
    <>
      {panel === 'pages' ? <SitePagesPanel /> : null}
      {panel === 'theme' && canEdit ? <ThemeStudioPanel /> : null}
      {panel === 'remix' && canEdit ? <RemixSheet /> : null}
      {panel === 'sections' && canEdit ? <SectionLibraryPanel /> : null}
      {panel === 'connect' && canEdit ? <ConnectContentSheet /> : null}
      {design && panel !== 'connect' && !(phone && panel !== 'design') ? <SiteDesignPanel /> : null}
      {compare ? <CompareBar /> : null}
      <SectionThreadPopover />
      <SectionMenu />
      <CommentModePill />
    </>
  );
}
