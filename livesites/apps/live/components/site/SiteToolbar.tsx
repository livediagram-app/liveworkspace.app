'use client';
// A site tab's toolbar (docs/specs/004-interface-design/site-editor.md "The category bar"): the device selector at its
// far left (device-preview.md), then livediagram's category bar from the workbench (useCategoryBar,
// CategoryBarButtons, CategoryBarFlyout) with five galleries of section kinds as its categories. The galleries fold
// into More by the room there is (useSiteBarFold), named on a desktop and as glyphs on a tablet; a phone names them
// all and swipes. More also keeps Connected, Saved and Describe a New One. A gallery's flyout is its kinds down the
// side and their layouts as cards, each always drawn (SectionGallery), a press inserting (useSiteBarInsert), a drag
// dropping on a frame. Preview Dark closes the bar; on a phone it also holds Pages (the site map sheet, as there is no
// sidebar) and Design (the selection's settings sheet). The site's look is Style, at the bottom right; its pages are
// the Pages sidebar.
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import type { SectionKind } from '@livesites/design/site';
import {
  lucideChartNoAxesColumnIncreasing,
  lucideListTree,
  lucideSlidersHorizontal,
  lucideSunMoon,
  lucideWandSparkles,
} from '@liveworkspace/icons/lucide';
import { HoverCard, lucideGlyph } from '@livesites/ui';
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
import { CARD_CLASS, Divider, StripRow } from '@/components/palette/ToolbarStripRow';
import {
  TOOLBAR_CONTROL_PRESSED,
  TOOLBAR_CONTROL_REST,
} from '@liveworkspace/workbench/components/chrome/toolbar-surface';
import {
  requestBarFlyout,
  setSiteEditor,
  siteEditorState,
  useSiteEditor,
} from './site-editor-store';
import { ToolButton } from './site-ui';
import { showSiteView, useSiteViewSwitch } from './dashboard/useSiteViewSwitch';
import { DeviceSelector } from './DeviceSelector';
import { useSite } from './useSite';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { loadFade } from './chrome/load-fade';
import { useSectionThreads } from './comments/useSectionThreads';
import { currentPageId, inUseOn } from './library/library-model';
import { DescribeNewOne } from './library/DescribeNewOne';
import { useDescribeSender } from './library/describe-client';
import { useDescribeSignIn } from './library/DescribeSignInGate';
import {
  DESCRIBE_CATEGORY,
  cardFooterLine,
  sectionFlyoutKit,
  siteBarCategories,
  type SiteBarCategory,
} from './bar/site-bar-categories';
import {
  SectionGallery,
  elsewhereIn,
  galleryKindStore,
  seedGallerySearch,
} from './bar/SectionGallery';
import { galleryOfKind } from './bar/site-galleries';
import { placementWords } from './bar/site-bar-model';
import { useSiteBarFold } from './bar/useSiteBarFold';
import { useSiteBarInsert } from './bar/useSiteBarInsert';

const PagesIcon = lucideGlyph(lucideListTree, 18);
const DashboardIcon = lucideGlyph(lucideChartNoAxesColumnIncreasing, 18);
const DesignIcon = lucideGlyph(lucideSlidersHorizontal, 18);
const DarkIcon = lucideGlyph(lucideSunMoon, 18);
const DescribeIcon = lucideGlyph(lucideWandSparkles, 18);

export function SiteToolbar({ hidden, leading }: { hidden: boolean; leading?: ReactNode }) {
  const { site } = useSite();
  if (!site) return null;
  return <SiteBar hidden={hidden} leading={leading} />;
}

function SiteBar({ hidden, leading }: { hidden: boolean; leading?: ReactNode }) {
  const { site: maybeSite, canEdit } = useSite();
  const site = maybeSite!;
  const rootRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const leadingRef = useRef<HTMLDivElement>(null);
  const phone = useIsMobileViewport();
  const { available: dashboardHere } = useSiteViewSwitch();
  const scale = useUiScale('toolbar');
  // Its categories wait on the load (an Editor's, a Participant's): held unseen until it lands, so the bar never shows
  // short and then grows, or moves aside as the corner card fills (site-editor.md "Opening a site moves nothing").
  const landed = useOptionalEditorContext()?.hydrated !== false;
  // A Viewer adds nothing: the bar holds only the breakpoint switch (and Preview Dark) for them.
  const canComment = useSectionThreads().canComment;
  const sections = canEdit || canComment;
  const scheme = useSiteEditor((s) => s.scheme);
  const panel = useSiteEditor((s) => s.panel);
  const { insertCard, insertVariant } = useSiteBarInsert();
  const storePage = useSiteEditor((s) => s.pageId);
  const selection = useSiteEditor((s) => s.selection);
  const insertAt = useSiteEditor((s) => s.insertAt);
  const barRequest = useSiteEditor((s) => s.barRequest);
  const describeSender = useDescribeSender('section');
  // A guest's wand opens the Sign In screen, never the field (site-ai.md "A guest").
  const describeGate = useDescribeSignIn('Describe a Section');

  const pageId = currentPageId(site, storePage);
  const inUse = useMemo(() => inUseOn(site, pageId), [site, pageId]);
  // Where a pressed card lands, in the footer's words; read afresh as the selection and the aimed place move.
  // Only the pointed-at card's footer asks, so there is nothing to cache.
  const where = useMemo(() => {
    const state = { insertAt, selection, pageId: storePage };
    return (kind: SectionKind) => placementWords(site, kind, state);
  }, [site, insertAt, selection, storePage]);
  const kit = useMemo(() => sectionFlyoutKit(), []);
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
    () =>
      siteBarCategories({
        site,
        inUse,
        canEdit,
        describe: !!describeSender,
        gallery: (id, label, groups, every) => (
          <SectionGallery
            site={site}
            galleryId={id}
            name={label}
            groups={groups.map((g) => ({ ...g, items: [...g.items] }))}
            onInsert={(card) => {
              if (insertCard(card)) close(false);
            }}
            footerLine={(card) => cardFooterLine(card, where)}
            // A search with no hits here names the gallery that has them, and opens it with the words kept.
            elsewhere={elsewhereIn(id, every, (there, query) => {
              seedGallerySearch(there, query);
              requestBarFlyout(there);
            })}
          />
        ),
      }),
    [site, inUse, canEdit, describeSender, insertCard, close, where],
  );
  // Describe a New One's body is drawn here, where its insert is, rather than in the memoised categories.
  // Only Describe's: Connected and Saved are galleries with no tiles too, and keep their own bodies.
  const withBodies = moreOnly.map((c) =>
    c.id === DESCRIBE_CATEGORY && describe ? { ...c, content: describe } : c,
  );
  // Describe a New One is never folded into More (Thomas, 2026-12-20: "describe should always be visible to left of
  // the light dark mode in the palette"): its own button closes the bar, left of Preview Dark, and opens its flyout.
  const describeCategory = sections
    ? withBodies.find((c) => c.id === DESCRIBE_CATEGORY && c.content != null)
    : undefined;
  const onBar = sections ? [...kinds, ...withBodies.filter((c) => c.id !== DESCRIBE_CATEGORY)] : [];
  const all = describeCategory ? [...onBar, describeCategory] : onBar;

  // Measured once with every kind named; then as many as fit, named or as glyphs (none of it on a phone, which swipes).
  const fold = useSiteBarFold(cardRef, {
    enabled: !phone,
    key: `${onBar.map((k) => k.id).join('|')}@${scale}`,
  });
  const labels = phone || (fold?.labels ?? true);
  const shown = phone ? kinds.length : (fold?.shown ?? kinds.length);
  const { clear, clearRight } = useStripCrowding(cardRef, leading == null);

  // A flyout asked for from outside (an Add Section line's menu, the command palette).
  const handled = useRef(0);
  useEffect(() => {
    if (!barRequest || barRequest.n === handled.current) return;
    handled.current = barRequest.n;
    // A kind opens the gallery that holds it, turned to that kind.
    const gallery = galleryOfKind(barRequest.id);
    const category = all.find((c) => c.id === (gallery?.id ?? barRequest.id));
    if (gallery) galleryKindStore(gallery.id, gallery.kinds).setSide(barRequest.id);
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

  const actions = useMemo(
    () => ({
      insert: (card: Parameters<typeof insertCard>[0]) => {
        if (insertCard(card)) close(false);
      },
    }),
    [insertCard, close],
  );
  // The dark preview, unless the site is Always dark (its frame is dark already). On a phone there is no room: Style's
  // Dark Mode for Visitors has the same switch.
  const darkMode = site.theme.darkMode ?? 'off';
  const toggle = (p: 'pages' | 'design') =>
    setSiteEditor({ panel: panel === p ? null : p, insertAt: null });
  // Describe and Preview Dark close the bar, Describe and Design a phone's; measured with it as its trailing width.
  const describeOpen = describeCategory ? bar.isOpen(describeCategory.id) : false;
  const trailing = (
    <div data-site-bar-trailing="" className="flex shrink-0 items-center gap-1">
      {describeCategory ? (
        <HoverCard
          title="Describe"
          description="Say what the section should hold, and AI picks its kind and layout and writes its words."
        >
          <button
            ref={(el) => {
              if (el) bar.buttons.current.set(describeCategory.id, el);
              else bar.buttons.current.delete(describeCategory.id);
            }}
            type="button"
            data-category-bar-button=""
            data-site-describe=""
            aria-label="Describe"
            aria-haspopup="dialog"
            aria-expanded={describeOpen}
            onClick={(e) => {
              if (describeOpen) bar.close(false);
              else if (!describeGate.ask()) bar.open(describeCategory, e.detail === 0);
            }}
            // Its wand alone at every width, the size of Preview Dark beside it (Thomas, 2026-12-20: "remove the label
            // from describe"); its name and HoverCard say "Describe".
            className={`touch-target-packed relative flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg transition-colors duration-micro ${
              describeOpen ? TOOLBAR_CONTROL_PRESSED : TOOLBAR_CONTROL_REST
            }`}
          >
            <DescribeIcon />
          </button>
        </HoverCard>
      ) : null}
      {!phone && darkMode !== 'always' ? (
        <ToolButton
          label="Preview Dark"
          description={
            darkMode === 'off'
              ? "Draw the page in the site's dark palette. Visitors see it once Dark Mode for Visitors is on in Style. Changes nothing on the site."
              : "Draw the page in the site's dark palette, as a visitor whose device is set to dark sees it. Changes nothing on the site."
          }
          icon={<DarkIcon />}
          pressed={scheme === 'dark'}
          onClick={() => setSiteEditor({ scheme: scheme === 'dark' ? 'light' : 'dark' })}
          testId="site-preview-dark"
        />
      ) : null}
      {/* Design while something is selected: with nothing to set, a phone's row keeps the room. */}
      {phone && canEdit && selection ? (
        <ToolButton
          label="Design"
          description="Settings for what is selected."
          icon={<DesignIcon />}
          pressed={panel === 'design'}
          onClick={() => toggle('design')}
        />
      ) : null}
    </div>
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
      } flex-col items-center [&>*]:pointer-events-auto ${hidden ? 'hidden' : 'flex'} ${loadFade(landed)}`}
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
          <DeviceSelector compact={phone || !labels} />
          <Divider />
          {phone ? (
            <ToolButton
              label="Pages"
              description="The site's pages as a site map: go to one, add one, change its address."
              icon={<PagesIcon />}
              pressed={panel === 'pages'}
              onClick={() => toggle('pages')}
              testId="site-pages"
            />
          ) : null}
          {phone && dashboardHere ? (
            <ToolButton
              label="Dashboard"
              description="Whether the site is live, what needs you, and its visits."
              icon={<DashboardIcon />}
              onClick={() => showSiteView('dashboard')}
              testId="site-dashboard"
            />
          ) : null}
          <CategoryBarButtons
            bar={bar}
            categories={onBar}
            labels={labels}
            shown={shown}
            scrollable={phone}
            moreLabel={labels && !phone}
            ariaLabel="Site"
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
      />
    </div>
  );
}
