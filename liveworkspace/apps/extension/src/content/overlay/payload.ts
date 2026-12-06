// The save sheet's words and what it sends (extension.md "Capture"): where each kind of place lands, the place it
// remembers per kind, and the payload, which always carries the page's title and link.
import type { AppName } from '@liveworkspace/sites';
import { PLACE_APPS, type Place, type PlaceKind, type SendPayload } from '../../shared/places';
import type { Settings } from '../../shared/settings';

export type KindInfo = {
  kind: PlaceKind;
  label: string;
  app: AppName;
  lands: string;
  plural: string;
};

export const KINDS: readonly KindInfo[] = [
  { kind: 'card', label: 'Card', app: PLACE_APPS.card, lands: 'A new card', plural: 'plans' },
  {
    kind: 'knowledge',
    label: 'Knowledge Page',
    app: PLACE_APPS.knowledge,
    lands: 'A new section',
    plural: 'knowledgebases',
  },
  {
    kind: 'design',
    label: 'Design',
    app: PLACE_APPS.design,
    lands: 'On the canvas',
    plural: 'designs',
  },
  {
    kind: 'diagram',
    label: 'Diagram',
    app: PLACE_APPS.diagram,
    lands: 'An image node',
    plural: 'diagrams',
  },
  { kind: 'doc', label: 'Doc', app: PLACE_APPS.doc, lands: 'A quote', plural: 'docs' },
];

export const kindInfo = (kind: PlaceKind): KindInfo =>
  KINDS.find((k) => k.kind === kind) ?? (KINDS[0] as KindInfo);

/** "Q1 Launch Plan › To do", or the item's name alone. */
export const placeLabel = (place: Pick<Place, 'title' | 'partName'>) =>
  place.partName ? `${place.title} › ${place.partName}` : place.title;

export const samePlace = (a: Place | null, b: Place | null) =>
  Boolean(a && b && a.kind === b.kind && a.itemId === b.itemId && a.part === b.part);

/** The place last used for `kind`, as settings keep it (its part's id in `extra`); its part's name comes back when
 *  the places list names it. */
export function rememberedPlace(kind: PlaceKind, last: Settings['lastPlaces']): Place | null {
  const held = last[kind];
  if (!held?.itemId) return null;
  return { kind, itemId: held.itemId, title: held.title, part: held.extra ?? null, partName: null };
}

export function rememberPlace(last: Settings['lastPlaces'], place: Place): Settings['lastPlaces'] {
  return { ...last, [place.kind]: { itemId: place.itemId, title: place.title, extra: place.part } };
}

/** The remembered place, matched in `list` for its full name; else the remembered one as is, else the first. */
export function startingPlace(remembered: Place | null, list: Place[]): Place | null {
  if (remembered) return list.find((p) => samePlace(p, remembered)) ?? remembered;
  return list[0] ?? null;
}

export function saveLabel(place: Place | null): string {
  return place ? `Save to ${place.title}` : 'Save';
}

type Draft = {
  title: string;
  url: string;
  quote?: string | null;
  note?: string;
  summary?: string | null;
  withSummary: boolean;
  image?: SendPayload['image'];
};

const filled = (s: string | null | undefined) => {
  const t = s?.trim();
  return t ? t : null;
};

/** What Save sends. The link always goes; the summary only while its toggle is on; empty fields go as null. */
export function buildPayload(draft: Draft): SendPayload {
  return {
    title: filled(draft.title) ?? draft.url,
    url: draft.url,
    quote: filled(draft.quote),
    note: filled(draft.note),
    summary: draft.withSummary ? filled(draft.summary) : null,
    image: draft.image ?? null,
  };
}
