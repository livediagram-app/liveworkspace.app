'use client';

// The start's Describe It group (docs/specs/007-editor/describe-a-document.md "Where it starts"): straight after Blank
// Pages, one tile a kind (Describe a Deck, an Article, an Infographic), each its kind's blank picture with the AI
// sparkle over it, badged Sign In for a guest. Choosing one lands that kind's blank page and asks for the dialog. A
// page type narrows it to its kind's tile; the search finds them by name and by "AI". Not templates: the start draws
// them beside the catalogue's.
import { TemplatePreview } from '@livedocuments/template-previews';
import type { TemplateKind } from '@livedocuments/templates';
import type { DocumentDraftKind } from '@livedocuments/api-schema';
import { SIGN_IN_BADGE_WORDS, SparkleIcon } from '@livedocuments/ui';
import type { StartPanelCard } from '@liveworkspace/workbench/components/start/StartCard';
import {
  DESCRIBE_DOCUMENT_LINE,
  DESCRIBE_DOCUMENT_WORDS,
} from '@/components/canvas/describe-page/describe-document-words';
import type { StartPageType } from './start-template-items';

export const DESCRIBE_IT_GROUP = {
  id: 'describe-it',
  name: 'Describe It',
  line: 'Say what it is about, or paste your notes, and AI makes every page.',
} as const;

const PREFIX = 'describe:';

// Each tile's kind and the blank it lands, in the order the group lists them.
const TILES: readonly { kind: DocumentDraftKind; blank: TemplateKind }[] = [
  { kind: 'slide', blank: 'blank-slide-deck' },
  { kind: 'article', blank: 'blank-article' },
  { kind: 'infographic', blank: 'blank-infographic' },
];

/** The tiles a page type shows: every kind under All Pages, else its own (none for Flashcards). */
export const describeTilesFor = (type: StartPageType) =>
  TILES.filter((t) => type === 'all' || t.kind === type);

/** A card's kind and the blank it lands, or null for any other card. */
export function describeTileOf(
  id: string,
): { kind: DocumentDraftKind; blank: TemplateKind } | null {
  if (!id.startsWith(PREFIX)) return null;
  return TILES.find((t) => `${PREFIX}${t.kind}` === id) ?? null;
}

/** The tiles a search finds: by their names, and by "AI" or "describe". */
export function describeMatches(type: StartPageType, query: string) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  return describeTilesFor(type).filter((t) => {
    const name = DESCRIBE_DOCUMENT_WORDS[t.kind].title.toLowerCase();
    // "ai" whole; the longer words from three letters, so one letter never finds every tile.
    return (
      name.includes(q) ||
      q === 'ai' ||
      (q.length >= 3 && ['describe', 'generate'].some((w) => w.startsWith(q)))
    );
  });
}

function DescribePicture({ blank }: { blank: TemplateKind }) {
  return (
    <span className="preview-art-tile relative flex h-full w-full items-center justify-center rounded-lg bg-slate-50 [&>svg]:h-full [&>svg]:w-auto">
      <TemplatePreview kind={blank} />
      <span
        aria-hidden
        className="absolute right-2 top-2 flex size-7 items-center justify-center rounded-full bg-white text-brand-700 shadow-sm ring-1 ring-brand-200 dark:text-brand-700"
      >
        <SparkleIcon size={15} />
      </span>
    </span>
  );
}

/** A tile as a start's card; a guest's badged Sign In. */
export function describeCard(
  tile: { kind: DocumentDraftKind; blank: TemplateKind },
  guest: boolean,
): StartPanelCard {
  return {
    id: `${PREFIX}${tile.kind}`,
    name: DESCRIBE_DOCUMENT_WORDS[tile.kind].title,
    line: DESCRIBE_DOCUMENT_LINE,
    picture: <DescribePicture blank={tile.blank} />,
    ariaKind: guest ? `with AI, ${SIGN_IN_BADGE_WORDS}` : 'with AI',
    ...(guest ? { badge: SIGN_IN_BADGE_WORDS } : {}),
  };
}
