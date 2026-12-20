'use client';
// A site tab's category bar (docs/specs/004-interface-design/site-editor.md "The category bar"): livediagram's bar
// from the workbench (useCategoryBar, CategoryBarButtons, CategoryBarFlyout), in the palette's place, with the section
// kinds as its categories. The kinds fold into More by the room there is (useSiteBarFold), named on a desktop and as
// glyphs on a tablet; a phone names them all and swipes. More also keeps Connected, Saved and Describe a New One.
// A kind's flyout shows its variants as cards, a press inserting (useSiteBarInsert), a drag dropping on a frame, and
// pointing at one draws it beside the flyout (SectionPreviewLazy). Theme and Shuffle close the bar. Pages is the
// menu card's page chip; Show Tablet and Preview Dark are in the bottom-right cluster (SiteViewControls).
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { themePreset, type SectionKind } from '@livesite/design/site';
import { kindLabel } from '@livesite/templates/site';
import { useIsMobileViewport } from '@liveworkspace/workbench/hooks/ui/useIsMobileViewport';
import { useUiScale } from '@liveworkspace/workbench/components/providers/ui-scale';
import { toSurfacePx, uiScaleStyle } from '@liveworkspace/workbench/lib/ui-scale';
import {
  CategoryBarButtons,
  useCategoryBar,
} from '@liveworkspace/workbench/components/palette/CategoryBar';
import { CategoryBarFlyout } from '@liveworkspace/workbench/components/palette/CategoryBarFlyout';
import { flyoutCategoryWidthPx } from '@liveworkspace/workbench/components/palette/category-flyout-kit';
import {
  crowdedPaddingRight,
  useStripCrowding,
} from '@liveworkspace/workbench/components/palette/useStripCrowded';
import { CARD_CLASS, StripRow } from '@/components/palette/ToolbarStripRow';
import { Divider } from '@/components/palette/strip-rail-items';
import { setSiteEditor, siteEditorState, useSiteEditor } from './site-editor-store';
import { useShuffle } from './useShuffle';
import { useSite } from './useSite';
import { useSectionThreads } from './comments/useSectionThreads';
import { currentPageId, inUseOn } from './library/library-model';
import { DescribeNewOne } from './library/DescribeNewOne';
import { useDescribeSender } from './library/describe-client';
import {
  OWN_BODY_FLYOUT_PX,
  THEME_CATEGORY,
  sectionFlyoutKit,
  siteBarCategories,
  type SiteBarCategory,
} from './bar/site-bar-categories';
import { kindGlyph } from './bar/kind-icons';
import { placementWords } from './bar/site-bar-model';
import { useSiteBarFold } from './bar/useSiteBarFold';
import { useSiteBarInsert } from './bar/useSiteBarInsert';
import { SiteBarTrailing } from './bar/SiteBarTrailing';
import { ThemeFlyout } from './bar/ThemeFlyout';
import { SectionPreviewLazy } from './bar/SectionPreviewLazy';

export function SiteToolbar({ hidden, leading }: { hidden: boolean; leading?: ReactNode }) {
  const { site, canEdit } = useSite();
  const canComment = useSectionThreads().canComment;
  // A Viewer has no bar: what it held for them (Pages, the frames) is the page chip's and the cluster's.
  if (!site || (!canEdit && !canComment)) return null;
  return <SiteBar hidden={hidden} leading={leading} />;
}

function SiteBar({ hidden, leading }: { hidden: boolean; leading?: ReactNode }) {
  const { site: maybeSite, canEdit } = useSite();
  const site = maybeSite!;
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const leadingRef = useRef<HTMLDivElement>(null);
  const phone = useIsMobileViewport();
  const scale = useUiScale('toolbar');
  const shuffle = useShuffle();
  const { insertCard, insertVariant } = useSiteBarInsert();
  const storePage = useSiteEditor((s) => s.pageId);
  const selection = useSiteEditor((s) => s.selection);
  const insertAt = useSiteEditor((s) => s.insertAt);
  const barRequest = useSiteEditor((s) => s.barRequest);
  const describeSender = useDescribeSender('section');

  const pageId = currentPageId(site, storePage);
  const inUse = useMemo(() => inUseOn(site, pageId), [site, pageId]);
  // Where a pressed card lands, in the footer's words; read afresh as the selection and the aimed place move.
  // Only the pointed-at card's footer asks, so there is nothing to cache.
  const where = useMemo(() => {
    const state = { insertAt, selection, pageId: storePage };
    return (kind: SectionKind) => placementWords(site, kind, state);
  }, [site, insertAt, selection, storePage]);
  const kit = useMemo(() => sectionFlyoutKit(where, phone), [where, phone]);
  const bar = useCategoryBar<SiteBarCategory>(rootRef, {
    widthOf: (c) => flyoutCategoryWidthPx(kit, c),
  });
  const close = bar.close;
  const describe = describeSender ? (
    <DescribeNewOne
      disabled={!canEdit}
      onSection={(s) => {
        if (insertVariant(s.variant, s.kind, s.content)) close(false);
      }}
    />
  ) : null;
  const { kinds, moreOnly } = useMemo(
    () => siteBarCategories({ site, inUse, canEdit, describe: !!describeSender }),
    [site, inUse, canEdit, describeSender],
  );
  const theme: SiteBarCategory = {
    id: THEME_CATEGORY,
    label: 'Theme',
    description: 'Type, colour, corners and motion for every page at once.',
    icon: kindGlyph('palette'),
    tiles: null,
    content: (
      <ThemeFlyout site={site} canEdit={canEdit} phone={phone} onDone={() => close(false)} />
    ),
    width: OWN_BODY_FLYOUT_PX,
  };
  // Describe a New One's body is drawn here, where its insert is, rather than in the memoised categories.
  const withBodies = moreOnly.map((c) =>
    c.tiles === null && describe ? { ...c, content: describe } : c,
  );
  const onBar = [...kinds, ...withBodies];
  const all = [...onBar, theme];

  // Measured once with every kind named; then as many as fit, named or as glyphs (none of it on a phone, which swipes).
  const fold = useSiteBarFold(cardRef, {
    enabled: !phone,
    key: `${kinds.map((k) => k.id).join('|')}@${scale}`,
  });
  const labels = phone || (fold?.labels ?? true);
  const shown = phone ? kinds.length : (fold?.shown ?? kinds.length);
  const { clear, clearRight } = useStripCrowding(cardRef, leading == null);

  // A flyout asked for from outside (an Add Section line's menu, the command palette).
  const handled = useRef(0);
  useEffect(() => {
    if (!barRequest || barRequest.n === handled.current) return;
    handled.current = barRequest.n;
    const category = all.find((c) => c.id === barRequest.id);
    if (category) bar.open(category, barRequest.keyboard);
    setSiteEditor({ barRequest: null });
  });
  // The aimed place lasts while its flyout is open: closing it drops the aim.
  const wasOpen = useRef(false);
  useEffect(() => {
    if (bar.openId) wasOpen.current = true;
    else if (wasOpen.current) {
      wasOpen.current = false;
      if (siteEditorState().insertAt) setSiteEditor({ insertAt: null });
    }
  }, [bar.openId]);

  const themeName = themePreset(site.theme.preset)?.label ?? 'Own';
  const actions = useMemo(
    () => ({
      insert: (card: Parameters<typeof insertCard>[0]) => {
        if (insertCard(card)) close(false);
      },
    }),
    [insertCard, close],
  );
  const trailing = (
    <SiteBarTrailing
      bar={bar}
      theme={theme}
      labels={labels}
      onShuffle={canEdit && !phone ? shuffle : undefined}
    />
  );
  return (
    <div
      ref={rootRef}
      data-toolbar-palette=""
      data-region="palette"
      // Centred in the gap between the menu card and the corner card, its room that whole gap (STRIP_BETWEEN).
      data-strip-between={leading == null ? '' : undefined}
      style={{
        ...(scale === 1 ? {} : { ...uiScaleStyle(scale), top: toSurfacePx(12, scale) }),
        ...(leading == null
          ? {
              paddingLeft: toSurfacePx(Math.max(clear, 12), scale),
              paddingRight: crowdedPaddingRight(clearRight, scale),
            }
          : {}),
      }}
      onPointerDown={(e) => e.stopPropagation()}
      onContextMenu={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      className={`pointer-events-none absolute inset-x-0 top-3 ${
        bar.openId ? 'z-[var(--z-popover)]' : 'z-[var(--z-toolbar)]'
      } flex-col items-center [&>*]:pointer-events-auto ${hidden ? 'hidden' : 'flex'}`}
    >
      <StripRow leading={leading} leadingRef={leadingRef}>
        <div
          ref={cardRef}
          data-floating-panel=""
          data-site-bar-card=""
          data-tour-id="palette"
          className={
            phone
              ? `${CARD_CLASS} min-w-0 [&>:not([data-strip-rail])]:shrink-0`
              : `${CARD_CLASS} shrink-0`
          }
        >
          <CategoryBarButtons
            bar={bar}
            categories={onBar}
            labels={labels}
            shown={shown}
            scrollable={phone}
            moreLabel={labels && !phone}
            ariaLabel="Sections"
            tourAnchors={false}
            divider={<Divider />}
            trailing={
              phone ? null : (
                <>
                  <Divider />
                  {trailing}
                </>
              )
            }
          />
          {phone ? trailing : null}
        </div>
      </StripRow>
      <CategoryBarFlyout
        bar={bar}
        categories={all}
        kit={kit}
        actions={actions}
        pendingDraw={null}
        isMobile={phone}
        scale={scale}
        preview={(card) => ({
          tagline: `${kindLabel(card.kind)} at Desktop Width, in Your ${themeName} Theme`,
          body: <SectionPreviewLazy site={site} previewKey={card.previewKey} />,
        })}
      />
    </div>
  );
}
