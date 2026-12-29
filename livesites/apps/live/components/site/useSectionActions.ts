'use client';
// What can be done to a section (docs/specs/004-interface-design/site-editor.md "Sections"), each one commit and so
// one undo step: insert from the library, move, duplicate, swap layout, save as a component, delete. The section
// toolbar, the Layers list, the keyboard and the phone's sheet all call these, so they behave alike everywhere.
import { useLayoutEffect, useMemo, useRef } from 'react';
import {
  deleteSection,
  duplicateSection,
  insertSection,
  isChromeSlot,
  isConnectedKind,
  moveSection,
  saveAsComponent,
  sectionRoot,
  sectionsOf,
  type SiteSection,
  siteNodeId,
} from '@livesites/design/site';
import {
  buildSection,
  keptWords,
  kindLabel,
  sectionVariant,
  swapLayout,
  swapSectionLayout,
  type SectionContent,
} from '@livesites/templates/site';
import { track } from '@/lib/telemetry';
import { useToast } from '@/hooks/ui/useToast';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { setSiteEditor, siteEditorState } from './site-editor-store';
import { useSite } from './useSite';
import { useSiteView } from './site-view';

export type SectionActions = ReturnType<typeof useSectionActions>;

export function useSectionActions() {
  const { commit, site } = useSite();
  const toast = useToast();
  const ctx = useOptionalEditorContext();
  const undo = ctx?.undo;
  // Read through a ref: the view's object is new each render, and the actions stay one object between them.
  const siteView = useSiteView();
  const view = useRef(siteView);
  useLayoutEffect(() => {
    view.current = siteView;
  });
  return useMemo(() => {
    const find = (id: string): SiteSection | undefined => site?.sections.find((s) => s.id === id);
    // Glided into view once the frame has drawn it, as a press on it in the site map would: one already in view
    // stays (sectionShift).
    const glideTo = (sectionId: string) => {
      const { pageId, breakpoint } = siteEditorState();
      if (!pageId) return;
      requestAnimationFrame(() =>
        requestAnimationFrame(() => view.current.section(pageId, sectionId, breakpoint, true)),
      );
    };
    return {
      /** A library variant (with content, or its kind's sample) at a page's index, selected once it lands. */
      insert(variantId: string, pageId: string, index?: number, content?: SectionContent) {
        const section = buildSection(variantId, content);
        commit((s) => insertSection(s, pageId, section, index));
        setSiteEditor({
          selection: { sectionId: section.id },
          insertAt: null,
          pageId: isChromeSlot(pageId) ? siteEditorState().pageId : pageId,
          // A Connected kind goes in unconnected, and Connect Content opens aimed at it.
          ...(isConnectedKind(section.kind)
            ? { panel: 'connect' as const, connectFor: section.id }
            : {}),
        });
        // Glided into view, however it was added (Thomas, 2026-12-28: "when I add a section to a page, always smooth
        // scroll to it").
        glideTo(section.id);
        track('Element', 'Added', 'SiteSection');
        return section.id;
      },
      move(id: string, delta: number) {
        commit((s) => moveSection(s, id, delta));
        track('Element', 'Reordered', 'SiteSection');
      },
      duplicate(id: string) {
        // Named before the commit, so the copy is selected without reading the updater's result.
        const copy = siteNodeId('s');
        commit((s) => duplicateSection(s, id, copy).site);
        setSiteEditor({ selection: { sectionId: copy } });
        // The copy lands under the original: brought up when that is below the screen, so the selection and its
        // toolbar never vanish out of sight.
        glideTo(copy);
        track('Element', 'Duplicated', 'SiteSection');
      },
      swap(id: string, variantId?: string) {
        commit((s) => swapSectionLayout(s, id, variantId));
        setSiteEditor({ selection: { sectionId: id } });
        track('Element', 'Changed', 'SiteSwapLayout');
        // The new layout has no place for some of the content: it is kept, hidden, and the person is told so.
        const section = find(id);
        const next =
          section && site
            ? swapLayout({ ...section, root: sectionRoot(site, section) }, variantId)
            : null;
        const text = next ? swapToastText(next) : null;
        if (text) toast.info(text);
      },
      saveAsComponent(id: string) {
        const section = find(id);
        if (!section || section.componentId) return;
        commit(
          (s) =>
            saveAsComponent(s, id, `${kindLabel(section.kind)} ${(s.components?.length ?? 0) + 1}`)
              .site,
        );
        toast.info('Saved as a Component. Add it to other pages from Sections.');
        track('Library', 'Created', 'SiteComponent');
      },
      remove(id: string) {
        const section = find(id);
        if (!section || isChromeSlot(section.pageId)) return;
        const own = site ? sectionsOf(site, section.pageId) : [];
        const at = own.findIndex((s) => s.id === id);
        commit((s) => deleteSection(s, id));
        const after = own[at + 1] ?? own[at - 1];
        setSiteEditor({ selection: after ? { sectionId: after.id } : null });
        toast.action({
          key: 'site-section-deleted',
          message: `${kindLabel(section.kind)} section deleted`,
          actions: undo ? [{ label: 'Undo', onSelect: () => undo() }] : [],
        });
        track('Element', 'Deleted', 'SiteSection');
      },
    };
  }, [commit, site, toast, undo]);
}

/** What a swapped-to layout keeps hidden, said in a toast, or null when it shows everything
 *  (docs/specs/030-site/section-library.md "Swap Layout keeps everything"). */
export function swapToastText(next: Pick<SiteSection, 'kind' | 'variant' | 'root'>): string | null {
  const kept = keptWords(next.kind, next.root);
  if (!kept) return null;
  return `${sectionVariant(next.variant)?.label ?? 'This layout'} keeps ${kept} hidden. Swap again to show them.`;
}
