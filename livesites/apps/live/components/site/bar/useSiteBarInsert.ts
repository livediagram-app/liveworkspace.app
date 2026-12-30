'use client';
// A section card's press (docs/specs/030-site/section-library.md "In the category bar"): the section goes where the
// library puts it (placementFor: an Add Section line's place, else after the selected section, else at the end of the
// current page; a header or footer in its slot, keeping the site's words), and is selected. A saved component is
// placed by reference. Describe a New One's answer lands the same way.
import { useCallback } from 'react';
import { placeComponent, siteNodeId, type SectionKind } from '@livesites/design/site';
import type { SectionContent } from '@livesites/templates/site';
import { track } from '@/lib/telemetry';
import { setSiteEditor, siteEditorState } from '../site-editor-store';
import { useSite } from '../useSite';
import { useSectionActions } from '../useSectionActions';
import { chromeContent, placementFor } from '../library/library-model';
import type { SectionCard } from './site-bar-categories';

export function useSiteBarInsert() {
  const { site, canEdit, commit } = useSite();
  const actions = useSectionActions();
  const insertVariant = useCallback(
    (variantId: string, kind: SectionKind, content?: SectionContent): boolean => {
      if (!site || !canEdit) return false;
      const place = placementFor(site, kind, siteEditorState());
      if (!place) return false;
      actions.insert(variantId, place.pageId, place.index, content ?? chromeContent(site, kind));
      return true;
    },
    [site, canEdit, actions],
  );
  const insertCard = useCallback(
    (card: SectionCard): boolean => {
      if (!site || !canEdit || card.disabled) return false;
      if (card.variant) return insertVariant(card.variant, card.kind);
      const componentId = card.componentId;
      if (!componentId) return false;
      const place = placementFor(site, card.kind, siteEditorState());
      if (!place) return false;
      // Named before the commit, so it is selected without reading anything the commit's updater wrote.
      const placed = siteNodeId('s');
      commit((s) => placeComponent(s, componentId, place.pageId, place.index, placed));
      setSiteEditor({ insertAt: null, selection: { sectionId: placed } });
      track('Element', 'Added', 'SiteSection');
      return true;
    },
    [site, canEdit, commit, insertVariant],
  );
  return { insertCard, insertVariant };
}
