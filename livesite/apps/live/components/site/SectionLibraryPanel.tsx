'use client';
// The Section Library (docs/specs/030-site/section-library.md "The panel"): the kinds on the left with their counts, the
// chosen kind's variants on the right as tiles drawn live in the site's theme. A press inserts the variant at the
// place the panel was aimed at, else after the selected section, else at the end of the current page, selects it and
// leaves the panel open for the next; a drag carries the variant's id to a frame. Header and Footer replace the site's
// one, keeping its words. The site's saved components are a last kind, Saved, when there are some. Describe a New One
// asks AI for a section from a line of words, where AI can be reached.
import { useMemo, useState } from 'react';
import { placeComponent, siteId, themePreset, type SectionKind } from '@livesite/design/site';
import {
  CONNECTED_LIBRARY_KINDS,
  kindLabel,
  variantsOf,
  type SectionContent,
} from '@livesite/templates/site';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { track } from '@/lib/telemetry';
import { setSiteEditor, siteEditorState, useSiteEditor } from './site-editor-store';
import { SitePanel } from './site-ui';
import { useSite } from './useSite';
import { useSectionActions } from './useSectionActions';
import { KindList } from './library/KindList';
import { LibraryTile } from './library/LibraryTile';
import { DescribeNewOne } from './library/DescribeNewOne';
import { componentKey } from './library/library-preview';
import {
  SAVED_KIND,
  chromeContent,
  currentPageId,
  defaultKind,
  inUseOn,
  libraryKinds,
  placementFor,
  type LibraryKindId,
} from './library/library-model';

const NOTE =
  'Each section is a starting point. Change its words, swap its layout, or restyle the whole site from Theme Studio.';

export function SectionLibraryPanel() {
  const { site, canEdit, commit } = useSite();
  const actions = useSectionActions();
  const phone = useIsMobileViewport();
  const storePage = useSiteEditor((s) => s.pageId);
  // The kind it opens on is the selected section's, else Hero.
  const [picked, setPicked] = useState<LibraryKindId>(() =>
    site ? defaultKind(site, siteEditorState().selection) : 'hero',
  );
  const kinds = useMemo(() => (site ? libraryKinds(site) : []), [site]);
  const pageId = site ? currentPageId(site, storePage) : null;
  const inUse = useMemo(() => (site ? inUseOn(site, pageId) : new Set<string>()), [site, pageId]);
  if (!site) return null;

  // Saved falls back to Hero once its last component is gone.
  const chosen = kinds.some((k) => k.id === picked) ? picked : 'hero';
  const theme = themePreset(site.theme.preset)?.label ?? 'Own';
  const close = () => setSiteEditor({ panel: null, insertAt: null });

  const insertVariant = (variantId: string, kind: SectionKind, content?: SectionContent) => {
    if (!canEdit) return;
    const place = placementFor(site, kind, siteEditorState());
    if (!place) return;
    actions.insert(variantId, place.pageId, place.index, content ?? chromeContent(site, kind));
  };

  const insertComponent = (componentId: string, kind: SectionKind) => {
    if (!canEdit) return;
    const place = placementFor(site, kind, siteEditorState());
    if (!place) return;
    // Named before the commit, so it is selected without reading anything the commit's updater wrote.
    const placed = siteId('s');
    commit((s) => placeComponent(s, componentId, place.pageId, place.index, placed));
    setSiteEditor({ insertAt: null, selection: { sectionId: placed } });
    track('Element', 'Added', 'SiteSection');
  };

  const tiles =
    chosen === SAVED_KIND
      ? (site.components ?? []).map((c) => (
          <LibraryTile
            key={c.id}
            site={site}
            previewKey={componentKey(c.id)}
            label={c.name}
            inUse={inUse.has(c.id)}
            disabled={!canEdit}
            onInsert={() => insertComponent(c.id, c.kind)}
          />
        ))
      : variantsOf(chosen).map((v) => (
          <LibraryTile
            key={v.id}
            site={site}
            previewKey={v.id}
            label={v.label}
            inUse={inUse.has(v.id)}
            disabled={!canEdit}
            dragId={v.id}
            onInsert={() => insertVariant(v.id, v.kind)}
          />
        ));

  const heading = `${chosen === SAVED_KIND ? 'Saved' : kindLabel(chosen)} Sections`;
  const connected = CONNECTED_LIBRARY_KINDS.find((k) => k.kind === chosen);
  const body = (
    <div className="px-4 py-3">
      <div className="mb-3">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">{heading}</h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {connected
            ? `${connected.blurb}, from ${connected.app}. Inserting it opens Connect Content.`
            : `Shown in Your ${theme} Theme`}
        </p>
      </div>
      <div
        role="tabpanel"
        aria-label={heading}
        className={phone ? 'grid grid-cols-1 gap-2' : 'grid grid-cols-2 gap-2'}
      >
        {tiles}
      </div>
      {!connected && (
        <p className="mt-4 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{NOTE}</p>
      )}
    </div>
  );

  return (
    <SitePanel
      name="Section Library"
      title="Section Library"
      side="left"
      width={720}
      onClose={close}
      footer={
        <DescribeNewOne
          disabled={!canEdit}
          onSection={(s) => insertVariant(s.variant, s.kind, s.content)}
        />
      }
    >
      {phone ? (
        <>
          <div className="sticky top-0 z-10 bg-white dark:bg-slate-900">
            <KindList kinds={kinds} chosen={chosen} phone onChoose={setPicked} />
          </div>
          {body}
        </>
      ) : (
        <div className="flex h-full min-h-0">
          <KindList kinds={kinds} chosen={chosen} phone={false} onChoose={setPicked} />
          <div className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain">{body}</div>
        </div>
      )}
    </SitePanel>
  );
}
