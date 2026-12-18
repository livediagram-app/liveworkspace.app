// Card fields across plans' wire shapes (docs/specs/026-plan/item-types.md "Card fields across plans"; blueprint
// item-types.md "Cross-plan Card fields"): what a plan's card briefs door and a card's back-links door answer. A
// brief is all a cross-plan link shows of a card: never its description, other fields, comments or people.

// The most ids one briefs read names, the most cards one search answers, and the most back-links one card lists.
export const CARD_BRIEFS_IDS_MAX = 100;
export const CARD_BRIEFS_SEARCH_MAX = 50;
export const BACK_LINKS_MAX = 200;

export interface CardBrief {
  id: string;
  key: number;
  // Its prefixed ref ("WI-1908"), else "#1908".
  ref: string;
  title: string;
  // Its card type's id, one of the answer's `types`.
  type: string;
  // Its column's name ("" when no board shows its status), and whether that column is a done one.
  column: string;
  done: boolean;
  archived?: true;
  trashed?: true;
}

export interface CardBriefType {
  id: string;
  label: string;
  glyph: string;
  color: string;
}

export interface CardBriefsResponse {
  plan: { id: string; name: string };
  // The card types the answer's cards are of (a search: also every type it was asked for).
  types: CardBriefType[];
  cards: CardBrief[];
  // The ids asked for that are no card of the plan (deleted for good, or never one).
  missing: string[];
}

// A card of another plan linking to this one: the plan, its card and the field it links through.
export interface BackLink {
  plan: string;
  item: string;
  field: string;
}

export interface BackLinksResponse {
  links: BackLink[];
}
