'use client';
// Start a Site (docs/specs/004-interface-design/site-editor.md "Start a Site"; docs/specs/030-site/site-templates.md
// "In Start a Site"): what an Editor sees on a tab with no site yet. The start panel every product's editor draws
// (createStartPanel, bound in components/start/StartPanel.tsx), so it looks, moves and behaves as livedocuments',
// livedesign's and livediagram's starts do: a rail of groups beside a grid of large cards, a search across them, its ×
// a blank. Recommended, Start Fresh (Blank Site, Describe It, From a livedesign Wireframe), then the template
// categories; each template's card is its own home page, live. Choosing a template or Blank Site makes the site at once,
// one undo step; Describe It (an Editor's AI, docs/specs/030-site/site-ai.md) and From a livedesign Wireframe open
// their dialog over the start. The × (or Escape) makes the Blank Site, so a tab never stays a wireframe page with
// livedesign's palette.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  lucideBriefcase,
  lucideHeartPulse,
  lucideHouse,
  lucideLightbulb,
  lucidePalette,
  lucideSquareDashed,
  lucideStar,
  lucideStore,
  lucideTicket,
  lucideUser,
  lucideUsers,
  lucideUtensils,
  lucideWrench,
} from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livesites/ui';
import { setStartPanelOpen } from '@liveworkspace/workbench/components/start/start-panel-open';
import { SITE_TEMPLATES } from '@livesites/templates/site';
import { siteFromDescription } from '@livesites/templates/site/describe';
import { useOptionalEditorContext } from '@/app/site/[id]/EditorContext';
import { closeStartForBlank } from '@/components/start/close-start-for-blank';
import { StartPanel } from '@/components/start/StartPanel';
import { StartSaveSwitch } from '@/components/start/StartSaveSwitch';
import { useStartPalette } from '@/components/start/useStartPalette';
import { track } from '@/lib/telemetry';
import { useSite } from './useSite';
import type { Site } from '@livesites/design/site';
import { useDescribeSender } from './library/describe-client';
import { useDescribeSignIn } from './library/DescribeSignInGate';
import {
  START_TELEMETRY,
  itemNameAfterStart,
  makeStartSite,
  siteNameFrom,
} from './start/start-site';
import { siteFromWireframe, type WireframeElement } from './start/wireframe-to-site';
import type { WireframeChoice } from './start/WireframeStart';
import { connectedApi } from '@/lib/api/connected';
import { useConnectedOwner } from './connected/useConnectedReads';
import {
  BLANK_CARD,
  DESCRIBE_CARD,
  RECOMMENDED_GROUP,
  START_FRESH_GROUP,
  WIREFRAME_CARD,
  searchSiteStart,
  siteStartGroups,
  type FreshCard,
} from './start/site-start-items';
import { freshCard, siteTemplateCard } from './start/site-start-cards';
import { DescribeSiteDialog } from './start/DescribeSiteDialog';
import { WireframeSiteDialog } from './start/WireframeSiteDialog';

const glyph = (icon: Parameters<typeof lucideGlyph>[0]) => lucideGlyph(icon, 16);

// Each rail group's glyph: Recommended, Start Fresh, then one per catalogue category (SITE_TEMPLATE_CATEGORIES).
const RAIL_ICONS: Readonly<Record<string, ReturnType<typeof lucideGlyph>>> = {
  [RECOMMENDED_GROUP]: glyph(lucideStar),
  [START_FRESH_GROUP]: glyph(lucideSquareDashed),
  'food-drink': glyph(lucideUtensils),
  'local-services': glyph(lucideWrench),
  'health-wellness': glyph(lucideHeartPulse),
  'shops-makers': glyph(lucideStore),
  creative: glyph(lucidePalette),
  business: glyph(lucideBriefcase),
  events: glyph(lucideTicket),
  community: glyph(lucideUsers),
  'property-travel': glyph(lucideHouse),
  personal: glyph(lucideUser),
};
const FALLBACK_ICON = glyph(lucideLightbulb);

const FRESH_IDS: ReadonlySet<string> = new Set([BLANK_CARD, DESCRIBE_CARD, WIREFRAME_CARD]);

const TITLE_ID = 'start-site-title';

export function StartSiteDialog() {
  const { replace: replaceSite, tabId } = useSite();
  const editor = useOptionalEditorContext();
  const siteName = editor?.siteName;
  // The site a start makes, and the item named after it while still untitled (itemNameAfterStart).
  const replace = (site: Site) => {
    replaceSite(site);
    const named = itemNameAfterStart(siteName, site);
    if (named) editor?.nameSite(named);
  };
  // The start's colours: the app's light or dark look, as every editor's start (start-palette.ts).
  const palette = useStartPalette();
  const send = useDescribeSender('site');
  // A guest's Describe It opens the Sign In screen, the start left as it was (site-ai.md "A guest").
  const describeGate = useDescribeSignIn('Describe a Site');
  const ownerId = useConnectedOwner();
  // The dialog open over the start, if any.
  const [open, setOpen] = useState<'describe' | 'wireframe' | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);
  // On screen: the tours hold their offer until it goes (start-panel-open.ts).
  useEffect(() => {
    setStartPanelOpen(true);
    return () => setStartPanelOpen(false);
  }, []);
  const describe = !!send;
  const groups = useMemo(() => siteStartGroups(SITE_TEMPLATES, describe), [describe]);
  const categories = useMemo(
    () =>
      groups.map((g) => ({
        id: g.id,
        name: g.name,
        line: g.line,
        icon: RAIL_ICONS[g.id] ?? FALLBACK_ICON,
      })),
    [groups],
  );
  if (!tabId) return null;

  const guest = describeGate.guest;
  const cardsOf = (
    fresh: readonly FreshCard[],
    templates: (typeof groups)[number]['templates'],
  ) => [...fresh.map((c) => freshCard(c, guest)), ...templates.map(siteTemplateCard)];

  // The × makes the Blank Site (site-editor.md "Start a Site"): a tab with no site is livedesign's wireframe page and
  // palette (shapes, arrows, stickers), which a website builder has no use for. The fork's own start is closed for the
  // tab too, so it never asks What Is This Page For? behind the site. Undo takes the Blank Site back to Start a Site.
  const close = () => {
    abort.current?.abort();
    closeStartForBlank(tabId, 'blank');
    replace(makeStartSite('blank', null, siteName));
  };
  // A run against the api (Describe It's words, a wireframe's read), cancelled by the next or by leaving.
  const run = async (
    work: (signal: AbortSignal) => Promise<Site>,
    way: 'describe' | 'wireframe',
    fail: string,
  ) => {
    if (busy) return;
    const controller = new AbortController();
    abort.current = controller;
    setBusy(true);
    setError(null);
    try {
      replace(await work(controller.signal));
      track('Template', 'Used', START_TELEMETRY[way]);
    } catch (e) {
      if (!controller.signal.aborted) setError(e instanceof Error && e.message ? e.message : fail);
    } finally {
      if (abort.current === controller) {
        abort.current = null;
        setBusy(false);
      }
    }
  };
  const fromWords = (words: string) => {
    if (!send) return;
    void run(
      async (signal) =>
        siteFromDescription(await send(words, signal), SITE_TEMPLATES[0]?.id ?? '', {
          description: words,
        }),
      'describe',
      'AI could not be reached.',
    );
  };
  const fromWireframe = (wire: WireframeChoice) => {
    const picked = wire.design;
    if (!ownerId || !picked || !wire.pageId) return;
    const pageId = wire.pageId;
    void run(
      async (signal) => {
        const elements = (await connectedApi.wireframe(
          ownerId,
          picked.itemId,
          pageId,
          signal,
        )) as WireframeElement[];
        const name =
          siteNameFrom(siteName) === 'Untitled Site' ? picked.name : siteNameFrom(siteName);
        return siteFromWireframe(name, elements, { designId: picked.itemId, name: picked.name });
      },
      'wireframe',
      "Couldn't read the wireframe.",
    );
  };
  const cancelDialog = () => {
    abort.current?.abort();
    abort.current = null;
    setBusy(false);
    setError(null);
    setOpen(null);
  };
  const choose = (id: string) => {
    if (id === DESCRIBE_CARD) {
      if (!describeGate.ask()) setOpen('describe');
      return;
    }
    if (id === WIREFRAME_CARD) {
      setOpen('wireframe');
      return;
    }
    if (id === BLANK_CARD) {
      closeStartForBlank(tabId, 'blank');
      replace(makeStartSite('blank', null, siteName));
      track('Template', 'Used', START_TELEMETRY.blank);
      return;
    }
    replace(makeStartSite('template', id, siteName));
    track('Template', 'Used', START_TELEMETRY.template);
  };

  return (
    <>
      <StartPanel
        titleId={TITLE_ID}
        title="Start a Site"
        line="Pick a whole site to begin from, or close this to start from a blank site."
        searchLabel={`Search ${SITE_TEMPLATES.length} templates`}
        noMatchNoun="site templates"
        helpArticle="templates"
        palette={palette}
        categories={categories}
        initialCategory={RECOMMENDED_GROUP}
        cardsIn={(id) => {
          const g = groups.find((x) => x.id === id);
          return g ? cardsOf(g.fresh, g.templates) : [];
        }}
        search={(query) =>
          searchSiteStart(groups, query).map((g) => ({
            category: g.group,
            cards: cardsOf(g.fresh, g.templates),
          }))
        }
        onChoose={(id) => {
          if (FRESH_IDS.has(id) || SITE_TEMPLATES.some((t) => t.id === id)) choose(id);
        }}
        onClose={close}
        // Where the new site lives, and a switch to move it while it is empty (save-locations.md "On the start screen").
        footer={(p) => <StartSaveSwitch palette={p} />}
      />
      {open === 'describe' ? (
        <DescribeSiteDialog busy={busy} error={error} onMake={fromWords} onCancel={cancelDialog} />
      ) : null}
      {open === 'wireframe' ? (
        <WireframeSiteDialog
          ownerId={ownerId}
          busy={busy}
          error={error}
          onMake={fromWireframe}
          onCancel={cancelDialog}
        />
      ) : null}
    </>
  );
}
