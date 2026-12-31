// A Cards section's slots (livesites/docs/specs/050-connected-content/connected-content.md "Cards", "Field mapping"):
// which card fields each slot takes, which slots each Show draws, the suggestions and the field each slot shows.
// Read by the renderer and the editor alike, so the canvas, the sheet and the published site agree. Pure.

/** The slots a Cards Show draws, in the order the sheet lists them. */
export const CARD_SLOTS = [
  'title',
  'subtitle',
  'price',
  'picture',
  'badge',
  'date',
  'body',
  'link',
] as const;
export type CardSlot = (typeof CARD_SLOTS)[number];

/** The card field kinds a site may show. */
export const CARD_FIELD_KINDS = [
  'text',
  'longtext',
  'number',
  'currency',
  'percent',
  'rating',
  'choice',
  'multichoice',
  'labels',
  'priority',
  'status',
  'checkbox',
  'image',
  'attachments',
  'link',
  'date',
  'datetime',
] as const;
export type CardFieldKind = (typeof CARD_FIELD_KINDS)[number];

/** A field as the slot rules read it. */
export type SlotField = { id: string; label: string; kind: CardFieldKind };

/** Which field kinds each slot takes. */
export const SLOT_KINDS: Readonly<Record<CardSlot, readonly CardFieldKind[]>> = {
  title: ['text'],
  subtitle: [
    'text',
    'number',
    'currency',
    'percent',
    'rating',
    'choice',
    'multichoice',
    'labels',
    'status',
  ],
  price: ['currency', 'number', 'text'],
  picture: ['image', 'attachments'],
  badge: ['choice', 'multichoice', 'labels', 'priority', 'status', 'checkbox', 'text'],
  date: ['date', 'datetime'],
  body: ['longtext', 'text'],
  link: ['link'],
};

/** The slots each Cards Show draws (connected-content.md "Field mapping"). */
export const SHOW_SLOTS: Readonly<Record<string, readonly CardSlot[]>> = {
  grid: CARD_SLOTS,
  list: ['title', 'subtitle', 'price', 'picture', 'date', 'body', 'link'],
  menu: ['title', 'price', 'badge', 'body', 'link'],
  table: ['title', 'subtitle', 'price', 'badge', 'date', 'link'],
  board: ['title', 'badge', 'date', 'picture'],
  checklist: ['title', 'badge', 'date'],
  agenda: ['title', 'subtitle', 'badge', 'date', 'body', 'link'],
};
/** The Shows that draw the cards in groups: the only ones that read the columns' names. */
export const GROUPED_SHOWS: readonly string[] = ['menu', 'board', 'checklist'];
/** Whether a Cards link may take a Show: a sheet's rows are never done, so have no Reminders. The one rule the Show
 *  control, the Template tiles, Swap Layout, Shuffle, the reads and the renderer all ask. */
export const takesShow = (source: { sheet?: string }, show: string): boolean =>
  !source.sheet || show !== 'checklist';
/** The Show a Cards link is drawn in: its own, or List for one it can't take (a sheet stored as Reminders). */
export const shownAs = <T extends string>(source: { sheet?: string; show: T }): T | 'list' =>
  takesShow(source, source.show) ? source.show : 'list';
export const slotsOfShow = (show: string | undefined): readonly CardSlot[] =>
  SHOW_SLOTS[show ?? 'grid'] ?? SHOW_SLOTS.grid!;

/** The slot's own name, for the sheet and a Table's header when no field is shown. */
export const SLOT_LABEL: Readonly<Record<CardSlot, string>> = {
  title: 'Title',
  subtitle: 'Subtitle',
  price: 'Price',
  picture: 'Picture',
  badge: 'Badge',
  date: 'Date',
  body: 'Body',
  link: 'Link',
};

const fits = (slot: CardSlot, f: SlotField) => SLOT_KINDS[slot].includes(f.kind);
const PRICE_NAME = /price|fee\b|£|\$|€/i;
const BODY_NAME = /description|details|about|bio|words/i;
const SUBTITLE_NAME = /\b(subtitle|tagline|strapline|role|position|job title)\b/i;
/** Names that say a column is the business's own, whatever its type: never suggested, only ever chosen. */
const OWN_NAME =
  /\b(costs?|wholesale|trade|supplier|margin|profit|salary|wages?|pay|budget|internal|private|confidential)\b/i;

/** The suggestion for each slot among `fields` (each field used once), or '' when none clearly fits: what is suggested
 *  is published, so a field that could be anything (a Number, a Text with no telling name) is left to the person. */
export function autoSlots(fields: readonly SlotField[]): Record<CardSlot, string> {
  const used = new Set<string>();
  const byId = (id: string) => fields.find((f) => f.id === id);
  const take = (f: SlotField | undefined) => {
    if (!f || used.has(f.id)) return '';
    used.add(f.id);
    return f.id;
  };
  const first = (pred: (f: SlotField) => boolean) =>
    fields.find((f) => !used.has(f.id) && !OWN_NAME.test(f.label) && pred(f));
  const out = {} as Record<CardSlot, string>;
  out.title = take(byId('title') ?? fields.find((f) => f.kind === 'text'));
  out.body = take(
    byId('description') ??
      first((f) => f.kind === 'longtext' && BODY_NAME.test(f.label)) ??
      first((f) => f.kind === 'text' && BODY_NAME.test(f.label)),
  );
  out.price = take(
    first((f) => f.kind === 'currency' && PRICE_NAME.test(f.label)) ??
      first((f) => (f.kind === 'number' || f.kind === 'text') && PRICE_NAME.test(f.label)),
  );
  out.picture = take(first((f) => f.kind === 'image') ?? byId('attachments'));
  out.badge = take(
    first((f) => f.kind === 'choice') ??
      byId('labels') ??
      first((f) => f.kind === 'labels' || f.kind === 'multichoice'),
  );
  out.date = take(byId('due') ?? first((f) => f.kind === 'date' && f.id !== 'start'));
  out.link = take(first((f) => f.kind === 'link'));
  out.subtitle = take(first((f) => f.kind === 'text' && SUBTITLE_NAME.test(f.label)));
  return out;
}

export type ChosenSlots = Partial<Record<CardSlot, string>>;

/** Whether a link's fields were mapped: every Show draws a Title, so a mapping always holds one (a field or None). */
const isMapped = (chosen: ChosenSlots | undefined): boolean => chosen?.title !== undefined;

const suggestedFor = (
  fields: readonly SlotField[],
  chosen: ChosenSlots | undefined,
): ChosenSlots => (isMapped(chosen) ? {} : autoSlots(fields));

/** The field each of the Show's slots draws: the chosen one when it is there and fits, '' for None. A slot never chosen
 *  draws nothing once the link is mapped, so another Show never publishes a field nobody chose; only a link never
 *  mapped takes the suggestion. A chosen field that is gone, or can't fill its slot any more, draws nothing and is named in
 *  `missing`: another field never takes its place, as that could publish one nobody chose. */
export function resolveSlots(
  fields: readonly SlotField[],
  chosen: ChosenSlots | undefined,
  show: string | undefined,
): { slots: ChosenSlots; missing: CardSlot[] } {
  const auto = suggestedFor(fields, chosen);
  const slots: ChosenSlots = {};
  const missing: CardSlot[] = [];
  for (const slot of slotsOfShow(show)) {
    const id = chosen?.[slot];
    if (id === undefined) slots[slot] = auto[slot] ?? '';
    else {
      const f = id ? fields.find((x) => x.id === id) : undefined;
      slots[slot] = f && fits(slot, f) ? id : '';
      if (id && !slots[slot]) missing.push(slot);
    }
  }
  return { slots, missing };
}

/** What Connect writes: every slot of the Show by its field's id, so a field added or deleted later never changes what
 *  the site shows. A choice is kept; the rest are their suggestions the first time, and None once the link is mapped. */
export function pinnedSlots(
  fields: readonly SlotField[],
  chosen: ChosenSlots,
  show: string,
): ChosenSlots {
  const auto = suggestedFor(fields, chosen);
  const out: ChosenSlots = { ...chosen };
  for (const slot of slotsOfShow(show)) out[slot] ??= auto[slot] ?? '';
  return out;
}

/** A link's slots as its Show changes from `from` to `to` with the plan's fields not at hand (Swap Layout, Shuffle): a
 *  part only the new Show draws starts as None, so the swap publishes no field that wasn't shown. */
export function slotsForShow(
  chosen: ChosenSlots | undefined,
  from: string | undefined,
  to: string,
): ChosenSlots {
  const drawn = slotsOfShow(from);
  const out: ChosenSlots = { ...chosen };
  for (const slot of slotsOfShow(to)) if (!drawn.includes(slot)) out[slot] ??= '';
  return out;
}

/** The fields a slot's select offers, in the plan's order. */
export const slotChoices = (slot: CardSlot, fields: readonly SlotField[]): SlotField[] =>
  fields.filter((f) => fits(slot, f));
