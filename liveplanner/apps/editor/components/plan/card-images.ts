// A card's pictures as the image viewer walks them (docs/specs/026-plan/plan-board.md "Viewing a card's pictures"): in
// the order the panel lays its fields out (the shown tabs' fields, then the Details fields), each field's pictures in
// its own order: an Image field's one, a Several Images field's arrangement, the Attachments' pictures (never a PDF).
// Each picture once. Pure.
import {
  ATTACHMENTS_FIELD,
  customFieldOf,
  fieldImageIds,
  isPictureAttachmentType,
  normaliseAttachments,
  type Item,
  type ItemTypeDef,
} from '@liveplanner/items';

export type CardPicture = {
  /** The picture's media id. */
  id: string;
  /** The viewer's title: the field's name ("Screenshot"), with its place in a Several Images field ("Designs 2"), or
   *  an attachment's file name. */
  name: string;
  /** The alt text its thumbnail had ("Designs: image 2 of 5"). */
  alt: string;
  /** The name a download is saved under (an extension is added from its type when it has none). */
  fileName: string;
};

/** The panel's fields in the order it lays them out, each once: the shown tabs' fields, then the Details fields. */
export function cardPictureFields(
  tabs: readonly { fields: readonly string[] }[],
  details: readonly string[],
): string[] {
  const out: string[] = [];
  for (const f of [...tabs.flatMap((t) => t.fields), ...details]) if (!out.includes(f)) out.push(f);
  return out;
}

/** The card's pictures in `fields`' order. */
export function cardPictures(
  item: Item,
  type: ItemTypeDef,
  fields: readonly string[],
): CardPicture[] {
  const out: CardPicture[] = [];
  const seen = new Set<string>();
  const add = (p: CardPicture) => {
    if (seen.has(p.id)) return;
    seen.add(p.id);
    out.push(p);
  };
  for (const f of fields) {
    const custom = customFieldOf(type, f);
    const value = item.fields[f];
    if (custom?.kind === 'image') {
      const ids = fieldImageIds(custom, value);
      const several = custom.multiple === true;
      ids.forEach((id, i) =>
        add({
          id,
          name: several ? `${custom.label} ${i + 1}` : custom.label,
          alt: several
            ? `${custom.label}: image ${i + 1} of ${ids.length}`
            : `${custom.label}: image`,
          fileName: several ? `${custom.label} ${i + 1}` : custom.label,
        }),
      );
    } else if (!custom && f === ATTACHMENTS_FIELD) {
      for (const a of normaliseAttachments(value) ?? [])
        if (isPictureAttachmentType(a.type))
          add({ id: a.id, name: a.name, alt: a.name, fileName: a.name });
    }
  }
  return out;
}
