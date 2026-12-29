// The card a livesites Contact form makes (docs/specs/015-api/api.md "Internal", POST /api/internal/site-contact):
// the visitor's name (or first answer) as its title, every answer as its description, the visitor's address in its
// From email field, each answer in the type's custom field of the same label, in the card type and status the site
// chose. Pure.
import {
  fromEmailValue,
  FROM_EMAIL_FIELD,
  ITEM_DESCRIPTION_MAX,
  ITEM_TITLE_MAX,
  readItemCreate,
  type CustomFieldDef,
  type ItemCreate,
  type ItemPerson,
} from '@liveplanner/items';

const cut = (text: string, max: number): string => {
  const chars = Array.from(text);
  return chars.length <= max ? text : chars.slice(0, max).join('');
};

// The colour a site's contact form is drawn in (livesites's cyan).
const SITE_PERSON_COLOR = '#0891b2';
const PERSON_NAME_MAX = 80;

/** The person the card names as its maker: the site's contact form, never the visitor. */
export const sitePerson = (siteId: string, siteName: string): ItemPerson => ({
  id: `site:${siteId.slice(0, 12)}`,
  name: cut(`${siteName.trim() || 'Website'} contact form`, PERSON_NAME_MAX),
  color: SITE_PERSON_COLOR,
});

export type SiteContactAnswer = { label: string; value: string };

export type SiteContactCard = {
  title: string;
  description: string;
  replyTo: string | null;
  typeId: string;
  status: string;
  // Each answer by its field's label, for the custom fields of the type's that share it.
  answers?: readonly SiteContactAnswer[];
};

// The longest answer a custom field takes; the description keeps the whole of it.
export const SITE_CONTACT_FIELD_VALUE_MAX = 2_000;
const FILLED_KINDS = new Set<string>(['text', 'longtext', 'email']);
const labelKey = (label: string) => label.trim().toLowerCase();

/** The custom fields' values: each answer in the type's text, long text or email field of the same label. */
export function answerFields(
  answers: readonly SiteContactAnswer[],
  custom: readonly CustomFieldDef[],
): Record<string, string> {
  const out: Record<string, string> = {};
  for (const answer of answers) {
    const field = custom.find(
      (f) => FILLED_KINDS.has(f.kind) && labelKey(f.label) === labelKey(answer.label),
    );
    const value = answer.value.trim();
    if (!field || !value || out[field.id] !== undefined) continue;
    if (field.kind === 'email') {
      const address = fromEmailValue(value);
      if (address) out[field.id] = address;
    } else out[field.id] = cut(value, SITE_CONTACT_FIELD_VALUE_MAX);
  }
  return out;
}

/** The create the item store takes, or its rejection. */
export function siteContactCardCreate(
  input: SiteContactCard,
  custom: readonly CustomFieldDef[] = [],
): Omit<ItemCreate, 'comments'> | string {
  const title = input.title.split(/\s/).filter(Boolean).join(' ');
  const fields: Record<string, unknown> = {
    title: cut(title || 'Website message', ITEM_TITLE_MAX),
    status: input.status,
  };
  const description = cut(input.description.trim(), ITEM_DESCRIPTION_MAX);
  if (description) fields['description'] = description;
  if (input.replyTo) fields[FROM_EMAIL_FIELD] = input.replyTo;
  const place = { status: input.status };
  const filled = answerFields(input.answers ?? [], custom);
  if (Object.keys(filled).length) {
    const whole = readItemCreate({ type: input.typeId, fields: { ...fields, ...filled }, place });
    // Answers too large to keep twice keep only the description.
    if (typeof whole !== 'string') return whole;
  }
  return readItemCreate({ type: input.typeId, fields, place });
}
