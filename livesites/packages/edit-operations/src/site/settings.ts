// The site's settings as an agent changes them (docs/specs/024-agents/site-for-agents.md "change_site"): its name,
// description, language, favicon and social picture, each checked and named in the refusal. Pure.
import {
  SITE_LIMITS,
  safeSrc,
  setFavicon,
  setSocialPicture,
  type Site,
} from '@livesites/design/site';
import type { SiteChange } from '@livesites/api-schema';
import { SiteRefused } from './refused';

const ADDRESS_MAX = 2000;

/** A site picture's address, or null to clear it: a picture the web can be shown, so never one written out inline. */
export function pictureAddress(v: unknown, field: string): string | null {
  if (v === null || v === '') return null;
  const src = typeof v === 'string' && v.length <= ADDRESS_MAX ? safeSrc(v) : null;
  if (!src || !(/^https:/i.test(src) || src.startsWith('/api/images/')))
    throw new SiteRefused(
      'invalid_change',
      `${field} is a picture's address: https://, or /api/images/<id>?d=<site> for a gallery picture; null clears it.`,
    );
  return src;
}

export function settingsAfter(
  site: Site,
  c: Extract<SiteChange, { op: 'settings' }>,
): { site: Site; line: string } {
  const settings = { ...site.settings };
  if (c.name !== undefined) {
    if (typeof c.name !== 'string' || !c.name.trim() || c.name.length > SITE_LIMITS.nameLength)
      throw new SiteRefused(
        'invalid_change',
        `name is the site's name, 1 to ${SITE_LIMITS.nameLength} characters.`,
      );
    settings.name = c.name.trim();
  }
  if (c.description === null || c.description === '') delete settings.description;
  else if (c.description !== undefined) {
    if (typeof c.description !== 'string' || c.description.length > SITE_LIMITS.descriptionLength)
      throw new SiteRefused(
        'too_long',
        `description holds ${SITE_LIMITS.descriptionLength} characters.`,
      );
    settings.description = c.description;
  }
  if (c.language !== undefined) {
    const parts = typeof c.language === 'string' ? c.language.split('-') : [];
    const ok =
      parts.length >= 1 &&
      parts.length <= 4 &&
      /^[a-z]{2,3}$/i.test(parts[0]!) &&
      parts.slice(1).every((p) => /^[a-z0-9]{2,8}$/i.test(p));
    if (!ok) throw new SiteRefused('invalid_change', 'language is a language tag such as en-GB.');
    settings.language = c.language;
  }
  let next: Site = { ...site, settings };
  if (c.favicon !== undefined) next = setFavicon(next, pictureAddress(c.favicon, 'favicon'));
  if (c.socialImage !== undefined)
    next = setSocialPicture(next, pictureAddress(c.socialImage, 'socialImage'));
  const keys = Object.keys(c).filter((k) => k !== 'op');
  return { site: next, line: `~ settings: ${keys.join(', ')}` };
}
