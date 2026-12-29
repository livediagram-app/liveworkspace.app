// A Cards section's slots (livesites/docs/specs/050-connected-content/connected-content.md "Cards", "Field mapping"):
// which card fields each slot takes, which slots each Show draws, the Automatic picks and the field each slot shows.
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
  price: ['currency', 'number'],
  picture: ['image', 'attachments'],
  badge: ['choice', 'multichoice', 'labels', 'priority', 'status', 'checkbox'],
  date: ['date', 'datetime'],
  body: ['longtext', 'text'],
};

/** The slots each Cards Show draws (connected-content.md "Field mapping"). */
export const SHOW_SLOTS: Readonly<Record<string, readonly CardSlot[]>> = {
  grid: CARD_SLOTS,
  list: ['title', 'subtitle', 'price', 'picture', 'date', 'body'],
  menu: ['title', 'price', 'badge', 'body'],
  table: ['title', 'subtitle', 'price', 'badge', 'date'],
  board: ['title', 'badge', 'date', 'picture'],
  checklist: ['title', 'badge', 'date'],
  agenda: ['title', 'subtitle', 'badge', 'date', 'body'],
};

/** The slot's own name, for the sheet and a Table's header when no field is shown. */
export const SLOT_LABEL: Readonly<Record<CardSlot, string>> = {
  title: 'Title',
  subtitle: 'Subtitle',
  price: 'Price',
  picture: 'Picture',
  badge: 'Badge',
  date: 'Date',
  body: 'Body',
};

const fits = (slot: CardSlot, f: SlotField) => SLOT_KINDS[slot].includes(f.kind);
const PRICE_NAME = /price|cost|amount|£|\$|€/i;

/** The Automatic pick of each slot among `fields` (each field used once), or '' when none fits. */
export function autoSlots(fields: readonly SlotField[]): Record<CardSlot, string> {
  const used = new Set<string>();
  const byId = (id: string) => fields.find((f) => f.id === id);
  const take = (f: SlotField | undefined) => {
    if (!f || used.has(f.id)) return '';
    used.add(f.id);
    return f.id;
  };
  const first = (pred: (f: SlotField) => boolean) => fields.find((f) => !used.has(f.id) && pred(f));
  const out = {} as Record<CardSlot, string>;
  out.title = take(byId('title') ?? first((f) => f.kind === 'text'));
  out.body = take(byId('description') ?? first((f) => f.kind === 'longtext'));
  out.price = take(
    first((f) => f.kind === 'currency') ??
      first((f) => f.kind === 'number' && PRICE_NAME.test(f.label)),
  );
  out.picture = take(first((f) => f.kind === 'image') ?? byId('attachments'));
  out.badge = take(
    first((f) => f.kind === 'choice') ??
      byId('labels') ??
      first((f) => f.kind === 'labels' || f.kind === 'multichoice'),
  );
  out.date = take(byId('due') ?? first((f) => f.kind === 'date' && f.id !== 'start'));
  out.subtitle = take(
    first((f) => f.kind === 'number' && f.id !== 'estimate') ??
      first((f) => f.kind === 'text' && f.id !== 'title'),
  );
  return out;
}

/** The field each slot shows: the chosen one when it is there and fits, '' for None, else Automatic's. */
export function resolveSlots(
  fields: readonly SlotField[],
  chosen: Partial<Record<CardSlot, string>> | undefined,
): Record<CardSlot, string> {
  const auto = autoSlots(fields);
  const out = { ...auto };
  for (const slot of CARD_SLOTS) {
    const id = chosen?.[slot];
    if (id === undefined) continue;
    if (id === '') {
      out[slot] = '';
      continue;
    }
    const f = fields.find((x) => x.id === id);
    if (f && fits(slot, f)) out[slot] = id;
  }
  return out;
}

/** The fields a slot's select offers, in the plan's order. */
export const slotChoices = (slot: CardSlot, fields: readonly SlotField[]): SlotField[] =>
  fields.filter((f) => fits(slot, f));
