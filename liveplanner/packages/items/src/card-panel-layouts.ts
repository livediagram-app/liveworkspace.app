// Card layouts (docs/specs/026-plan/item-types.md "Card layouts"): how a card type's cards are arranged when one opens
// in the card panel. Four, each one arrangement of the same parts (title, status, fields, tabs, threads, history):
// Command Center, the default, for tracked work; Bento Hero for visual or content cards; Work and Conversation for
// work decided in discussion; Card Story for long-running processes where time in each step matters. A type stores
// its layout only when it is not the default, so every type made before layouts reads as Command Center and no card
// changes. Pure data and readers, shared by the type editor, the panel, the agent tools and Describe a Plan.

export const CARD_PANEL_LAYOUTS = [
  'command-center',
  'bento-hero',
  'work-conversation',
  'card-story',
] as const;
export type CardPanelLayout = (typeof CARD_PANEL_LAYOUTS)[number];

// What every type without one of its own opens as.
export const CARD_PANEL_LAYOUT_DEFAULT: CardPanelLayout = 'command-center';

// Each layout's name, as the type editor's picker and the agent tools say it.
export const CARD_PANEL_LAYOUT_NAMES: Readonly<Record<CardPanelLayout, string>> = {
  'command-center': 'Command Center',
  'bento-hero': 'Bento Hero',
  'work-conversation': 'Work and Conversation',
  'card-story': 'Card Story',
};

// What each one is: one line, under its name in the picker.
export const CARD_PANEL_LAYOUT_LOOKS: Readonly<Record<CardPanelLayout, string>> = {
  'command-center':
    'A status track across the top, details in a column on the right and the comment box pinned below.',
  'bento-hero':
    'The cover behind the title, and the card’s parts as tiles with rings and a strip of days.',
  'work-conversation':
    'Details on the left, the work in the middle and one chat on the right: comments, pull requests and moves.',
  'card-story':
    'Time in each status as a bar, what it waits on at the top, and its history told as a timeline.',
};

// When each one suits, in one line: what the agent tools and Describe a Plan are told.
export const CARD_PANEL_LAYOUT_WHEN: Readonly<Record<CardPanelLayout, string>> = {
  'command-center': 'Tracked work items with statuses and pull requests: features, bugs, tasks.',
  'bento-hero':
    'Visual or content cards with a cover: campaigns, designs, events, projects at a glance.',
  'work-conversation':
    'Collaborative or support work driven by discussion and AI: requests, tickets, reviews.',
  'card-story':
    'Long-running processes where time in each step matters: hiring, approvals, sales pipelines.',
};

// The type editor's Layout tab's shorter line on when each suits (docs/specs/026-plan/item-types.md "Editing a type":
// Layout), one line beside a radio dot.
export const CARD_PANEL_LAYOUT_HINT: Readonly<Record<CardPanelLayout, string>> = {
  'command-center': 'Tracked work: features, bugs, tasks.',
  'bento-hero': 'Visual cards with a cover: designs, events.',
  'work-conversation': 'Work settled in discussion: requests, tickets.',
  'card-story': 'Processes where time in each step matters.',
};

export const isCardPanelLayout = (v: unknown): v is CardPanelLayout =>
  typeof v === 'string' && (CARD_PANEL_LAYOUTS as readonly string[]).includes(v);

// The layout a type's cards open in: its own, else the default.
export function cardPanelLayoutOf(type: { layout?: CardPanelLayout | undefined }): CardPanelLayout {
  return type.layout ?? CARD_PANEL_LAYOUT_DEFAULT;
}

// A type with `layout` set, the default stored as nothing.
export function withCardPanelLayout<T extends { layout?: CardPanelLayout }>(
  type: T,
  layout: CardPanelLayout,
): T {
  const { layout: _old, ...rest } = type;
  return (layout === CARD_PANEL_LAYOUT_DEFAULT ? rest : { ...rest, layout }) as T;
}

const keyOf = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, '');

// A layout as an agent or a reply names it: its id ("card-story") or its name ("Card Story"), any case and spacing
// ("work & conversation" too). Undefined for anything else.
export function cardPanelLayoutNamed(input: string): CardPanelLayout | undefined {
  const k = keyOf(input.slice(0, 60)).replace(/and/g, '');
  return CARD_PANEL_LAYOUTS.find(
    (id) =>
      keyOf(id).replace(/and/g, '') === k ||
      keyOf(CARD_PANEL_LAYOUT_NAMES[id]).replace(/and/g, '') === k,
  );
}

// The guide every agent surface gives: each layout's id, name and when it suits, one per line.
export const CARD_PANEL_LAYOUT_GUIDE: string = CARD_PANEL_LAYOUTS.map(
  (id) => `${id} (${CARD_PANEL_LAYOUT_NAMES[id]}): ${CARD_PANEL_LAYOUT_WHEN[id]}`,
).join(' ');
