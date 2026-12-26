// What a visitor is sent (docs/specs/026-plan/public-roadmap.md "The allowlist"; blueprint public-roadmap.md
// "Security and trust"). Pure, and shared: the public route builds the page with it, and Publish Roadmap's preview
// draws the same page from the editor's cards, so the preview never shows a field the page would not. Each card is
// built field by field from the allowlist, never by copying the card and leaving things out, so a field added to
// cards later is never sent until it is added here on purpose.
import {
  ROADMAP_COLUMN_CARDS_MAX,
  ROADMAP_DESCRIPTION_MAX,
  ROADMAP_SUMMARY_MAX,
  type PublicRoadmap,
  type PublicRoadmapCard,
  type PublicRoadmapCardView,
  type PublicRoadmapColumn,
  type RoadmapSettings,
} from './roadmap';
import type { FormLook } from '@liveplanner/project';
import {
  boardShowsType,
  compareRank,
  hasPublicVote,
  isArchived,
  isTrashed,
  itemStatus,
  itemTitle,
  itemVoteTotal,
  sortCards,
  type Item,
  type ItemTypeDef,
  type PlanBoardSetup,
  cardRef,
} from '@liveplanner/items';
import { cutText } from '@liveworkspace/model-core/text-cut';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
// A label as a chip: a short string.
const LABEL_MAX = 60;

/** Whether a card is on the roadmap: live, in a shown column, of a shown type the board shows. */
export function onRoadmap(
  settings: Pick<RoadmapSettings, 'columns' | 'types'>,
  setup: PlanBoardSetup,
  item: Item,
  types: readonly ItemTypeDef[],
): boolean {
  if (isArchived(item) || isTrashed(item)) return false;
  const status = itemStatus(item);
  if (status === undefined || !settings.columns.includes(status)) return false;
  if (!setup.columns.some((c) => c.status === status)) return false;
  return settings.types.includes(item.type) && boardShowsType(setup, item.type, types);
}

const textOf = (v: unknown): string | undefined =>
  typeof v === 'string' && v.trim() ? cutText(v.trim(), ROADMAP_DESCRIPTION_MAX) : undefined;

// A summary cut before this many characters looks for a space to end on past this point, so it stops on a word.
const SUMMARY_WORD_FROM = ROADMAP_SUMMARY_MAX - 60;

/** A description's summary on the page: its first ROADMAP_SUMMARY_MAX characters, ending on a word where it is cut,
 *  and whether there is more. */
export function summaryOf(text: string): { summary: string; more: boolean } {
  if (text.length <= ROADMAP_SUMMARY_MAX) return { summary: text, more: false };
  const cut = cutText(text, ROADMAP_SUMMARY_MAX);
  const space = cut.search(/\s\S*$/);
  const summary = (space >= SUMMARY_WORD_FROM ? cut.slice(0, space) : cut).trimEnd();
  return { summary, more: true };
}

const dayOf = (v: unknown): string | undefined =>
  typeof v === 'string' && DAY.test(v) ? v : undefined;

function labelsOf(v: unknown): string[] | undefined {
  if (!Array.isArray(v)) return undefined;
  const out = v
    .filter((l): l is string => typeof l === 'string' && l.trim() !== '')
    .map((l) => cutText(l, LABEL_MAX));
  return out.length ? out : undefined;
}

/** One card as the page may show it. `voter` is this browser's voter id, when it named one. On the page a chosen
 *  description is sent as its summary (`summary`, `more`); `whole` sends it whole, for the idea view. */
export function publicCardOf(
  item: Item,
  settings: Pick<RoadmapSettings, 'fields' | 'voting'>,
  types: readonly ItemTypeDef[],
  voter: string | null,
  { whole = false }: { whole?: boolean } = {},
): PublicRoadmapCard {
  const card: PublicRoadmapCard = { id: item.id, title: itemTitle(item) || 'Untitled' };
  if (settings.voting) {
    card.votes = itemVoteTotal(item);
    card.voted = voter !== null && hasPublicVote(item, voter);
  }
  const chosen = new Set(settings.fields);
  if (chosen.has('number')) {
    card.number = item.key;
    card.ref = cardRef(item, types);
  }
  if (chosen.has('description')) {
    const d = textOf(item.fields['description']);
    if (d && whole) card.description = d;
    else if (d) {
      const { summary, more } = summaryOf(d);
      card.summary = summary;
      if (more) card.more = true;
    }
  }
  if (chosen.has('type')) {
    const t = types.find((x) => x.id === item.type);
    if (t) {
      card.type = t.label;
      if (t.color) card.typeColor = t.color;
    }
  }
  if (chosen.has('labels')) {
    const l = labelsOf(item.fields['labels']);
    if (l) card.labels = l;
  }
  if (chosen.has('start')) {
    const s = dayOf(item.fields['start']);
    if (s) card.start = s;
  }
  if (chosen.has('due')) {
    const d = dayOf(item.fields['due']);
    if (d) card.due = d;
  }
  return card;
}

export type RoadmapViewInput = {
  settings: RoadmapSettings;
  setup: PlanBoardSetup;
  items: readonly Item[];
  types: readonly ItemTypeDef[];
  look: FormLook;
  voter: string | null;
  suggestPath: string | null;
  // The tab theme's palette (themePalette), for columns with no colour of their own.
  palette?: readonly string[];
};

/** A column's colour on the page: its own, else the tab theme's palette in the board's order, else none. */
export function roadmapColumnColor(
  setup: PlanBoardSetup,
  status: string | undefined,
  palette: readonly string[],
): string | null {
  const i = setup.columns.findIndex((c) => c.status === status);
  if (i < 0) return null;
  return setup.columns[i]!.color ?? (palette.length ? palette[i % palette.length]! : null);
}

/** The roadmap as the public route answers it: the shown columns in the board's order, their cards in its order. */
export function publicRoadmapOf(input: RoadmapViewInput): PublicRoadmap {
  const { settings, setup, types, voter } = input;
  const live = input.items.filter((i) => onRoadmap(settings, setup, i, types));
  const columns: PublicRoadmapColumn[] = [];
  for (const column of setup.columns) {
    if (!settings.columns.includes(column.status)) continue;
    const ranked = live
      .filter((i) => itemStatus(i) === column.status)
      .sort((a, b) => compareRank(a.rank, b.rank));
    const ordered = sortCards(ranked, setup.sortBy, types);
    columns.push({
      name: column.name,
      color: roadmapColumnColor(setup, column.status, input.palette ?? []),
      count: ordered.length,
      cards: ordered
        .slice(0, ROADMAP_COLUMN_CARDS_MAX)
        .map((i) => publicCardOf(i, settings, types, voter)),
    });
  }
  const ideas = !!settings.ideas;
  return {
    title: settings.title,
    intro: settings.intro?.trim() || null,
    voting: settings.voting,
    ideas,
    // The page takes ideas itself, or sends them to a form: never both.
    suggestPath: ideas ? null : input.suggestPath,
    look: input.look,
    columns,
  };
}

type CardViewInput = {
  settings: RoadmapSettings;
  setup: PlanBoardSetup;
  item: Item;
  types: readonly ItemTypeDef[];
  voter: string | null;
  palette?: readonly string[];
};

/** One card for the idea view: its allowlisted fields with the description whole, and its column; null for a card
 *  not on the roadmap. */
export function publicCardViewOf(input: CardViewInput): PublicRoadmapCardView | null {
  const { settings, setup, item, types, voter } = input;
  if (!onRoadmap(settings, setup, item, types)) return null;
  const column = setup.columns.find((c) => c.status === itemStatus(item));
  if (!column) return null;
  return {
    card: publicCardOf(item, settings, types, voter, { whole: true }),
    column: {
      name: column.name,
      color: roadmapColumnColor(setup, column.status, input.palette ?? []),
    },
  };
}
