'use client';
// What can be done to a section (docs/specs/004-interface-design/site-editor.md "Sections"), each one commit and so
// one undo step: insert from the library, move, duplicate, swap layout, save as a component, delete. The section
// toolbar, the Layers list, the keyboard and the phone's sheet all call these, so they behave alike everywhere.
import { useMemo } from 'react';
import {
  deleteSection,
  duplicateSection,
  insertSection,
  isChromeSlot,
  isConnectedKind,
  moveSection,
  replaceSection,
  saveAsComponent,
  sectionRoot,
  sectionsOf,
  updateSectionTree,
  type SiteSection,
  siteId,
} from '@livesite/design/site';
import {
  buildSection,
  keptWords,
  kindLabel,
  sectionVariant,
  swapLayout,
  type SectionContent,
} from '@livesite/templates/site';
import { track } from '@/lib/telemetry';
import { useToast } from '@/hooks/ui/useToast';
import { useOptionalEditorContext } from '@/app/design/[id]/EditorContext';
import { setSiteEditor, siteEditorState } from './site-editor-store';
import { useSite } from './useSite';

export type SectionActions = ReturnType<typeof useSectionActions>;

export function useSectionActions() {
  const { commit, site } = useSite();
  const toast = useToast();
  const ctx = useOptionalEditorContext();
  const undo = ctx?.undo;
  return useMemo(() => {
    const find = (id: string): SiteSection | undefined => site?.sections.find((s) => s.id === id);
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
        track('Element', 'Added', 'SiteSection');
        return section.id;
      },
      move(id: string, delta: number) {
        commit((s) => moveSection(s, id, delta));
        track('Element', 'Reordered', 'SiteSection');
      },
      duplicate(id: string) {
        // Named before the commit, so the copy is selected without reading the updater's result.
        const copy = siteId('s');
        commit((s) => duplicateSection(s, id, copy).site);
        setSiteEditor({ selection: { sectionId: copy } });
        track('Element', 'Duplicated', 'SiteSection');
      },
      swap(id: string, variantId?: string) {
        commit((s) => {
          const section = s.sections.find((x) => x.id === id);
          if (!section) return s;
          if (section.componentId) {
            // A component's sections share one tree: the layout changes on every page that shows it.
            let variant = section.variant;
            const next = updateSectionTree(s, id, (root) => {
              const out = swapLayout({ ...section, root }, variantId);
              variant = out?.variant;
              return out?.root ?? root;
            });
            return {
              ...next,
              sections: next.sections.map((x) =>
                x.componentId === section.componentId ? { ...x, variant } : x,
              ),
            };
          }
          const out = swapLayout(section, variantId);
          return out ? replaceSection(s, id, out) : s;
        });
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
