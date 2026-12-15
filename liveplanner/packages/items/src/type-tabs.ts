// A type's panel tabs (docs/specs/026-plan/item-types.md "Tabs"): its own or the one Overview tab, what Details
// shows, and reading a stored type's tabs. type-catalogue.ts re-exports all of it.
import { type CustomFieldDef, type ItemTypeDef, type ItemTypeTab } from './item-types';
import { cutSlug, slugText, uniqueSlug } from './slug';
import { isObj } from './validate';
import { readFieldCondition, tabTakesCondition, type FieldCondition } from './field-conditions';
import { ITEM_TYPE_TAB_KEYS, newerKeysOf } from './stored-keys';
import { defaultTabGlyph, storedGlyph } from './tab-glyphs';

export const ITEM_TYPE_TABS_MAX = 6;
export const ITEM_TYPE_TAB_LABEL_MAX = 24;
const ITEM_TYPE_TAB_ID_PATTERN = /^t-[a-z0-9-]{1,30}$/;
// The one tab a type without its own shows.
export const OVERVIEW_TAB_ID = 't-overview';

const fieldOf = (type: ItemTypeDef, id: string): CustomFieldDef | undefined =>
  type.custom?.find((f) => f.id === id);

// The fields a panel never files under a tab: the title heads it, and votes live on the card.
const NEVER_IN_A_TAB = new Set(['title', 'votes']);
// The same for a type's own Votes field, which lives on the card as the built-in does (item-types.md "Comments and
// Votes fields").
const neverInATab = (type: ItemTypeDef, f: string): boolean =>
  NEVER_IN_A_TAB.has(f) || fieldOf(type, f)?.kind === 'votes';

// A Comments field, the built-in or the type's own (item-types.md "Comments and Votes fields").
const isCommentsField = (type: ItemTypeDef, f: string): boolean =>
  f === 'comments' || fieldOf(type, f)?.kind === 'comments';

// A field the default Overview tab holds: the long-form ones, and the comment threads.
function overviewField(type: ItemTypeDef, f: string): boolean {
  return (
    f === 'description' ||
    f === 'checklist' ||
    f === 'attachments' ||
    isCommentsField(type, f) ||
    fieldOf(type, f)?.kind === 'longtext'
  );
}

// A type's panel tabs (docs/specs/026-plan/item-types.md "An item type"): its own, or one Overview tab
// of its long-form fields. Each tab lists only fields the type offers.
export function tabsOf(type: ItemTypeDef): readonly ItemTypeTab[] {
  const offered = new Set(type.fields);
  if (type.tabs)
    return type.tabs.map((t) => ({
      ...t,
      fields: t.fields.filter((f) => offered.has(f) && !neverInATab(type, f)),
    }));
  return [
    {
      id: OVERVIEW_TAB_ID,
      label: 'Overview',
      // The conversations end the tab, after every long-form field, in the type's order (docs/specs/026-plan/items.md
      // "Comments").
      fields: type.fields
        .filter((f) => overviewField(type, f))
        .sort((a, b) => Number(isCommentsField(type, a)) - Number(isCommentsField(type, b))),
    },
  ];
}

// What a type calls Details (docs/specs/026-plan/item-types.md "Tabs"): renamable, never removed.
export const DETAILS_LABEL_DEFAULT = 'Details';
export function detailsLabelOf(type: Pick<ItemTypeDef, 'detailsLabel'>): string {
  return type.detailsLabel || DETAILS_LABEL_DEFAULT;
}

// The fields the panel's Details shows: the type's fields in no tab (never the title or votes).
export function detailFieldsOf(type: ItemTypeDef): string[] {
  const tabbed = new Set(tabsOf(type).flatMap((t) => t.fields));
  return type.fields.filter((f) => !neverInATab(type, f) && !tabbed.has(f));
}

export function newTabId(label: string, taken: Iterable<string>): string {
  return uniqueSlug(`t-${cutSlug(slugText(label), 30) || 'tab'}`, new Set(taken), 32);
}

// A stored type's tabs: a write (`refuse`) refuses a bad Show When, a read (`keep`) drops it and keeps the keys a
// newer build stored.
export function readTabs(
  input: unknown,
  fields: readonly string[],
  at: string,
  newer: 'keep' | 'refuse',
): ItemTypeTab[] | string {
  if (!Array.isArray(input) || input.length > ITEM_TYPE_TABS_MAX) return `${at}.tabs`;
  const offered = new Set(fields.filter((f) => !NEVER_IN_A_TAB.has(f)));
  const placed = new Set<string>();
  const tabs: ItemTypeTab[] = [];
  for (const [i, t] of input.entries()) {
    if (!isObj(t)) return `${at}.tabs[${i}]`;
    const id = t['id'];
    if (
      typeof id !== 'string' ||
      !ITEM_TYPE_TAB_ID_PATTERN.test(id) ||
      tabs.some((x) => x.id === id)
    )
      return `${at}.tabs[${i}].id`;
    const label = typeof t['label'] === 'string' ? t['label'].trim() : '';
    if (
      !label ||
      label.length > ITEM_TYPE_TAB_LABEL_MAX ||
      tabs.some((x) => x.label.toLowerCase() === label.toLowerCase())
    )
      return `${at}.tabs[${i}].label`;
    if (!Array.isArray(t['fields'])) return `${at}.tabs[${i}].fields`;
    // A field the type no longer offers, or one an earlier tab holds, is left out.
    const tabFields: string[] = [];
    for (const f of t['fields']) {
      if (typeof f === 'string' && offered.has(f) && !placed.has(f)) {
        placed.add(f);
        tabFields.push(f);
      }
    }
    // Its icon ("Tab icons"): one this build doesn't know, or the default, reads as the default and stores nothing.
    const glyph = storedGlyph(t['glyph'], defaultTabGlyph({ id }));
    // Show When (docs/specs/026-plan/card-conditions.md): a write refuses one that is not a condition, or one on
    // Overview; a read drops it, so the tab always shows.
    let showWhen: FieldCondition | undefined;
    if (t['showWhen'] !== undefined && t['showWhen'] !== null) {
      const read = readFieldCondition(t['showWhen']);
      if (read && tabTakesCondition({ id })) showWhen = read;
      else if (newer === 'refuse') return `${at}.tabs[${i}].showWhen`;
    }
    tabs.push({
      id,
      label,
      fields: tabFields,
      ...(glyph ? { glyph } : {}),
      ...(showWhen ? { showWhen } : {}),
      ...(newer === 'keep' ? newerKeysOf(t, ITEM_TYPE_TAB_KEYS) : {}),
    });
  }
  return tabs;
}
