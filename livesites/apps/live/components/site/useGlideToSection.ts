'use client';
// One glide to a section, shared by everything that brings one into view after changing what is shown: adding or
// duplicating a section (useSectionActions) and Show Me in What Gets Published (useShowProblem).
import { useCallback, useLayoutEffect, useRef } from 'react';
import { siteEditorState } from './site-editor-store';
import { useSiteView } from './site-view';

/** Glides a section into view once the frame has drawn it, as a press on it in the site map would (one already in
 *  view stays): after adding a section, and after Show Me in What Gets Published. The open page and breakpoint are
 *  read when it runs, so a page switched to in the same step is the one used. */
export function useGlideToSection(): (sectionId: string) => void {
  // Read through a ref: the view's object is new each render, and the glide stays one function between them.
  const siteView = useSiteView();
  const view = useRef(siteView);
  useLayoutEffect(() => {
    view.current = siteView;
  });
  return useCallback((sectionId: string) => {
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        const { pageId, breakpoint } = siteEditorState();
        if (pageId) view.current.section(pageId, sectionId, breakpoint, true);
      }),
    );
  }, []);
}
