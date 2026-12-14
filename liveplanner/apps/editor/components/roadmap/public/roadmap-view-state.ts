// What the visitor is looking at on a public roadmap (docs/specs/026-plan/public-roadmap.md "What a visitor sees"):
// search, sort, filters, view and the open idea, kept in the address so a link shares what the visitor sees. Pure:
// the page reads it from and writes it to `location.search`, and filters the columns it already holds, in the
// browser (a roadmap holds at most 200 cards a column, so every pass here is linear in what the page shows).
import type { PublicRoadmapCard, PublicRoadmapColumn } from '@liveplanner/api-schema';

export type RoadmapSort = 'board' | 'votes';
export type RoadmapViewMode = 'board' | 'list';

export type RoadmapViewState = {
  q: string;
  sort: RoadmapSort;
  // A card type's name, or null for every type.
  type: string | null;
  // Only the ideas this browser voted for.
  voted: boolean;
  // null: the default for the screen (board from a small screen up, list on a phone).
  view: RoadmapViewMode | null;
  // The card whose idea view is open.
  idea: string | null;
};

export const EMPTY_VIEW: RoadmapViewState = {
  q: '',
  sort: 'board',
  type: null,
  voted: false,
  view: null,
  idea: null,
};

const Q_MAX = 100;
const ID_MAX = 200;

export function readViewState(search: string): RoadmapViewState {
  const p = new URLSearchParams(search);
  const view = p.get('view');
  const type = p.get('type');
  const idea = p.get('idea');
  return {
    q: (p.get('q') ?? '').slice(0, Q_MAX),
    sort: p.get('sort') === 'votes' ? 'votes' : 'board',
    type: type ? type.slice(0, Q_MAX) : null,
    voted: p.get('voted') === '1',
    view: view === 'list' || view === 'board' ? view : null,
    idea: idea && idea.length <= ID_MAX ? idea : null,
  };
}

/** The address's query for a state: only what differs from the default, in a fixed order. */
export function viewSearch(state: RoadmapViewState): string {
  const p = new URLSearchParams();
  if (state.q.trim()) p.set('q', state.q);
  if (state.sort !== 'board') p.set('sort', state.sort);
  if (state.type) p.set('type', state.type);
  if (state.voted) p.set('voted', '1');
  if (state.view) p.set('view', state.view);
  if (state.idea) p.set('idea', state.idea);
  const s = p.toString();
  return s ? `?${s}` : '';
}

// Lower case, accents gone, so "Café" finds "cafe".
const fold = (s: string) => s.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase();

/** Whether a card matches a search: every word of it in the card's number, title, summary, type or labels. */
export function cardMatches(card: PublicRoadmapCard, q: string): boolean {
  const words = fold(q).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const hay = fold(
    [
      card.ref ?? (card.number !== undefined ? `#${card.number}` : ''),
      card.title,
      card.summary ?? '',
      card.type ?? '',
      ...(card.labels ?? []),
    ].join(' '),
  );
  return words.every((w) => hay.includes(w));
}

/** The columns with only the cards the search and filters keep, sorted as asked. Counts stay the board's when
 *  nothing filters, else they count what shows. */
export function shownColumns(
  columns: readonly PublicRoadmapColumn[],
  state: Pick<RoadmapViewState, 'q' | 'sort' | 'type' | 'voted'>,
): PublicRoadmapColumn[] {
  const filtering = state.q.trim() !== '' || state.type !== null || state.voted;
  return columns.map((column) => {
    let cards = filtering
      ? column.cards.filter(
          (c) =>
            (state.type === null || c.type === state.type) &&
            (!state.voted || c.voted === true) &&
            cardMatches(c, state.q),
        )
      : column.cards;
    if (state.sort === 'votes')
      // A stable sort: equal counts keep the board's order.
      cards = [...cards].sort((a, b) => (b.votes ?? 0) - (a.votes ?? 0));
    return { ...column, cards, count: filtering ? cards.length : column.count };
  });
}

/** The card types the page shows, in first-seen order, for the filter pills. */
export function cardTypesOf(columns: readonly PublicRoadmapColumn[]): string[] {
  const seen = new Set<string>();
  for (const column of columns) for (const c of column.cards) if (c.type) seen.add(c.type);
  return [...seen];
}

// Words too common to say two titles are about the same thing.
const STOP = new Set(
  'a an and are as at be by can for from have i in is it its me my of on or our please should so that the this to we when with you your add support allow make new more option feature'.split(
    ' ',
  ),
);

const wordsOf = (s: string) =>
  new Set(
    fold(s)
      .split(/[^\p{L}\p{N}]+/u)
      .filter((w) => w.length > 2 && !STOP.has(w)),
  );

/** Up to `max` shown cards whose titles share the most words with `title`, for "Already on the roadmap?". A word
 *  matches another that starts with it ("export" and "exports"). */
export function similarCards(
  columns: readonly PublicRoadmapColumn[],
  title: string,
  max = 3,
): PublicRoadmapCard[] {
  const mine = [...wordsOf(title)];
  if (mine.length === 0) return [];
  const scored: { card: PublicRoadmapCard; score: number }[] = [];
  for (const column of columns)
    for (const card of column.cards) {
      const theirs = [...wordsOf(card.title)];
      let score = 0;
      for (const w of mine) if (theirs.some((t) => t.startsWith(w) || w.startsWith(t))) score += 1;
      if (score > 0) scored.push({ card, score });
    }
  return scored
    .sort((a, b) => b.score - a.score || (b.card.votes ?? 0) - (a.card.votes ?? 0))
    .slice(0, max)
    .map((s) => s.card);
}

/** Every shown card in the order the page shows them, for the idea view's Previous and Next. */
export function cardOrder(columns: readonly PublicRoadmapColumn[]): string[] {
  return columns.flatMap((c) => c.cards.map((card) => card.id));
}
