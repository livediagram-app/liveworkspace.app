// The card a livesites Contact form makes (docs/specs/015-api/api.md "Internal", POST /api/internal/site-contact):
// the visitor's name (or first answer) as its title, every answer as its description, the visitor's address in its
// From email field, in the card type and status the site chose. Pure.
import {
  FROM_EMAIL_FIELD,
  ITEM_DESCRIPTION_MAX,
  ITEM_TITLE_MAX,
  readItemCreate,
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

export type SiteContactCard = {
  title: string;
  description: string;
  replyTo: string | null;
  typeId: string;
  status: string;
};

/** The create the item store takes, or its rejection. */
export function siteContactCardCreate(
  input: SiteContactCard,
): Omit<ItemCreate, 'comments'> | string {
  const title = input.title.split(/\s/).filter(Boolean).join(' ');
  const fields: Record<string, unknown> = {
    title: cut(title || 'Website message', ITEM_TITLE_MAX),
    status: input.status,
  };
  const description = cut(input.description.trim(), ITEM_DESCRIPTION_MAX);
  if (description) fields['description'] = description;
  if (input.replyTo) fields[FROM_EMAIL_FIELD] = input.replyTo;
  return readItemCreate({ type: input.typeId, fields, place: { status: input.status } });
}
