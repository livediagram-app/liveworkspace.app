// Add from Photo's review, as a model (docs/specs/026-plan/card-from-photo.md "The checklist"): a row for the title,
// the description, the labels and each field the AI may fill that the card type has, each holding a value, whether
// the AI suggested it, and whether it is used (its tick). Unticking keeps the value and drops it from the card;
// changing a value makes it the person's (no tick, no wash). Switching the type carries what fits. The card's fields
// are read from the rows the person left in use. Pure.
import {
  ITEM_TITLE_MAX,
  cardPhotoFields,
  labelsName,
  offersLabels,
  resolveFields,
  typeFieldLabel,
  type CardPhotoSuggestion,
  type CustomFieldKind,
  type ItemFields,
  type ItemTypeDef,
} from '@liveplanner/items';

export type RowKind = 'title' | 'description' | 'labels' | CustomFieldKind;

export type ReviewRow = {
  // `title`, `description`, `labels`, or the field's id.
  key: string;
  name: string;
  kind: RowKind;
  options?: readonly string[];
  // The value as the card stores it; undefined: none.
  value: unknown;
  // The AI gave this value and the person hasn't changed it: it shows a tick and the violet wash.
  suggested: boolean;
  // Its tick: a suggested value unticked is kept in view, struck through, and not used.
  used: boolean;
  // The AI's value was unticked or changed (Plan · Cleared · CardFromPhotoSuggestion).
  cleared: boolean;
  // What the person typed last isn't a value the field takes: said under it, and Add Card waits for it.
  wrong?: boolean;
};

export type Review = { typeId: string; rows: ReviewRow[] };

const empty = (v: unknown): boolean =>
  v === undefined ||
  v === null ||
  v === '' ||
  (Array.isArray(v) && v.length === 0) ||
  (typeof v === 'string' && v.trim() === '');

const row = (
  key: string,
  name: string,
  kind: RowKind,
  value: unknown,
  options?: readonly string[],
): ReviewRow => ({
  key,
  name,
  kind,
  ...(options ? { options } : {}),
  value: empty(value) ? undefined : value,
  suggested: !empty(value),
  used: !empty(value),
  cleared: false,
});

/** The review's rows for `type`: the AI's suggestion in them, or every row empty (Fill In Myself, No AI, a failure). */
export function reviewOf(type: ItemTypeDef, suggestion: CardPhotoSuggestion | null): Review {
  const rows: ReviewRow[] = [row('title', 'Title', 'title', suggestion?.title)];
  if (type.fields.includes('description'))
    rows.push(
      row(
        'description',
        typeFieldLabel(type, 'description'),
        'description',
        suggestion?.description,
      ),
    );
  if (offersLabels(type)) rows.push(row('labels', labelsName(type), 'labels', suggestion?.labels));
  for (const field of cardPhotoFields(type))
    rows.push(row(field.id, field.name, field.kind, suggestion?.fields[field.id], field.options));
  return { typeId: type.id, rows };
}

/** Ticks or unticks a suggested row. A row with no suggestion has no tick: unchanged. */
export function toggleRow(review: Review, key: string): Review {
  return {
    ...review,
    rows: review.rows.map((r) =>
      r.key === key && r.suggested
        ? { ...r, used: !r.used, cleared: r.used || r.cleared, wrong: false }
        : r,
    ),
  };
}

/** Marks a row whose typed value the field doesn't take, or takes the mark off (left as it was). */
export function markRow(review: Review, key: string, wrong: boolean): Review {
  return { ...review, rows: review.rows.map((r) => (r.key === key ? { ...r, wrong } : r)) };
}

/** What holds the add back: the first value the field doesn't take, in words; null when nothing does. */
export function reviewProblem(review: Review): string | null {
  const wrong = review.rows.find((r) => r.wrong);
  return wrong ? `Check ${wrong.name}: what you typed isn’t a value it takes.` : null;
}

/** The person's own value for a row: no longer a suggestion; used while it holds one. */
export function changeRow(review: Review, key: string, value: unknown): Review {
  return {
    ...review,
    rows: review.rows.map((r) =>
      r.key === key
        ? {
            ...r,
            value: empty(value) ? undefined : value,
            used: !empty(value),
            cleared: r.cleared || r.suggested,
            suggested: false,
            wrong: false,
          }
        : r,
    ),
  };
}

/** The review for another type (Decision 7): the title, description and labels kept; a field kept where the new type
 *  has one of the same name and kind; the new type's other fields empty. Nothing is asked of the AI again. */
export function switchType(review: Review, type: ItemTypeDef): Review {
  const next = reviewOf(type, null);
  const byName = (r: ReviewRow) =>
    review.rows.find(
      (o) =>
        (o.key === r.key &&
          (r.kind === 'title' || r.kind === 'description' || r.kind === 'labels')) ||
        (o.kind === r.kind && o.name.toLowerCase() === r.name.toLowerCase()),
    );
  return {
    typeId: type.id,
    rows: next.rows.map((r) => {
      const was = byName(r);
      if (!was) return r;
      // A Choice keeps its value only where the new field offers it.
      if (r.options && was.value !== undefined && !fitsOptions(r.options, was.value)) return r;
      return {
        ...r,
        value: was.value,
        suggested: was.suggested,
        used: was.used,
        cleared: was.cleared,
      };
    }),
  };
}

const fitsOptions = (options: readonly string[], v: unknown): boolean =>
  (Array.isArray(v) ? v : [v]).every((x) => typeof x === 'string' && options.includes(x));

/** The title as the card will take it: the used title row's words, cut to a title's limit. */
export function reviewTitle(review: Review): string {
  const title = review.rows.find((r) => r.key === 'title');
  return title?.used && typeof title.value === 'string'
    ? Array.from(title.value.trim()).slice(0, ITEM_TITLE_MAX).join('')
    : '';
}

/** The new card's fields from the rows in use (the title included). */
export function reviewFields(review: Review): ItemFields {
  const out: ItemFields = {};
  for (const r of review.rows) {
    if (!r.used || r.value === undefined) continue;
    if (r.key === 'title') out['title'] = reviewTitle(review);
    else out[r.key] = r.value as ItemFields[string];
  }
  return out;
}

/** Whether the person unticked or changed any of the AI's suggestions. */
export const reviewCleared = (review: Review): boolean => review.rows.some((r) => r.cleared);

/** What a read gave, for the live region: "Suggestions ready: title, description and 2 fields". */
export function suggestionsSaid(review: Review): string {
  const given = review.rows.filter((r) => r.suggested);
  if (given.length === 0) return 'No suggestions. Fill in the card.';
  const named = given
    .filter((r) => r.kind === 'title' || r.kind === 'description' || r.key === 'labels')
    .map((r) => (r.key === 'labels' ? 'labels' : r.key));
  const fields = given.length - named.length;
  const parts = [
    ...named,
    ...(fields > 0 ? [`${fields} ${fields === 1 ? 'field' : 'fields'}`] : []),
  ];
  const list =
    parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
  return `Suggestions ready: ${list}`;
}

/** A person's typed value for a field, read as the card's own field reads it (resolveFields): the stored value, or
 *  null when it doesn't fit (said under the field). Empty clears it (undefined). */
export function personValue(
  type: ItemTypeDef,
  r: Pick<ReviewRow, 'key' | 'kind'>,
  raw: unknown,
): { value: unknown } | null {
  if (empty(raw)) return { value: undefined };
  if (r.kind === 'title' || r.kind === 'description')
    return { value: typeof raw === 'string' ? raw : String(raw) };
  const read = resolveFields({ [r.key]: raw }, type, { statuses: [], items: [] });
  return read.ok ? { value: read.fields[r.key] } : null;
}

/** Where the photo goes on the card (spec "The photo on the card"). */
export type PhotoHome =
  | { kind: 'attachments' }
  | { kind: 'image'; fieldId: string }
  // An Editor: Attachments turned on for the type as part of the add.
  | { kind: 'turn-on' }
  // A Participant, on a type that can't hold pictures: not kept.
  | { kind: 'none' };

export function photoHome(type: ItemTypeDef, mayChangeTypes: boolean): PhotoHome {
  if (type.fields.includes('attachments')) return { kind: 'attachments' };
  const image = type.fields.find((id) =>
    type.custom?.some((f) => f.id === id && f.kind === 'image'),
  );
  if (image) return { kind: 'image', fieldId: image };
  return mayChangeTypes ? { kind: 'turn-on' } : { kind: 'none' };
}

/** The name the card copy is kept under (design point 7): the photo's own name with the copy's extension, or the
 *  date and time it was added for a camera shot that has none ("Photo 14 Dec 2026, 10.42.webp"). */
export function photoName(original: string, mimeType: string, now: Date): string {
  const ext = mimeType === 'image/webp' ? 'webp' : mimeType === 'image/png' ? 'png' : 'jpg';
  const base = original.replace(/\.[^.]{1,5}$/, '').trim();
  // A phone camera names every shot "image": that is no name.
  if (base && base.toLowerCase() !== 'image') return `${base}.${ext}`;
  const month = MONTHS[now.getMonth()];
  const pad = (n: number) => String(n).padStart(2, '0');
  return `Photo ${now.getDate()} ${month} ${now.getFullYear()}, ${pad(now.getHours())}.${pad(now.getMinutes())}.${ext}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
