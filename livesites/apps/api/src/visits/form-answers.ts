// How many answers each form on a site has, and how many are new to one person (docs/specs/040-publishing/
// site-dashboard.md "Needs You"): a Form section's from liveplanner, asked with the person's own access; a Contact
// form's from the site's own number. Never what was sent.

import type { ConnectedReader } from '@liveworkspace/connected-content';
import { ReadFailure } from '@liveworkspace/connected-content';
import {
  isChromeSlot,
  isConnected,
  isContactForm,
  parseSendTo,
  type Site,
  type SiteSection,
} from '@livesites/design/site';
import type { FormAnswers, SiteAnswers } from '@livesites/api-schema/site-visits';
import type { AnswerCount } from './visit-store';

export async function siteAnswers(
  site: Site,
  contact: ReadonlyMap<string, AnswerCount>,
  reader: Pick<ConnectedReader, 'formAnswers'> | null,
): Promise<SiteAnswers> {
  const routes = new Map(site.pages.map((p) => [p.id, p.route]));
  const routeOf = (s: SiteSection) =>
    isChromeSlot(s.pageId) ? '/' : (routes.get(s.pageId) ?? null);
  // One form placed on several pages is one set of answers.
  const asked = new Set<string>();
  const forms = await Promise.all(
    site.sections.map(async (section): Promise<FormAnswers | null> => {
      const route = routeOf(section);
      if (route === null) return null;
      if (isContactForm(site, section)) {
        const count = contact.get(section.id) ?? { total: 0, seen: 0 };
        const send = parseSendTo(section.sendTo);
        const where =
          send?.kind === 'plan'
            ? { kind: 'plan' as const, name: send.planName ?? '', planId: send.planId }
            : { kind: 'email' as const, name: '' };
        return {
          sectionId: section.id,
          ...where,
          route,
          total: count.total,
          unseen: count.total - count.seen,
        };
      }
      const source = isConnected(section) ? section.source : undefined;
      if (source?.kind !== 'form' || !reader || asked.has(source.code)) return null;
      asked.add(source.code);
      try {
        const { responses, unseen } = await reader.formAnswers(source.itemId, source.tabId);
        return {
          sectionId: section.id,
          kind: 'form',
          name: source.name,
          route,
          total: responses,
          unseen,
          planId: source.itemId,
          tabId: source.tabId,
        };
      } catch (err) {
        // A plan they can't open, or one that didn't answer: left out, never counted as none.
        if (err instanceof ReadFailure) return null;
        throw err;
      }
    }),
  );
  return { forms: forms.filter((f) => f !== null) };
}
