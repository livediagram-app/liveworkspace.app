'use client';
// Start a Site's cards (docs/specs/004-interface-design/site-editor.md "Start a Site"), for the shared start panel's
// grid (StartCard): a template's is its own home page, live, filling the card's frame (`cover`); Start Fresh's are an
// empty page in outline, Describe It's sparkle and the livedesign mark. One build for the groups and the search,
// so a card looks the same wherever it is found.
import { BrandMark } from '@liveworkspace/brand';
import { SIGN_IN_BADGE_WORDS } from '@liveworkspace/ui';
import { lucideSparkles } from '@liveworkspace/icons/lucide';
import { lucideGlyph } from '@livesites/ui';
import type { StartPanelCard } from '@liveworkspace/workbench/components/start/StartCard';
import type { SiteTemplate } from '@livesites/templates/site';
import { pageCount } from './start-site';
import { SiteTemplatePreview } from './template-preview';
import { BLANK_CARD, DESCRIBE_CARD, WIREFRAME_CARD, type FreshCard } from './site-start-items';

const SparklesIcon = lucideGlyph(lucideSparkles, 28);

/** What a template is for, typed whole, leads it under Best Match as its name would: its id, each half of its label
 *  ("Bakery or cafe": "bakery", "cafe") and each one's plural ("weddings", "florists"). */
export function bestForWords(t: Pick<SiteTemplate, 'id' | 'label'>): string[] {
  const words = [t.id, ...t.label.split(/\s+or\s+/i)];
  return [...words, ...words.map((w) => `${w}s`)];
}

/** A template as a card: its home page, its name, and what it is for. */
export function siteTemplateCard(t: SiteTemplate): StartPanelCard {
  return {
    id: t.id,
    name: t.name,
    line: t.label,
    ariaKind: `(${pageCount(t)})`,
    bestFor: bestForWords(t),
    picture: <SiteTemplatePreview template={t} />,
    cover: true,
  };
}

// An empty page in outline, in the panel's accent: its header (a logo and the menu), nothing between, its footer.
// Drawn, not rendered: the Blank Site's own page is all white, a glare on the dark start.
function BlankPicture() {
  return (
    <span className="flex h-full w-full items-center justify-center bg-[color-mix(in_srgb,var(--start-accent)_9%,transparent)] p-[9%] text-[var(--start-accent)]">
      <svg viewBox="0 0 160 100" className="h-full w-full" aria-hidden="true" fill="none">
        <rect
          x="1"
          y="1"
          width="158"
          height="98"
          rx="6"
          stroke="currentColor"
          strokeOpacity="0.45"
          strokeWidth="1.5"
          strokeDasharray="5 4"
        />
        <rect x="12" y="11" width="22" height="6" rx="2" fill="currentColor" fillOpacity="0.55" />
        <rect x="104" y="12" width="12" height="4" rx="2" fill="currentColor" fillOpacity="0.35" />
        <rect x="122" y="12" width="12" height="4" rx="2" fill="currentColor" fillOpacity="0.35" />
        <rect x="140" y="12" width="8" height="4" rx="2" fill="currentColor" fillOpacity="0.35" />
        <path d="M1 27h158M1 79h158" stroke="currentColor" strokeOpacity="0.25" strokeWidth="1" />
        <rect x="12" y="86" width="30" height="4" rx="2" fill="currentColor" fillOpacity="0.3" />
        <rect x="128" y="86" width="20" height="4" rx="2" fill="currentColor" fillOpacity="0.3" />
      </svg>
    </span>
  );
}

// Drawn in the panel's accent (--start-accent, set by the panel), on a soft wash of it, so it sits with the
// templates' pages in light and dark alike.
function MarkPicture({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex h-full w-full items-center justify-center bg-[color-mix(in_srgb,var(--start-accent)_9%,transparent)] text-[var(--start-accent)]">
      <span className="flex size-16 items-center justify-center rounded-2xl bg-[color-mix(in_srgb,var(--start-accent)_14%,transparent)]">
        {children}
      </span>
    </span>
  );
}

const FRESH: Readonly<
  Record<FreshCard, { name: string; line: string; picture: () => React.ReactNode }>
> = {
  [BLANK_CARD]: {
    name: 'Blank Site',
    line: 'One empty page, a header and a footer, in the default theme.',
    picture: () => <BlankPicture />,
  },
  [DESCRIBE_CARD]: {
    name: 'Describe It',
    line: 'Say what the site is for, and AI writes a first version to change.',
    picture: () => (
      <MarkPicture>
        <SparklesIcon />
      </MarkPicture>
    ),
  },
  [WIREFRAME_CARD]: {
    name: 'From a livedesign Wireframe',
    line: 'Turn one of your wireframe pages into a first home page.',
    picture: () => (
      <MarkPicture>
        <BrandMark app="livedesign" className="size-8" />
      </MarkPicture>
    ),
  },
};

/** A Start Fresh card; Describe It badged Sign In for a guest, whose press opens the Sign In screen. */
export function freshCard(card: FreshCard, guest: boolean): StartPanelCard {
  const f = FRESH[card];
  const signIn = guest && card === DESCRIBE_CARD;
  return {
    id: card,
    name: f.name,
    line: f.line,
    picture: f.picture(),
    cover: true,
    ...(card === DESCRIBE_CARD
      ? { ariaKind: signIn ? `with AI, ${SIGN_IN_BADGE_WORDS}` : 'with AI' }
      : {}),
    ...(signIn ? { badge: SIGN_IN_BADGE_WORDS } : {}),
  };
}
