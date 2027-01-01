// What Create a Plan for Answers asks for (docs/specs/030-site/section-library.md "A plan made for the answers"): the
// site's name and the form's fields. Pure.
import type { ContactPlanRequest } from '@livesites/api-schema';
import { contactFields, isContactForm, sectionRoot, type Site } from '@livesites/design/site';

/** `section`: the form's; absent, the site's first. Null on a site with no form. */
export function contactPlanAsk(site: Site | null, section?: string): ContactPlanRequest | null {
  const form = site?.sections.find(
    (s) => (section === undefined || s.id === section) && isContactForm(site, s),
  );
  if (!site || !form) return null;
  return {
    siteName: site.settings.name,
    fields: contactFields(sectionRoot(site, form)).map(({ label, kind }) => ({ label, kind })),
  };
}
