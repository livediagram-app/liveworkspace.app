'use client';
// What can be done to a section's items (docs/specs/004-interface-design/site-editor.md "Items in a section"), each
// one commit and so one undo step that reaches the room: add (before or after an item, or at the end), duplicate,
// remove (with Undo in its toast), move. The item toolbar, the + handles, the Design panel's Items group and the keys
// all call these, over the same pure edits agents use (@livesites/templates/site section-items.ts).
import { useMemo } from 'react';
import { toastName } from '@liveworkspace/workbench/lib/toast-name';
import { sectionRoot, siteNodeId } from '@livesites/design/site';
import {
  addSectionItem,
  duplicateSectionItem,
  groupItems,
  itemLabel,
  itemLimits,
  itemNoun,
  moveSectionItem,
  removeSectionItem,
  type ItemGroup,
} from '@livesites/templates/site';
import { track } from '@/lib/telemetry';
import { useToast } from '@/hooks/ui/useToast';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { setSiteEditor, siteEditorState } from '../site-editor-store';
import { useSite } from '../useSite';

/** A noun in Title Case ("plan" to "Plan"). */
export const titleNoun = (noun: string) => noun.charAt(0).toUpperCase() + noun.slice(1);

export type ItemActions = ReturnType<typeof useItemActions>;

export function useItemActions() {
  const { commit, site } = useSite();
  const toast = useToast();
  const undo = useOptionalEditorContext()?.undo;
  return useMemo(() => {
    const sectionOf = (sectionId: string) => site?.sections.find((s) => s.id === sectionId);
    const itemsOf = (sectionId: string, group: ItemGroup, itemId: string) => {
      const section = sectionOf(sectionId);
      if (!section || !site) return [];
      const root = sectionRoot(site, section);
      if (group !== 'points') return groupItems(root, group);
      // A point's list is its plan's.
      const owner = groupItems(root).find((p) =>
        groupItems(p, 'points').some((r) => r.id === itemId),
      );
      return owner ? groupItems(owner, 'points') : [];
    };
    /** The item selected, so the panel and the canvas both mark it. */
    const select = (sectionId: string, itemId: string) =>
      setSiteEditor({ selection: { sectionId, nodeId: itemId }, editing: null, menu: null });
    return {
      select,
      /** A new item at place `at` (absent: the end), with its sibling's structure and placeholder words; selected.
       *  A point (a plan's feature) names its plan as `scope`. */
      add(sectionId: string, group: ItemGroup, at?: number, scope?: string) {
        const id = siteNodeId();
        commit(
          (s) =>
            addSectionItem(s, sectionId, {
              group,
              id,
              ...(at === undefined ? {} : { at }),
              ...(scope ? { scope } : {}),
            }).site,
        );
        select(sectionId, id);
        track('Element', 'Added', 'SiteItem');
      },
      duplicate(sectionId: string, itemId: string, group: ItemGroup) {
        const id = siteNodeId();
        commit((s) => duplicateSectionItem(s, sectionId, itemId, { group, id }).site);
        select(sectionId, id);
        track('Element', 'Duplicated', 'SiteItem');
      },
      remove(sectionId: string, itemId: string, group: ItemGroup) {
        const section = sectionOf(sectionId);
        const items = itemsOf(sectionId, group, itemId);
        const at = items.findIndex((it) => it.id === itemId);
        if (!section || at < 0 || items.length <= itemLimits(section, group).min) return;
        const name = toastName(itemLabel(items[at]!));
        commit((s) => removeSectionItem(s, sectionId, itemId));
        // The selection moves to the item that takes its place, else the one before it.
        const next = items[at + 1] ?? items[at - 1];
        const sel = siteEditorState().selection;
        if (sel?.sectionId === sectionId)
          setSiteEditor({
            selection: next ? { sectionId, nodeId: next.id } : { sectionId },
            editing: null,
          });
        toast.action({
          key: 'site-item-removed',
          message: `${name ?? titleNoun(itemNoun(section.kind, group)[0])} removed`,
          actions: undo ? [{ label: 'Undo', onSelect: () => undo() }] : [],
        });
        track('Element', 'Deleted', 'SiteItem');
      },
      /** The item to place `to` (0 first); it stays selected. */
      move(sectionId: string, itemId: string, to: number) {
        commit((s) => moveSectionItem(s, sectionId, itemId, to));
        // A spotlight layout builds its items afresh: the item keeps its id, its parts do not, so the item itself is
        // what stays selected.
        const sel = siteEditorState().selection;
        if (sel?.sectionId === sectionId && sel.nodeId) select(sectionId, itemId);
        track('Element', 'Reordered', 'SiteItem');
      },
    };
  }, [commit, site, toast, undo]);
}
