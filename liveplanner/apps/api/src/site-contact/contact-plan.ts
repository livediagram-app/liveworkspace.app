// The plan a livesites Contact form's answers go to, made for it (docs/specs/015-api/api.md "Internal", POST
// /api/internal/site-contact-plan): named after the site, one Board tab of New, Replied and Done, and one card type,
// Enquiry, whose fields are the form's own. Pure: the create body the plan's own create door takes.
import {
  ITEM_TYPE_CATALOGUE_VERSION,
  ITEM_TYPE_CUSTOM_MAX,
  CUSTOM_FIELD_LABEL_MAX,
  settleDoneColumns,
  statusColumn,
  type CustomFieldDef,
  type ItemTypeCatalogue,
  type ItemTypeDef,
  type PlanBoardSetup,
} from '@liveplanner/items';
import { createShape, type ShapeElement, type Tab } from '@liveplanner/project';

/** A form field as livesites names it. */
export type SiteContactFieldKind = 'text' | 'email' | 'textarea' | 'select';
export type SiteContactField = { label: string; kind: SiteContactFieldKind };

export const SITE_CONTACT_FIELD_KINDS: readonly SiteContactFieldKind[] = [
  'text',
  'email',
  'textarea',
  'select',
];

export const ENQUIRY_TYPE_ID = 'sc-enquiry';
export const ENQUIRY_STATUSES = {
  new: 'sc-new',
  replied: 'sc-replied',
  done: 'sc-done',
} as const;

const PLAN_NAME_SUFFIX = ' Enquiries';
// A plan's name as the create door caps it is longer; the site's part is kept to a readable length.
const SITE_NAME_MAX = 80;
const BOARD_WIDTH = 1120;
const BOARD_HEIGHT = 760;
// livesites's cyan, one of the type colours.
const ENQUIRY_COLOUR = '#0891b2';
// The field whose answer is the card's title (livesites's cardTitleOf): left out of the type.
const NAME_LABEL = /\bname\b/i;
const SLUG_MAX = 28;

const cut = (text: string, max: number) => Array.from(text).slice(0, max).join('');

/** A field id from its label: `f-` and the label as a slug, numbered when another field already has it. */
export function fieldIdOf(label: string, taken: ReadonlySet<string>): string {
  const slug =
    label
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, SLUG_MAX)
      .replace(/-+$/, '') || 'field';
  let id = `f-${slug}`;
  for (let n = 2; taken.has(id); n++) id = `f-${slug.slice(0, SLUG_MAX - 3)}-${n}`;
  return id;
}

const KIND: Record<SiteContactFieldKind, CustomFieldDef['kind']> = {
  text: 'text',
  email: 'email',
  textarea: 'longtext',
  select: 'text',
};

/** The type's custom fields: the form's, in its order, but the one the card's title holds, at most the type's cap. */
export function enquiryFields(fields: readonly SiteContactField[]): CustomFieldDef[] {
  const titled = fields.findIndex((f) => NAME_LABEL.test(f.label));
  const taken = new Set<string>();
  const out: CustomFieldDef[] = [];
  for (const [i, f] of fields.entries()) {
    if (i === titled || out.length >= ITEM_TYPE_CUSTOM_MAX) continue;
    const label = cut(f.label.trim() || 'Field', CUSTOM_FIELD_LABEL_MAX).trim();
    const id = fieldIdOf(label, taken);
    taken.add(id);
    out.push({ id, label, kind: KIND[f.kind] });
  }
  return out;
}

export function enquiryType(fields: readonly SiteContactField[]): ItemTypeDef {
  const custom = enquiryFields(fields);
  return {
    id: ENQUIRY_TYPE_ID,
    label: 'Enquiry',
    newTitle: 'New enquiry',
    glyph: 'mail',
    color: ENQUIRY_COLOUR,
    statuses: [ENQUIRY_STATUSES.new, ENQUIRY_STATUSES.replied, ENQUIRY_STATUSES.done],
    defaultStatus: ENQUIRY_STATUSES.new,
    fields: [
      'title',
      'description',
      'status',
      'assignee',
      ...custom.map((f) => f.id),
      'labels',
      'comments',
    ],
    custom,
  };
}

export function enquiryBoard(): PlanBoardSetup {
  return settleDoneColumns(undefined, {
    title: 'Enquiries',
    columns: [
      statusColumn(ENQUIRY_STATUSES.new, 'New'),
      statusColumn(ENQUIRY_STATUSES.replied, 'Replied'),
      statusColumn(ENQUIRY_STATUSES.done, 'Done', { done: true }),
    ],
    swimlaneBy: 'none',
    cardFields: ['assignee', 'labels', 'comments'],
    addTypes: [ENQUIRY_TYPE_ID],
    widgets: ['count', 'stale', 'filter'],
    hideWriting: false,
    fillTab: true,
  });
}

export const planNameOf = (siteName: string) =>
  `${cut(siteName.trim() || 'Website', SITE_NAME_MAX).trim()}${PLAN_NAME_SUFFIX}`;

export type SiteContactPlan = {
  name: string;
  tabs: Tab[];
  itemTypes: ItemTypeCatalogue;
  typeId: string;
  status: string;
};

/** The create body's parts for a site's plan of answers. */
export function siteContactPlan(input: {
  siteName: string;
  fields: readonly SiteContactField[];
}): SiteContactPlan {
  const board: ShapeElement = {
    ...createShape('plan-board', 0, 0),
    x: -BOARD_WIDTH / 2,
    y: -BOARD_HEIGHT / 2,
    width: BOARD_WIDTH,
    height: BOARD_HEIGHT,
    planBoard: enquiryBoard(),
  };
  const tab: Tab = { id: crypto.randomUUID(), name: 'Enquiries', kind: 'board', elements: [board] };
  return {
    name: planNameOf(input.siteName),
    tabs: [tab],
    itemTypes: { version: ITEM_TYPE_CATALOGUE_VERSION, types: [enquiryType(input.fields)] },
    typeId: ENQUIRY_TYPE_ID,
    status: ENQUIRY_STATUSES.new,
  };
}
